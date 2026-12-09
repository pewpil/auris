"""Receive and decode the pointer's sensor stream.

Two pointer schemas are recognised, plus the bridge's head-IMU lines. The
deployed pointer firmware (`pointer/firmware/pointer_sensor_node/`) emits the
versioned ``P1`` CSV carried by ESP-NOW and relayed verbatim onto USB serial by
the compute unit's bridge:

    P1,seq,t_us,boot,btn,qw,qx,qy,qz,roll_deg,pitch_deg,yaw_deg,
    gx_dps,gy_dps,gz_dps,ax_g,ay_g,az_g,temp_C,range_mm,range_status,
    range_age_ms,flags,reset

The same bridge emits one ``H1`` line per head-IMU sample at 100 Hz, interleaved
with the pointer rows and serialised so the two never overlap:

    H1,seq,t_us,boot,ax_g,ay_g,az_g,gx_dps,gy_dps,gz_dps,temp_C,flags

The older bring-up sketch (`pointer/firmware/node_test/`) broadcasts a
tab-separated row over Wi-Fi UDP, and only while the laser button is held. It
remains supported so the earlier milestone can still be exercised:

    t_ms  btn  ax_g ay_g az_g  gx_dps gy_dps gz_dps  temp_C  imu  range_mm
    status  sig_MCPS  amb_MCPS  tof

Because the older fields are padded, that parser splits on arbitrary whitespace
rather than on tabs alone. A sensor that failed contributes the literal ``nan``
for its own columns, and an explicit status word (``imu``, ``tof``) names the
failure, so a dropped read is never mistaken for a real zero. This matches the
pointer's no-signal-is-signal rule and is preserved here: a missing value becomes
``None`` rather than ``0.0``.

The ``P1`` parser does the same with the firmware's own sentinels: ``range_mm =
-1``, ``range_status = 255`` and ``range_age_ms = -1`` mean "no measurement",
never a plausible zero.

Because the fields are padded, the parser splits on arbitrary whitespace rather
than on tabs alone. A sensor that failed contributes the literal ``nan`` for its
own columns, and an explicit status word (``imu``, ``tof``) names the failure, so
a dropped read is never mistaken for a real zero. This matches the pointer's
no-signal-is-signal rule and is preserved here: a missing value becomes ``None``
rather than ``0.0``.

Nothing here invents data or smooths over a short row. A datagram that does not
decode completely is rejected and reported, because a half-parsed row silently
attached to the previous one would be worse than a visible gap.
"""

from __future__ import annotations

import math
import socket
from dataclasses import dataclass, field

__all__ = [
    "FIELD_NAMES",
    "P1_FIELDS",
    "H1_FIELDS",
    "MAX_RANGE_AGE_MS",
    "LINK_PORT",
    "PointerRow",
    "P1Row",
    "H1Row",
    "parse_row",
    "parse_p1",
    "parse_h1",
    "parse_any",
    "listener",
]


#: UDP port the pointer broadcasts to. Must match ``LINK_PORT`` in the firmware.
LINK_PORT = 5005

#: Column order the pointer emits, used for both parsing and reporting.
FIELD_NAMES = (
    "t_ms",
    "btn",
    "ax_g",
    "ay_g",
    "az_g",
    "gx_dps",
    "gy_dps",
    "gz_dps",
    "temp_C",
    "imu",
    "range_mm",
    "status",
    "sig_MCPS",
    "amb_MCPS",
    "tof",
)


def _optional_float(token: str) -> float | None:
    """Parse a numeric field that may be absent.

    The firmware writes the literal ``nan`` when a read failed, so that spelling
    is the one recognised as absence. It is mapped to ``None`` rather than to a
    float NaN because a caller comparing values needs a distinguishable "no
    value", and ``nan != nan`` makes that easy to forget.

    Args:
        token: The raw field text.

    Returns:
        The value in the field's own units, or ``None`` if the token is ``nan``
        or otherwise not a finite number.
    """
    lowered = token.strip().lower()
    if lowered in ("nan", "timeout", ""):
        return None
    try:
        value = float(lowered)
    except ValueError:
        return None
    return value if math.isfinite(value) else None


