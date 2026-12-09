"""Read the head-mounted MPU6050 and fuse it into a body-to-world quaternion.

The pointer already fuses its own IMU onboard and sends the result in ``P1``.
The head IMU has no such firmware of its own. It can be read in two ways:

* :class:`HeadImu` reads an MPU6050 wired directly to the Pi's I2C bus, owning
  the register configuration, the sampling thread and the gyro-bias calibration.
* :class:`SerialHead` fuses raw ``H1`` samples emitted by the compute unit's
  ESP-NOW bridge, where the sensor is wired instead. The bridge measures the
  still offsets; the Pi keeps the mounting map and the Mahony fusion.

Both paths produce the same :class:`HeadSample`, so the rest of the pipeline does
not care which one is in use.

Direct wiring assumed
---------------------
The Pi 5's user I2C bus is ``/dev/i2c-1`` on GPIO2 (SDA, pin 3) and GPIO3 (SCL,
pin 5), with 3.3 V on pin 1 and ground on pin 6. The MPU6050 answers at ``0x68``
with ``AD0`` grounded. The bus must be enabled in ``/boot/firmware/config.txt``
(``dtparam=i2c_arm=on``) and the machine rebooted before ``/dev/i2c-1`` exists.

Bridge wiring assumed
---------------------
The bridge's MPU6050 is on SDA=GPIO21 and SCL=GPIO22, at ``0x68``. The bridge
emits ``H1`` at 100 Hz; see :mod:`pointer_link.receiver`.

Mounting
--------
The sensor's own axes are not the head's axes. ``--head-axis-map`` supplies a
signed permutation such as ``"-y,x,z"`` mapping sensor axes to head axes. Only
proper rotations (determinant +1) are accepted; a reflection would mirror the
sound left-to-right.

Calibration
-----------
The direct I2C path averages the gyro in :meth:`HeadImu.calibrate`; the bridge
measures the same still offsets at boot and sends them already subtracted in
``H1``. The accelerometer offset assumes the sensor is Z-up during calibration,
so a head that was not level biases tilt but not yaw.
"""

from __future__ import annotations

import math
import threading
import time
from dataclasses import dataclass

import numpy as np

from pointer_link.receiver import H1Row

from .mahony import MahonyFilter, Quaternion, quat_to_euler_deg

__all__ = [
    "HeadSample",
    "HeadImu",
    "SerialHead",
    "Mpu6050",
    "parse_axis_map",
    "DEFAULT_RATE_HZ",
]

#: Default sampling rate, hertz. The pointer samples at 200 Hz; 100 Hz is ample
#: for a head and leaves the I2C bus and the GIL idle.
DEFAULT_RATE_HZ = 100.0

#: MPU6050 registers used by this driver.
_REG_SMPLRT_DIV = 0x19
_REG_CONFIG = 0x1A
_REG_GYRO_CONFIG = 0x1B
_REG_ACCEL_CONFIG = 0x1C
_REG_ACCEL_XOUT_H = 0x3B
_REG_PWR_MGMT_1 = 0x6B
_REG_WHO_AM_I = 0x75

#: Full-scale conversion factors for the configured ranges.
_ACCEL_LSB_PER_G = 16384.0   # +/-2 g
_GYRO_LSB_PER_DPS = 131.0    # +/-250 deg/s

#: Gyro peak-to-peak spread above which a calibration window is reported as
#: unstable. The device is still usable, but the bias will be poor.
MAX_GYRO_SPREAD_DPS = 8.0


