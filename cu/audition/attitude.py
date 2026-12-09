"""Estimate the pointer's attitude and aim direction from its raw IMU stream.

The pointer's bring-up sketch (`pointer/firmware/node_test/`) transmits raw sensor
registers, not orientation: accelerations in g and angular rates in deg/s, with no
fusion performed on the microcontroller. This module does that fusion on the
compute unit, because that is where the rest of the geometry lives.

Frames and conventions
----------------------
**Body frame** — the IMU's own axes as mounted on the pointer: ``+X`` forward along
the aim, ``+Y`` to the right, ``+Z`` up when the pointer is held level. When held
level and still the accelerometer reads approximately ``(0, 0, +1) g``, because
the part measures the reaction to gravity.

**World frame** — level, sharing the body frame's orientation when the pointer is
level: ``+X`` straight ahead, ``+Y`` to the right, ``+Z`` up. This is the frame
the rendered sound is placed in. It is *not* the head frame: with no head-mounted
IMU yet, the head is assumed to face straight ahead along ``+X``, so the two
coincide for now.

**Attitude** — three angles in degrees, composing as
``R = Rz(yaw) · Ry(-pitch) · Rx(roll)``:

``roll``
    Bank about the aim axis, ``+`` rolling the right side down. Does not move the
    aim direction, since it turns about that axis.
``pitch``
    Nose up/down, ``+`` for nose up. The sign inside ``Ry`` is negated because a
    positive rotation about ``+Y`` (to the right) tips ``+X`` downward, which is
    the opposite of what "nose up" should mean.
``yaw``
    Turn left/right, ``+`` to the right, about the world's vertical axis.

``azimuth`` is reported as ``atan2(Y, X)``: 0 straight ahead along ``+X``,
positive to the right. The earlier transposition of this is the sort of error that
looks like a plausible reading rather than a bug, so it is called out here.

What is observable and what is not
----------------------------------
Gravity gives roll and pitch absolutely: both are measured against a real physical
reference on every sample, so they do not drift. Yaw has no absolute reference,
because an MPU6050 has no magnetometer, so it is integrated from the gyroscope
alone and accumulates error without bound. That is a property of the sensor, not
of this filter. For the sound, it means turning left and right — the axis the
listener steers by — is the one that slowly becomes wrong.

The complementary filter is the same construction the pointer's own `imu_test`
sketch uses, moved here so the pointer can stay a raw sensor node.
"""

from __future__ import annotations

import math
from dataclasses import dataclass

import numpy as np

__all__ = [
    "Attitude",
    "AttitudeFilter",
    "aim_vector",
    "azimuth_elevation_deg",
    "AXIS_CHOICES",
]

DEG_PER_RAD = 57.29577951308232
RAD_PER_DEG = 0.017453292519943295

#: Local aim axes accepted by :func:`aim_vector`, as body-frame unit vectors.
#: ``+x`` is the conventional one: forward along the pointer when it is level.
AXIS_CHOICES: dict[str, tuple[float, float, float]] = {
    "+x": (1.0, 0.0, 0.0),
    "-x": (-1.0, 0.0, 0.0),
    "+y": (0.0, 1.0, 0.0),
    "-y": (0.0, -1.0, 0.0),
    "+z": (0.0, 0.0, 1.0),
    "-z": (0.0, 0.0, -1.0),
}


@dataclass(frozen=True)
class Attitude:
    """An orientation estimate in the conventions described in the module docstring.

    Attributes:
        roll_deg: Bank about the aim axis, degrees, ``+`` right side down, in
            ``(-180, 180]``. Absolute, from gravity.
        pitch_deg: Nose up/down, degrees, ``+`` nose up, in ``[-90, 90]``.
            Absolute, from gravity.
        yaw_deg: Turn left/right, degrees, ``+`` to the right. Integrated from the
            gyroscope and deliberately not wrapped, so its unbounded growth stays
            visible instead of being hidden by a mod operation.
        valid: False when the sample could not be used — for example when the
            accelerometer fields were absent — in which case the angles carry the
            previous values and must not be treated as a measurement.
    """

    roll_deg: float
    pitch_deg: float
    yaw_deg: float
    valid: bool = True