def _optional_int(token: str) -> int | None:
    """Parse a whole-number field that may be absent.

    Args:
        token: The raw field text.

    Returns:
        The value truncated to an integer, or ``None`` when the field carries
        ``nan`` or is not numeric.
    """
    value = _optional_float(token)
    return None if value is None else int(value)


@dataclass(frozen=True)
class PointerRow:
    """One decoded sample as the pointer broadcast it.

    Every attribute mirrors a column of the pointer's stream, in the pointer's
    own units and frame. No conversion or calibration is applied here: this is
    the raw record, and anything that needs corrected values should say so
    explicitly rather than relying on a quiet adjustment at parse time.

    Attributes:
        t_ms: Milliseconds since the pointer booted, as the ESP32 counted them.
            Not comparable with this machine's clock; it establishes ordering
            and inter-sample spacing only.
        btn: ``1`` while the laser button is held, ``0`` otherwise. Because the
            pointer only transmits while held, every received row should carry
            ``1``; a ``0`` indicates the button was released mid-transmission.
        ax_g: Acceleration along the pointer's X axis, in g, raw at +/-2 g full
            scale, including the part's zero-g offset.
        ay_g: Acceleration along Y, in g.
        az_g: Acceleration along Z, in g.
        gx_dps: Angular rate about X, in degrees per second, raw at
            +/-250 deg/s full scale.
        gy_dps: Angular rate about Y, in deg/s.
        gz_dps: Angular rate about Z, in deg/s.
        temp_c: The MPU6050's die temperature in degrees Celsius. This is the
            sensor's own temperature, not the ambient air.
        imu: The IMU transfer's verdict, ``ok``, ``short``, or ``nack``.
            ``ok`` is the only value that makes the acceleration and angular-rate
            fields meaningful.
        range_mm: Time-of-flight distance along the pointer's beam, in
            millimetres, or ``None`` when the ToF read timed out. This is the
            sensor's raw target distance and is not corrected for the module's
            offset.
        status: The VL53L1X range status enum, or ``None`` when absent. ``0``
            means a valid measurement; ``7`` is normal near-field behaviour in
            long mode rather than a fault.
        sig_mcps: Peak signal rate, in million counts per second.
        amb_mcps: Ambient rate, in million counts per second.
        tof: The ToF read's verdict, ``ok`` or ``timeout``.
        received_at: Monotonic seconds on this machine when the datagram
            arrived, or ``None`` when the row was parsed from text rather than
            received. Useful for measuring link latency against ``t_ms``.
        source: ``(host, port)`` the datagram came from, or ``None``.
    """

    t_ms: int
    btn: int
    ax_g: float | None
    ay_g: float | None
    az_g: float | None
    gx_dps: float | None
    gy_dps: float | None
    gz_dps: float | None
    temp_c: float | None
    imu: str
    range_mm: int | None
    status: int | None
    sig_mcps: float | None
    amb_mcps: float | None
    tof: str
    received_at: float | None = field(default=None, repr=False)
    source: tuple[str, int] | None = field(default=None, repr=False)

    @property
    def gravity_magnitude_g(self) -> float | None:
        """Magnitude of the raw acceleration vector, in g.

        This is the cheapest sanity check on the IMU: a resting pointer should
        read about 1 g regardless of orientation. The bench GY-521 is known to
        carry a large zero-g offset, so values near 0.7 or 1.35 are expected from
        that part rather than signalling a broken link.

        Returns:
            ``sqrt(ax^2 + ay^2 + az^2)`` in g, or ``None`` if any axis is
            missing.
        """
        axes = (self.ax_g, self.ay_g, self.az_g)
        if any(value is None for value in axes):
            return None
        return math.sqrt(sum(value * value for value in axes))

    @property
    def imu_ok(self) -> bool:
        """Whether the acceleration and rate fields carry real measurements.

        Returns:
            True only when the pointer reported ``imu`` as ``ok``.
        """
        return self.imu == "ok"

    @property
    def tof_ok(self) -> bool:
        """Whether the range fields carry a fresh measurement.

        Returns:
            True only when the pointer reported ``tof`` as ``ok``.
        """
        return self.tof == "ok"