def parse_axis_map(spec: str) -> np.ndarray:
    """Parse a signed axis permutation from text.

    Args:
        spec: Comma-separated head axes, each ``+``/``-`` followed by ``x``,
            ``y`` or ``z``. For example ``"x,y,z"`` is the identity and
            ``"-y,x,z"`` maps head X to sensor -Y, head Y to sensor +X and head Z
            to sensor +Z.

    Returns:
        A 3x3 matrix ``M`` such that ``M @ v_sensor`` is ``v_head``.

    Raises:
        ValueError: If the spec does not contain exactly three axes, repeats an
            axis, contains an unknown axis, or describes a reflection.
    """
    tokens = [token.strip().lower() for token in spec.split(",")]
    if len(tokens) != 3:
        raise ValueError(
            f"axis map needs three comma-separated axes, got {len(tokens)}: {spec!r}"
        )
    axes = {"x": 0, "y": 1, "z": 2}
    matrix = np.zeros((3, 3), dtype=float)
    used: set[str] = set()
    for row, token in enumerate(tokens):
        if not token:
            raise ValueError(f"empty axis in map {spec!r}")
        sign = -1.0 if token[0] == "-" else 1.0
        name = token[1:] if token[0] in "+-" else token
        if name not in axes:
            raise ValueError(f"unknown axis {name!r} in map {spec!r}")
        if name in used:
            raise ValueError(f"axis {name!r} repeated in map {spec!r}")
        used.add(name)
        matrix[row, axes[name]] = sign
    if np.linalg.det(matrix) < 0.0:
        raise ValueError(
            f"axis map {spec!r} is a reflection (determinant -1); a mounting must "
            f"be a proper rotation, or the sound will be mirrored left-to-right"
        )
    return matrix


@dataclass(frozen=True)
class HeadSample:
    """One fused head-orientation sample.

    Attributes:
        quaternion: Body-to-world quaternion, ordered ``(w, x, y, z)``.
        euler_deg: The same orientation as intrinsic ZYX angles, degrees.
        accel_g: Head-frame acceleration used for this update, g.
        gyro_dps: Bias-corrected head-frame angular rate, degrees per second.
        temperature_c: MPU6050 die temperature, degrees Celsius.
        timestamp: ``time.monotonic()`` seconds when the sample was read.
        valid: False when the filter has not been seeded or the read failed.
    """

    quaternion: Quaternion
    euler_deg: tuple[float, float, float]
    accel_g: np.ndarray
    gyro_dps: np.ndarray
    temperature_c: float
    timestamp: float
    valid: bool = True

    @property
    def age_s(self) -> float:
        """Seconds since the sample was taken.

        Returns:
            ``time.monotonic() - timestamp``, never negative.
        """
        return max(0.0, time.monotonic() - self.timestamp)