def _angles_from_gravity(accel_g: np.ndarray) -> tuple[float, float]:
    """Derive roll and pitch from the measured gravity direction.

    Only meaningful while the device is not accelerating: during motion the
    accelerometer measures specific force rather than gravity. The filter blends
    this slowly, which is what keeps a transient from dominating the estimate.

    Args:
        accel_g: Body-frame acceleration in g, ordered ``(x, y, z)``.

    Returns:
        ``(roll_deg, pitch_deg)`` in degrees, with the sign conventions in the
        module docstring: positive roll is right-side-down, positive pitch is nose
        up. Returns ``(0.0, 0.0)`` when the vector is degenerate, since a zero
        reading carries no gravity direction to measure.
    """
    ax, ay, az = (float(accel_g[0]), float(accel_g[1]), float(accel_g[2]))
    if math.hypot(math.hypot(ax, ay), az) < 1e-6:
        return 0.0, 0.0
    roll = math.atan2(ay, az) * DEG_PER_RAD
    planar = math.hypot(ay, az)
    pitch = math.atan2(ax, planar) * DEG_PER_RAD
    return roll, pitch


def _rotation_matrix(attitude: Attitude) -> np.ndarray:
    """Build the body-to-world rotation matrix for an attitude.

    Args:
        attitude: The attitude to convert.

    Returns:
        A 3x3 matrix mapping body-frame vectors into world-frame vectors, equal to
        ``Rz(yaw) · Ry(-pitch) · Rx(roll)``.
    """
    roll = attitude.roll_deg * RAD_PER_DEG
    pitch = attitude.pitch_deg * RAD_PER_DEG
    yaw = attitude.yaw_deg * RAD_PER_DEG

    cx, sx = math.cos(roll), math.sin(roll)
    cy, sy = math.cos(pitch), math.sin(pitch)
    cz, sz = math.cos(yaw), math.sin(yaw)

    rx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]], dtype=float)
    # Negated pitch: a positive rotation about +Y tips +X downward.
    ry = np.array([[cy, 0, -sy], [0, 1, 0], [sy, 0, cy]], dtype=float)
    rz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]], dtype=float)
    return rz @ ry @ rx


def aim_vector(attitude: Attitude, axis: str = "+x") -> np.ndarray:
    """Return the pointer's aim direction as a unit vector in the world frame.

    The pointer's aim axis in the body frame must be known before this can be
    correct, and it depends on how the IMU is physically mounted. That mapping is
    not derivable from the data, so it is a parameter rather than an assumption
    buried in the maths.

    Args:
        attitude: The current orientation estimate.
        axis: Body-frame axis the pointer aims along, one of :data:`AXIS_CHOICES`.
            Which one is correct is a bench question: hold the pointer at a known
            bearing and check the printed azimuth.

    Returns:
        A unit 3-vector ``(x, y, z)`` in the world frame, where ``+X`` is straight
        ahead, ``+Y`` is to the right, and ``+Z`` is up.

    Raises:
        ValueError: If ``axis`` is not one of :data:`AXIS_CHOICES`.
    """
    if axis not in AXIS_CHOICES:
        raise ValueError(
            f"unknown aim axis {axis!r}; choose one of {', '.join(AXIS_CHOICES)}"
        )
    return _rotation_matrix(attitude) @ np.array(AXIS_CHOICES[axis], dtype=float)


def azimuth_elevation_deg(vector: np.ndarray) -> tuple[float, float]:
    """Convert a world-frame direction into bearing and elevation.

    Args:
        vector: A 3-vector in the world frame; need not be normalised. ``+X`` is
            straight ahead, ``+Y`` right, ``+Z`` up.

    Returns:
        ``(azimuth_deg, elevation_deg)``. Azimuth is 0 straight ahead, positive to
        the right, spanning ``(-180, 180]``. Elevation is 0 on the horizon,
        positive upward, spanning ``[-90, 90]``. A degenerate vector yields
        ``(0.0, 0.0)``.
    """
    x, y, z = (float(vector[0]), float(vector[1]), float(vector[2]))
    norm = math.sqrt(x * x + y * y + z * z)
    if norm < 1e-9:
        return 0.0, 0.0
    azimuth = math.atan2(y, x) * DEG_PER_RAD
    elevation = math.asin(max(-1.0, min(1.0, z / norm))) * DEG_PER_RAD
    return azimuth, elevation