def parse_row(text: str) -> PointerRow:
    """Decode one datagram payload into a :class:`PointerRow`.

    Args:
        text: The datagram payload as ASCII text, with or without a trailing
            newline. Fields are whitespace-separated and may carry the
            fixed-width padding the firmware emits.

    Returns:
        The decoded row, with absent values mapped to ``None``.

    Raises:
        ValueError: If the payload does not split into exactly the expected
            number of fields, or if the mandatory ``t_ms``/``btn`` fields are
            not numeric. Both indicate a malformed or foreign datagram rather
            than a sensor fault, so they are rejected loudly instead of being
            half-parsed.
    """
    tokens = text.split()
    if len(tokens) != len(FIELD_NAMES):
        raise ValueError(
            f"expected {len(FIELD_NAMES)} fields, got {len(tokens)}: "
            f"{text[:120]!r}"
        )

    try:
        t_ms = int(tokens[0])
        btn = int(tokens[1])
    except ValueError as exc:
        raise ValueError(f"leading fields are not numeric: {text[:120]!r}") from exc

    return PointerRow(
        t_ms=t_ms,
        btn=btn,
        ax_g=_optional_float(tokens[2]),
        ay_g=_optional_float(tokens[3]),
        az_g=_optional_float(tokens[4]),
        gx_dps=_optional_float(tokens[5]),
        gy_dps=_optional_float(tokens[6]),
        gz_dps=_optional_float(tokens[7]),
        temp_c=_optional_float(tokens[8]),
        imu=tokens[9],
        range_mm=_optional_int(tokens[10]),
        status=_optional_int(tokens[11]),
        sig_mcps=_optional_float(tokens[12]),
        amb_mcps=_optional_float(tokens[13]),
        tof=tokens[14],
    )


#: Column order of the deployed ``P1`` CSV, after the leading ``P1`` token.
P1_FIELDS = (
    "seq",
    "t_us",
    "boot",
    "btn",
    "qw",
    "qx",
    "qy",
    "qz",
    "roll_deg",
    "pitch_deg",
    "yaw_deg",
    "gx_dps",
    "gy_dps",
    "gz_dps",
    "ax_g",
    "ay_g",
    "az_g",
    "temp_C",
    "range_mm",
    "range_status",
    "range_age_ms",
    "flags",
    "reset",
)

#: Flag bit meanings in the ``P1`` ``flags`` field.
P1_FLAG_CALIBRATED = 0x01
P1_FLAG_IMU_FRESH = 0x02
P1_FLAG_TOF_FRESH = 0x04
P1_FLAG_LINK_UP = 0x08

#: Column order of the bridge's head-IMU ``H1`` CSV, after the leading ``H1``.
H1_FIELDS = (
    "seq",
    "t_us",
    "boot",
    "ax_g",
    "ay_g",
    "az_g",
    "gx_dps",
    "gy_dps",
    "gz_dps",
    "temp_C",
    "flags",
)

#: Flag bit meanings in the ``H1`` ``flags`` field.
H1_FLAG_CALIBRATED = 0x01
H1_FLAG_FRESH = 0x02

#: ``range_status`` a VL53L1X reports for a valid measurement.
P1_RANGE_STATUS_VALID = 0

#: Oldest ToF measurement still treated as a current distance, milliseconds.
#: The VL53L1X measures at about 20 Hz; the pointer holds its last range while
#: no new measurement arrives, so a frozen range grows in age without changing.
#: Five measurement periods is generous but still short enough to mute before
#: the user hears a stuck distance.
MAX_RANGE_AGE_MS = 250


def _required_float(token: str, field: str) -> float:
    """Parse a mandatory finite floating-point field.

    Args:
        token: Raw field text.
        field: Field name, used in the error message.

    Returns:
        The parsed value.

    Raises:
        ValueError: If the text is not a finite number.
    """
    try:
        value = float(token)
    except ValueError as exc:
        raise ValueError(f"{field} is not numeric: {token!r}") from exc
    if not math.isfinite(value):
        raise ValueError(f"{field} is not finite: {token!r}")
    return value