class Mpu6050:
    """Low-level MPU6050 driver over Linux ``i2c-dev``.

    The class owns the bus handle. Call :meth:`open` before :meth:`read_raw`,
    and :meth:`close` when finished. A fake bus can be injected for tests, which
    is the only way to exercise this without the part on the header.

    Args:
        bus_number: Linux I2C bus number, 1 for the Pi's GPIO header.
        address: 7-bit I2C address, 0x68 with ``AD0`` grounded.
        axis_map: Sensor-to-head signed permutation matrix.
        bus: Optional object implementing ``read_i2c_block_data`` and
            ``write_byte_data``; when ``None`` a real ``smbus2.SMBus`` is opened.

    Raises:
        ValueError: If ``axis_map`` is not a 3x3 proper rotation.
    """

    def __init__(self, bus_number: int = 1, address: int = 0x68,
                 axis_map: np.ndarray | None = None, bus=None) -> None:
        self.bus_number = int(bus_number)
        self.address = int(address)
        self.axis_map = (np.eye(3) if axis_map is None
                         else np.asarray(axis_map, dtype=float))
        if self.axis_map.shape != (3, 3):
            raise ValueError(f"axis_map must be 3x3, got {self.axis_map.shape}")
        if np.linalg.det(self.axis_map) < 0.0:
            raise ValueError("axis_map must be a proper rotation, not a reflection")
        self._bus = bus
        self._owns_bus = bus is None
        self.read_errors = 0

    @property
    def device(self) -> str:
        """The bus and address in a form suitable for logging.

        Returns:
            A string such as ``"/dev/i2c-1:0x68"``.
        """
        return f"/dev/i2c-{self.bus_number}:0x{self.address:02X}"

    def open(self) -> None:
        """Open the bus and verify the part's identity.

        Returns:
            None.

        Raises:
            OSError: If the bus cannot be opened or the part does not answer.
            RuntimeError: If ``WHO_AM_I`` is not ``0x68``.
        """
        if self._bus is None:
            from smbus2 import SMBus  # imported here so tests need no hardware
            self._bus = SMBus(self.bus_number)
        identity = self._bus.read_byte_data(self.address, _REG_WHO_AM_I)
        if identity != 0x68:
            raise RuntimeError(
                f"MPU6050 at {self.device} answered WHO_AM_I=0x{identity:02X}, "
                f"expected 0x68; check AD0 and the wiring"
            )

    def close(self) -> None:
        """Close the bus when this object opened it.

        Returns:
            None. An injected bus is left alone.
        """
        if self._owns_bus and self._bus is not None:
            self._bus.close()
            self._bus = None

    def configure(self) -> None:
        """Wake the part and set the ranges and rates this project expects.

        Returns:
            None.

        Raises:
            OSError: If a register write is rejected.
        """
        if self._bus is None:
            raise RuntimeError("Mpu6050.open() must be called before configure()")
        # PLL from the X gyro, then sleep cleared.
        self._bus.write_byte_data(self.address, _REG_PWR_MGMT_1, 0x01)
        # 200 Hz sample rate with a 44 Hz DLPF: 1 kHz / (1 + 4).
        self._bus.write_byte_data(self.address, _REG_SMPLRT_DIV, 0x04)
        self._bus.write_byte_data(self.address, _REG_CONFIG, 0x03)
        self._bus.write_byte_data(self.address, _REG_GYRO_CONFIG, 0x00)
        self._bus.write_byte_data(self.address, _REG_ACCEL_CONFIG, 0x00)

    def read_raw(self) -> tuple[np.ndarray, np.ndarray, float]:
        """Read one 14-byte burst in the sensor's own axes.

        Returns:
            ``(accel_g, gyro_dps, temperature_c)`` with the raw part axes, before
            the mounting map and before gyro-bias removal.

        Raises:
            OSError: If the transfer fails, typically a NACK from a reset part.
        """
        if self._bus is None:
            raise RuntimeError("Mpu6050.open() must be called before read_raw()")
        try:
            data = self._bus.read_i2c_block_data(self.address, _REG_ACCEL_XOUT_H, 14)
        except OSError:
            self.read_errors += 1
            raise
        values = [
            int.from_bytes(bytes(data[i:i + 2]), "big", signed=True)
            for i in range(0, 14, 2)
        ]
        ax, ay, az, temp, gx, gy, gz = values
        accel = np.array([ax, ay, az], dtype=float) / _ACCEL_LSB_PER_G
        gyro = np.array([gx, gy, gz], dtype=float) / _GYRO_LSB_PER_DPS
        return accel, gyro, temp / 340.0 + 36.53

    def to_head(self, accel: np.ndarray, gyro: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        """Apply the mounting map to sensor-frame vectors.

        Args:
            accel: Sensor-frame acceleration, g.
            gyro: Sensor-frame angular rate, degrees per second.

        Returns:
            ``(accel_head, gyro_head)`` in head-body axes.
        """
        return (self.axis_map @ np.asarray(accel, dtype=float),
                self.axis_map @ np.asarray(gyro, dtype=float))

    def read(self) -> tuple[np.ndarray, np.ndarray, float]:
        """Read one burst and return it in head-body axes.

        Returns:
            ``(accel_head_g, gyro_head_dps, temperature_c)``.

        Raises:
            OSError: If the transfer fails.
        """
        accel, gyro, temperature = self.read_raw()
        accel_head, gyro_head = self.to_head(accel, gyro)
        return accel_head, gyro_head, temperature


class HeadImu:
    """Sample a head-mounted MPU6050 in a background thread.

    The thread owns the bus reads and the fusion state. Call :meth:`calibrate`
    once while the wearer is still, then :meth:`start`; read the newest sample
    with :meth:`latest`.

    Args:
        mpu: Configured driver instance.
        rate_hz: Sampling rate, hertz. Must be positive.
        filter_: Fusion filter, or ``None`` for a default Mahony filter.

    Raises:
        ValueError: If ``rate_hz`` is not positive.
    """

    def __init__(self, mpu: Mpu6050, rate_hz: float = DEFAULT_RATE_HZ,
                 filter_: MahonyFilter | None = None) -> None:
        if rate_hz <= 0:
            raise ValueError(f"rate_hz must be positive, got {rate_hz!r}")
        self.mpu = mpu
        self.rate_hz = float(rate_hz)
        self.filter = filter_ or MahonyFilter()
        self._bias_dps = np.zeros(3)
        self._latest: HeadSample | None = None
        self._lock = threading.Lock()
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None
        self.samples = 0

    def calibrate(self, still_s: float = 2.0) -> tuple[float, np.ndarray]:
        """Average the gyro while the wearer holds still.

        Args:
            still_s: Calibration window in seconds. The sample count is this
                multiplied by the rate.

        Returns:
            ``(spread_dps, bias_dps)``: the worst per-axis peak-to-peak spread in
            the window, and the mean rate subtracted from every later sample.

        Raises:
            OSError: If every read in the window fails, which usually means the
                part is not responding rather than that the wearer moved.
        """
        count = max(10, int(round(still_s * self.rate_hz)))
        samples: list[np.ndarray] = []
        period = 1.0 / self.rate_hz
        deadline = time.monotonic() + still_s + 1.0
        while len(samples) < count and time.monotonic() < deadline:
            started = time.monotonic()
            try:
                _, gyro, _ = self.mpu.read()
                samples.append(gyro)
            except (OSError, RuntimeError):
                if not samples:
                    raise
            remaining = period - (time.monotonic() - started)
            if remaining > 0:
                time.sleep(remaining)
        if not samples:
            raise OSError(f"no MPU6050 samples from {self.mpu.device}")
        stacked = np.array(samples)
        bias = stacked.mean(axis=0)
        spread = float(np.max(stacked.max(axis=0) - stacked.min(axis=0)))
        self._bias_dps = bias
        return spread, bias

    @property
    def gyro_bias_dps(self) -> np.ndarray:
        """The calibrated gyro bias in head-body axes.

        Returns:
            A three-vector in degrees per second; zero before calibration.
        """
        return self._bias_dps.copy()

    def start(self) -> None:
        """Start sampling in a daemon thread.

        Returns:
            None. Safe to call twice.
        """
        if self._thread is not None:
            return
        self._stop.clear()
        self._thread = threading.Thread(target=self._run, name="head-imu", daemon=True)
        self._thread.start()

    def stop(self) -> None:
        """Stop the sampling thread and wait briefly for it.

        Returns:
            None. Safe to call when the thread never started.
        """
        self._stop.set()
        if self._thread is not None:
            self._thread.join(timeout=2.0)
            self._thread = None

    def close(self) -> None:
        """Stop the thread and close the bus.

        Returns:
            None.
        """
        self.stop()
        self.mpu.close()

    def latest(self) -> HeadSample | None:
        """Return the most recent sample without blocking.

        Returns:
            The newest :class:`HeadSample`, or ``None`` before the first read.
        """
        with self._lock:
            return self._latest

    def _run(self) -> None:
        """Sample, fuse and publish until :meth:`stop` is called.

        Returns:
            None. Read failures are counted and skipped; twenty in a row trigger
            one reopen attempt, which recovers a part that browned out without
            taking the process down.
        """
        period = 1.0 / self.rate_hz
        last = time.monotonic()
        consecutive = 0
        next_deadline = time.monotonic()
        while not self._stop.is_set():
            try:
                accel, gyro, temperature = self.mpu.read()
                consecutive = 0
            except (OSError, RuntimeError):
                consecutive += 1
                if consecutive >= 20:
                    consecutive = 0
                    try:
                        self.mpu.close()
                        self.mpu.open()
                        self.mpu.configure()
                    except (OSError, RuntimeError):
                        pass
                time.sleep(0.05)
                continue

            now = time.monotonic()
            dt = now - last
            last = now
            gyro = gyro - self._bias_dps
            self.filter.update(gyro, accel, dt)
            sample = HeadSample(
                quaternion=self.filter.quaternion,
                euler_deg=quat_to_euler_deg(self.filter.quaternion),
                accel_g=accel,
                gyro_dps=gyro,
                temperature_c=temperature,
                timestamp=now,
                valid=self.filter.initialized,
            )
            with self._lock:
                self._latest = sample
            self.samples += 1

            next_deadline += period
            delay = next_deadline - time.monotonic()
            if delay > 0:
                time.sleep(delay)
            else:
                next_deadline = time.monotonic()


class SerialHead:
    """Fuse raw ``H1`` head samples emitted by the compute unit's bridge.

    The bridge measures the still offsets and sends bias-corrected samples in the
    sensor's own axes; this class applies the mounting map and runs the same
    Mahony filter as the direct I2C path. The bridge's boot identity is watched:
    a restart resets the filter, because the yaw reference and the offsets are
    new. The caller feeds rows from the serial stream; there is no thread.

    Args:
        axis_map: Sensor-to-head signed permutation, or ``None`` for identity.
        filter_: Fusion filter, or ``None`` for a default Mahony filter.

    Raises:
        ValueError: If ``axis_map`` is not a 3x3 proper rotation.
    """

    def __init__(self, axis_map: np.ndarray | None = None,
                 filter_: MahonyFilter | None = None) -> None:
        self.axis_map = (np.eye(3) if axis_map is None
                         else np.asarray(axis_map, dtype=float))
        if self.axis_map.shape != (3, 3):
            raise ValueError(f"axis_map must be 3x3, got {self.axis_map.shape}")
        if np.linalg.det(self.axis_map) < 0.0:
            raise ValueError("axis_map must be a proper rotation, not a reflection")
        self.filter = filter_ or MahonyFilter()
        self.samples = 0
        self.uncalibrated = 0
        self._latest: HeadSample | None = None
        self._last_timestamp: float | None = None
        self._last_boot: int | None = None

    def describe(self) -> str:
        """Describe the source for the startup log.

        Returns:
            A line naming the bridge and the Pi-side fusion.
        """
        return ("serial H1 from the ESP-NOW bridge at 100 Hz; "
                "mounting map and Mahony fusion on the Pi")

    def latest(self) -> HeadSample | None:
        """Return the most recent fused sample.

        Returns:
            The newest :class:`HeadSample`, or ``None`` before the first row.
        """
        return self._latest

    def reset(self) -> None:
        """Discard the orientation and the timing state.

        Returns:
            None. The next :meth:`feed` reseeds from gravity.
        """
        self.filter.reset()
        self._last_timestamp = None
        self._latest = None

    def stop(self) -> None:
        """Stop the source.

        Returns:
            None. There is no thread to stop.
        """
        return

    def close(self) -> None:
        """Release the source.

        Returns:
            None. There is nothing to release.
        """
        return

    def feed(self, row: H1Row, timestamp: float | None = None) -> HeadSample:
        """Fuse one bridge sample.

        Args:
            row: Decoded ``H1`` row in the sensor's own axes.
            timestamp: Monotonic seconds at which the line was read; ``None``
                reads the clock now. The fusion's ``dt`` comes from this clock,
                not from the bridge's ``t_us``, so USB jitter does not become
                integrated rotation.

        Returns:
            The updated :class:`HeadSample` in the head body frame.

        Raises:
            Nothing; a bridge reboot or a gap resets or clamps the filter.
        """
        now = time.monotonic() if timestamp is None else float(timestamp)
        if self._last_boot is not None and row.boot != self._last_boot:
            self.filter.reset()
            self._last_timestamp = None

        dt = 0.0 if self._last_timestamp is None else now - self._last_timestamp
        accel = self.axis_map @ np.asarray(row.accel_g, dtype=float)
        gyro = self.axis_map @ np.asarray(row.gyro_dps, dtype=float)
        self.filter.update(gyro, accel, dt)

        quaternion = self.filter.quaternion
        sample = HeadSample(
            quaternion=quaternion,
            euler_deg=quat_to_euler_deg(quaternion),
            accel_g=accel,
            gyro_dps=gyro,
            temperature_c=row.temp_c,
            timestamp=now,
            valid=self.filter.initialized,
        )
        self._latest = sample
        self._last_timestamp = now
        self._last_boot = row.boot
        self.samples += 1
        if not row.calibrated:
            self.uncalibrated += 1
        return sample