class AttitudeFilter:
    """Fuse accelerometer and gyroscope samples into a running attitude estimate.

    Gravity pins roll and pitch on a slow time constant while the gyroscope
    carries them through fast motion; yaw integrates from the gyroscope alone. The
    filter is stateful and expects samples in order.

    Args:
        time_constant_s: Blend horizon in seconds. Larger values trust the
            accelerometer more and respond more slowly to real rotation; smaller
            values trust the gyroscope and let its bias accumulate faster. Half a
            second matches the pointer's own `imu_test` and behaves well for
            handheld motion.

    Raises:
        ValueError: If ``time_constant_s`` is not positive.

    Note:
        The caller must supply a correct ``dt``. This filter does not read a clock,
        so it can be driven from the pointer's own timestamps and is testable
        without waiting.
    """

    def __init__(self, time_constant_s: float = 0.5) -> None:
        if time_constant_s <= 0:
            raise ValueError(
                f"time_constant_s must be positive, got {time_constant_s!r}"
            )
        self.time_constant_s = float(time_constant_s)
        self._roll = 0.0
        self._pitch = 0.0
        self._yaw = 0.0
        self._seeded = False

    @property
    def attitude(self) -> Attitude:
        """The most recent estimate.

        Returns:
            The current :class:`Attitude`, with ``valid`` False until the first
            sample has been supplied.
        """
        return Attitude(self._roll, self._pitch, self._yaw, valid=self._seeded)

    def reset(self) -> None:
        """Discard all state, returning to the unseeded condition.

        Returns:
            None. Called when the pointer restarts or its timestamps jump, so a
            discontinuity is not integrated as if it were real motion.
        """
        self._roll = 0.0
        self._pitch = 0.0
        self._yaw = 0.0
        self._seeded = False

    def update(self, accel_g: np.ndarray | None, gyro_dps: np.ndarray | None,
               dt_s: float) -> Attitude:
        """Advance the estimate by one sample.

        Args:
            accel_g: Body-frame acceleration in g, or ``None`` when the pointer
                reported a failed IMU transfer. ``None`` means the sample is
                skipped entirely rather than treated as zero acceleration, which
                would be read as free fall and corrupt the gravity reference.
            gyro_dps: Body-frame angular rate in deg/s, or ``None`` for the same
                reason.
            dt_s: Seconds since the previous accepted sample. Ignored on the first
                sample, which only seeds roll and pitch from gravity.

        Returns:
            The updated :class:`Attitude`. When either input is ``None``, the
            previous angles are returned with ``valid`` False and no state change,
            so a dropped sample cannot inject a fictitious rotation.
        """
        if accel_g is None or gyro_dps is None:
            return Attitude(self._roll, self._pitch, self._yaw, valid=False)

        roll_grav, pitch_grav = _angles_from_gravity(accel_g)

        if not self._seeded:
            # Seed from gravity so the first reported angle is already meaningful
            # and the filter does not have to converge from zero.
            self._roll = roll_grav
            self._pitch = pitch_grav
            self._yaw = 0.0
            self._seeded = True
            return self.attitude

        if dt_s <= 0.0:
            return Attitude(self._roll, self._pitch, self._yaw, valid=False)

        alpha = self.time_constant_s / (self.time_constant_s + dt_s)

        # Rotation rates about the body axes. Nose-up pitch is a *negative*
        # rotation about +Y, matching the negated Ry in _rotation_matrix.
        roll_gyro = self._roll + float(gyro_dps[0]) * dt_s
        pitch_gyro = self._pitch - float(gyro_dps[1]) * dt_s

        self._roll = alpha * roll_gyro + (1.0 - alpha) * roll_grav
        self._pitch = alpha * pitch_gyro + (1.0 - alpha) * pitch_grav
        self._yaw += float(gyro_dps[2]) * dt_s

        # Keep roll and pitch in a canonical range; yaw is left unwrapped because
        # it accumulates and wrapping it would hide that it drifts.
        self._roll = (self._roll + 180.0) % 360.0 - 180.0
        self._pitch = max(-90.0, min(90.0, self._pitch))

        return self.attitude