def _required_int(token: str, field: str) -> int:
    """Parse a mandatory integer field, accepting ``0x`` hexadecimal for flags.

    Args:
        token: Raw field text.
        field: Field name, used in the error message.

    Returns:
        The parsed integer.

    Raises:
        ValueError: If the text is not an integer.
    """
    try:
        return int(token, 0)
    except ValueError as exc:
        raise ValueError(f"{field} is not an integer: {token!r}") from exc


@dataclass(frozen=True)
class P1Row:
    """One decoded ``P1`` sample from the deployed pointer firmware.

    The values are the firmware's own calibrated outputs, in the pointer's body
    and world frames. No filtering or conversion is applied here: this is the
    record the pointer sent, and anything that needs a different frame should say
    so explicitly.

    Attributes:
        seq: Packet sequence, incremented only when a packet is sent. A gap is a
            lost packet.
        t_us: Microseconds since the pointer booted, extended across the 32-bit
            ``micros()`` wrap. Not comparable with this machine's clock.
        boot: Boot counter from the pointer's NVS. A change means the pointer
            restarted, which invalidates any yaw alignment computed against the
            previous boot.
        btn: ``1`` while the laser button is held, ``0`` otherwise.
        qw, qx, qy, qz: Body-to-world quaternion, normalised on the pointer.
        roll_deg, pitch_deg, yaw_deg: Intrinsic ZYX Euler angles, degrees,
            carried for reporting; prefer the quaternion for geometry.
        gx_dps, gy_dps, gz_dps: Calibrated body rate, degrees per second.
        ax_g, ay_g, az_g: Calibrated acceleration, g.
        temp_c: MPU6050 die temperature, degrees Celsius.
        range_mm: ToF distance along the beam, millimetres, or ``None`` when the
            firmware sent its -1 sentinel.
        range_status: VL53L1X range status, or ``None`` for the 255 sentinel.
            ``0`` is valid; ``7`` is near-field wrap and is not a distance.
        range_age_ms: Age of the last ToF measurement, milliseconds, or ``None``
            for the -1 sentinel.
        flags: Firmware flag byte; see :data:`P1_FLAG_CALIBRATED` and friends.
        reset: ``esp_reset_reason()`` at the pointer's boot.
        received_at: Monotonic seconds on this machine when the line was read, or
            ``None`` when parsed from text rather than received.
        source: Description of the transport that produced the line, or ``None``.
    """

    seq: int
    t_us: int
    boot: int
    btn: int
    qw: float
    qx: float
    qy: float
    qz: float
    roll_deg: float
    pitch_deg: float
    yaw_deg: float
    gx_dps: float | None
    gy_dps: float | None
    gz_dps: float | None
    ax_g: float
    ay_g: float
    az_g: float
    temp_c: float | None
    range_mm: int | None
    range_status: int | None
    range_age_ms: int | None
    flags: int
    reset: int
    received_at: float | None = field(default=None, repr=False)
    source: str | None = field(default=None, repr=False)

    @property
    def calibrated(self) -> bool:
        """Whether the pointer's ``@CAL`` calibration is valid.

        Returns:
            True when ``flags`` bit 0 is set.
        """
        return bool(self.flags & P1_FLAG_CALIBRATED)

    @property
    def imu_fresh(self) -> bool:
        """Whether the IMU produced a fresh sample for this packet.

        Returns:
            True when ``flags`` bit 1 is set.
        """
        return bool(self.flags & P1_FLAG_IMU_FRESH)

    @property
    def tof_fresh(self) -> bool:
        """Whether the ToF produced a fresh measurement for this packet.

        Returns:
            True when ``flags`` bit 2 is set.
        """
        return bool(self.flags & P1_FLAG_TOF_FRESH)

    @property
    def link_up(self) -> bool:
        """Whether the pointer's radio transport considers itself ready.

        Returns:
            True when ``flags`` bit 3 is set.
        """
        return bool(self.flags & P1_FLAG_LINK_UP)

    @property
    def quaternion(self) -> tuple[float, float, float, float]:
        """The body-to-world orientation as ``(w, x, y, z)``.

        Returns:
            The four quaternion components in the firmware's order.
        """
        return (self.qw, self.qx, self.qy, self.qz)

    @property
    def range_m(self) -> float | None:
        """The ToF range in metres, ignoring freshness and status.

        Returns:
            ``range_mm / 1000`` when present, otherwise ``None``.
        """
        return None if self.range_mm is None else self.range_mm / 1000.0

    @property
    def usable_range_m(self) -> float | None:
        """The ToF range in metres, but only when it is a valid distance.

        A missing measurement and a near-field wrap (status 7) both return
        ``None``. Using a wrap as a distance would place the sound farther away
        than the target actually is, which is the wrong direction for the cue.
        A range older than :data:`MAX_RANGE_AGE_MS` is also rejected: the
        pointer holds its last measurement when the ToF stops producing new
        ones, so a frozen range would otherwise hold the sound at a stale
        distance.

        Returns:
            The range in metres, or ``None`` when it must not be used.
        """
        if (not self.tof_fresh or self.range_status != P1_RANGE_STATUS_VALID
                or self.range_age_ms is None
                or self.range_age_ms > MAX_RANGE_AGE_MS):
            return None
        return self.range_m


def parse_p1(text: str) -> P1Row:
    """Decode one ``P1`` CSV line from the deployed pointer firmware.

    Args:
        text: The line as ASCII text, with or without trailing whitespace.

    Returns:
        The decoded row, with the firmware's no-measurement sentinels mapped to
        ``None``.

    Raises:
        ValueError: If the line is not a ``P1`` row, does not have exactly the
            expected number of comma-separated fields, or carries a field that is
            not numeric. A malformed line is rejected rather than half-parsed.
    """
    tokens = text.strip().split(",")
    if len(tokens) != len(P1_FIELDS) + 1:
        raise ValueError(
            f"expected {len(P1_FIELDS) + 1} comma fields, got {len(tokens)}: "
            f"{text[:120]!r}"
        )
    if tokens[0] != "P1":
        raise ValueError(f"not a P1 row: {tokens[0]!r}")

    values = tokens[1:]
    seq = _required_int(values[0], "seq")
    t_us = _required_int(values[1], "t_us")
    boot = _required_int(values[2], "boot")
    btn = _required_int(values[3], "btn")
    qw = _required_float(values[4], "qw")
    qx = _required_float(values[5], "qx")
    qy = _required_float(values[6], "qy")
    qz = _required_float(values[7], "qz")
    range_mm = _required_int(values[18], "range_mm")
    range_status = _required_int(values[19], "range_status")
    range_age_ms = _required_int(values[20], "range_age_ms")

    return P1Row(
        seq=seq,
        t_us=t_us,
        boot=boot,
        btn=btn,
        qw=qw,
        qx=qx,
        qy=qy,
        qz=qz,
        roll_deg=_required_float(values[8], "roll_deg"),
        pitch_deg=_required_float(values[9], "pitch_deg"),
        yaw_deg=_required_float(values[10], "yaw_deg"),
        gx_dps=_required_float(values[11], "gx_dps"),
        gy_dps=_required_float(values[12], "gy_dps"),
        gz_dps=_required_float(values[13], "gz_dps"),
        ax_g=_required_float(values[14], "ax_g"),
        ay_g=_required_float(values[15], "ay_g"),
        az_g=_required_float(values[16], "az_g"),
        temp_c=_required_float(values[17], "temp_c"),
        range_mm=None if range_mm < 0 else range_mm,
        range_status=None if range_status == 255 else range_status,
        range_age_ms=None if range_age_ms < 0 else range_age_ms,
        flags=_required_int(values[21], "flags"),
        reset=_required_int(values[22], "reset"),
    )


@dataclass(frozen=True)
class H1Row:
    """One head-IMU sample emitted by the bridge.

    The values are in the MPU6050's own axes, corrected for the still offsets the
    bridge measured at boot. The compute unit applies its mounting map and fuses
    them; nothing here is in the head frame yet.

    Attributes:
        seq: H1 sequence, incremented only when a line is emitted. A gap is a
            lost sample.
        t_us: Microseconds since the bridge booted, from its 32-bit counter. It
            wraps every ~71 minutes; the compute unit times the fusion from its
            own receive clock and uses this only for ordering.
        boot: Random boot identity from the bridge. A change means the bridge
            restarted, so the filter and gyro bias must be treated as new.
        ax_g, ay_g, az_g: Acceleration in the sensor frame, g.
        gx_dps, gy_dps, gz_dps: Angular rate in the sensor frame, deg/s.
        temp_c: MPU6050 die temperature, degrees Celsius.
        flags: Bit 0 calibration valid, bit 1 sample fresh.
        received_at: Monotonic seconds on this machine when the line was read.
        source: Description of the transport that produced the line.
    """

    seq: int
    t_us: int
    boot: int
    ax_g: float
    ay_g: float
    az_g: float
    gx_dps: float
    gy_dps: float
    gz_dps: float
    temp_c: float
    flags: int
    received_at: float | None = field(default=None, repr=False)
    source: str | None = field(default=None, repr=False)

    @property
    def calibrated(self) -> bool:
        """Whether the bridge's still calibration was accepted.

        Returns:
            True when ``flags`` bit 0 is set.
        """
        return bool(self.flags & H1_FLAG_CALIBRATED)

    @property
    def fresh(self) -> bool:
        """Whether the bridge considered this sample fresh.

        Returns:
            True when ``flags`` bit 1 is set.
        """
        return bool(self.flags & H1_FLAG_FRESH)

    @property
    def accel_g(self) -> tuple[float, float, float]:
        """The sensor-frame acceleration.

        Returns:
            ``(ax_g, ay_g, az_g)`` in g.
        """
        return (self.ax_g, self.ay_g, self.az_g)

    @property
    def gyro_dps(self) -> tuple[float, float, float]:
        """The sensor-frame angular rate.

        Returns:
            ``(gx_dps, gy_dps, gz_dps)`` in degrees per second.
        """
        return (self.gx_dps, self.gy_dps, self.gz_dps)


def parse_h1(text: str) -> H1Row:
    """Decode one head-IMU ``H1`` line from the bridge.

    Args:
        text: The line as ASCII text, with or without trailing whitespace.

    Returns:
        The decoded row.

    Raises:
        ValueError: If the line is not an ``H1`` row, has the wrong number of
            comma-separated fields, or carries a field that is not numeric.
    """
    tokens = text.strip().split(",")
    if len(tokens) != len(H1_FIELDS) + 1:
        raise ValueError(
            f"expected {len(H1_FIELDS) + 1} comma fields, got {len(tokens)}: "
            f"{text[:120]!r}"
        )
    if tokens[0] != "H1":
        raise ValueError(f"not an H1 row: {tokens[0]!r}")

    values = tokens[1:]
    return H1Row(
        seq=_required_int(values[0], "seq"),
        t_us=_required_int(values[1], "t_us"),
        boot=_required_int(values[2], "boot"),
        ax_g=_required_float(values[3], "ax_g"),
        ay_g=_required_float(values[4], "ay_g"),
        az_g=_required_float(values[5], "az_g"),
        gx_dps=_required_float(values[6], "gx_dps"),
        gy_dps=_required_float(values[7], "gy_dps"),
        gz_dps=_required_float(values[8], "gz_dps"),
        temp_c=_required_float(values[9], "temp_c"),
        flags=_required_int(values[10], "flags"),
    )


def parse_usb_table_row(text: str) -> P1Row:
    """Decode the pointer firmware's 12-column USB debug table.

    Args:
        text: One whitespace-separated ASCII row containing milliseconds since
            pointer boot, button state, ZYX Euler angles in degrees, body-frame
            acceleration in g, range in millimetres, status, age in milliseconds,
            and hexadecimal freshness flags.

    Returns:
        A P1Row that preserves the emitted orientation, acceleration, range, and
        button data. The table omits boot ID, gyro, temperature, and sequence;
        those fields are marked unavailable or represented by the table clock.

    Raises:
        ValueError: If the row has the wrong number of columns or invalid values.
    """
    import math

    tokens = text.split()
    if len(tokens) != 12:
        raise ValueError(f"expected 12 USB table fields, got {len(tokens)}")
    try:
        t_ms = int(tokens[0])
        button = int(tokens[1])
        roll_deg, pitch_deg, yaw_deg = (float(value) for value in tokens[2:5])
        ax_g, ay_g, az_g = (float(value) for value in tokens[5:8])
        range_mm = int(tokens[8])
        range_status = int(tokens[9])
        range_age_ms = int(tokens[10])
        flags = int(tokens[11], 0)
    except ValueError as exc:
        raise ValueError(f"invalid pointer USB table row: {text[:120]!r}") from exc
    if button not in (0, 1):
        raise ValueError(f"button state must be 0 or 1, got {button}")
    if not all(math.isfinite(value) for value in (roll_deg, pitch_deg, yaw_deg, ax_g, ay_g, az_g)):
        raise ValueError("pointer USB table contains a non-finite sensor value")

    roll, pitch, yaw = (math.radians(value) * 0.5 for value in (roll_deg, pitch_deg, yaw_deg))
    sr, cr = math.sin(roll), math.cos(roll)
    sp, cp = math.sin(pitch), math.cos(pitch)
    sy, cy = math.sin(yaw), math.cos(yaw)
    return P1Row(
        seq=t_ms,
        t_us=t_ms * 1000,
        boot=0,
        btn=button,
        qw=cr * cp * cy + sr * sp * sy,
        qx=sr * cp * cy - cr * sp * sy,
        qy=cr * sp * cy + sr * cp * sy,
        qz=cr * cp * sy - sr * sp * cy,
        roll_deg=roll_deg,
        pitch_deg=pitch_deg,
        yaw_deg=yaw_deg,
        gx_dps=None,
        gy_dps=None,
        gz_dps=None,
        ax_g=ax_g,
        ay_g=ay_g,
        az_g=az_g,
        temp_c=None,
        range_mm=None if range_mm < 0 else range_mm,
        range_status=None if range_status == 255 else range_status,
        range_age_ms=None if range_age_ms < 0 else range_age_ms,
        flags=flags,
        reset=0,
        source="usb-table",
    )


def parse_any(text: str) -> P1Row | H1Row | PointerRow:
    """Decode any supported stream line.

    Args:
        text: One line from the bridge's serial link or a UDP datagram.

    Returns:
        An :class:`H1Row` for a line beginning ``H1,``, a :class:`P1Row` for
        ``P1,``, otherwise a legacy :class:`PointerRow`.

    Raises:
        ValueError: If the line does not decode as any schema.
    """
    stripped = text.lstrip()
    if stripped.startswith("H1,"):
        return parse_h1(stripped)
    if stripped.startswith("P1,"):
        return parse_p1(stripped)
    tokens = stripped.split()
    if len(tokens) == 12 and tokens[-1].lower().startswith("0x"):
        return parse_usb_table_row(stripped)
    return parse_row(text)


def listener(port: int = LINK_PORT, host: str = "0.0.0.0",
             timeout: float | None = 1.0) -> socket.socket:
    """Open a UDP socket bound to the pointer's broadcast port.

    Args:
        port: UDP port to bind. Defaults to :data:`LINK_PORT`, which must match
            the firmware's ``LINK_PORT``.
        host: Interface to bind. The wildcard ``0.0.0.0`` is correct here because
            the pointer broadcasts to the subnet address and the datagram's
            destination is not a local interface address.
        timeout: Seconds :meth:`socket.socket.recvfrom` waits before raising
            :class:`TimeoutError`. ``None`` blocks indefinitely.

    Returns:
        A bound, unconnected UDP socket. The caller owns it and must close it.

    Raises:
        OSError: If the port cannot be bound, typically because another
            receiver is already listening on it.
    """
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    # Allow rebinding while a previous run's socket drains, and permit several
    # local consumers (the CLI plus an instrumented session) to coexist.
    sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    sock.settimeout(timeout)
    sock.bind((host, port))
    return sock
