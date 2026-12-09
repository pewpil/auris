"""Fuse a head-mounted MPU6050 into a body-to-world quaternion.

This is a Python port of the pointer firmware's Mahony filter
(`pointer/firmware/pointer_sensor_node/src/fusion.cpp`), kept deliberately close
to the C++ so both ends of the project share one convention. The pointer fuses
onboard and sends its quaternion; the compute unit fuses the head IMU here.

Frames and conventions
----------------------
The body axes are the MPU6050's own axes after the caller's mounting map. A
right-handed body frame with ``+X`` forward and ``+Z`` up necessarily has ``+Y``
to the **left** (``X x Y = Z``). That is the frame this module reports in, and
the placement code converts it to an audio pan by negating the azimuth.

"World" means the frame the filter started in: gravity-aligned, with ``+Z`` up
and yaw zeroed at initialisation. There is no magnetometer, so yaw is relative
and drifts with residual gyro bias. It is not comparable with another device's
world frame until a yaw offset is measured; see :mod:`audition.placement`.

The quaternion is **body-to-world**: applying it to a body vector gives that
vector in world coordinates. Euler angles, when reported, are intrinsic ZYX in
degrees. Positive yaw turns the body's ``+X`` toward ``+Y``, which is a left turn
in this right-handed frame. Pitch follows the standard ZYX convention and is
therefore positive **nose-down**; the quaternion is the authoritative output, and
:mod:`audition.placement` derives elevation from the beam vector, where positive
is up.
"""

from __future__ import annotations

import math

import numpy as np

__all__ = [
    "Quaternion",
    "identity_quaternion",
    "quat_normalize",
    "quat_from_euler_deg",
    "quat_to_euler_deg",
    "quat_to_matrix",
    "quat_rotate_world_to_body",
    "quat_rotate_body_to_world",
    "MahonyFilter",
]

#: A quaternion ordered ``(w, x, y, z)``.
Quaternion = tuple[float, float, float, float]

DEG_PER_RAD = 57.29577951308232
RAD_PER_DEG = 0.017453292519943295

#: Mahony proportional gain. The firmware uses 0.8 and no integral term because
#: its gyro is calibrated; the head IMU is calibrated the same way at startup.
DEFAULT_KP = 0.8

#: Accelerometer magnitude window, in g. Samples outside it (free fall, a hard
#: tap, a disconnected part reading zero) skip the gravity correction.
MIN_ACCEL_G = 0.2
MAX_ACCEL_G = 5.0

#: Integration step bounds, seconds. A scheduling hiccup is clamped rather than
#: allowed to fling the quaternion.
MIN_DT_S = 0.001
MAX_DT_S = 0.05


def identity_quaternion() -> Quaternion:
    """Return the identity orientation.

    Returns:
        ``(1.0, 0.0, 0.0, 0.0)``.
    """
    return (1.0, 0.0, 0.0, 0.0)


def quat_normalize(q: Quaternion) -> Quaternion:
    """Normalise a quaternion, falling back to identity when degenerate.

    Args:
        q: Any four components, ordered ``(w, x, y, z)``.

    Returns:
        A unit quaternion in the same direction, or the identity when the norm is
        non-finite or below ``1e-6``.
    """
    w, x, y, z = (float(q[0]), float(q[1]), float(q[2]), float(q[3]))
    norm = math.sqrt(w * w + x * x + y * y + z * z)
    if not math.isfinite(norm) or norm < 1.0e-6:
        return identity_quaternion()
    return (w / norm, x / norm, y / norm, z / norm)


def quat_from_euler_deg(roll_deg: float, pitch_deg: float, yaw_deg: float) -> Quaternion:
    """Build a body-to-world quaternion from intrinsic ZYX Euler angles.

    Args:
        roll_deg: Rotation about the body X axis, degrees.
        pitch_deg: Rotation about the body Y axis, degrees.
        yaw_deg: Rotation about the body Z axis, degrees.

    Returns:
        The unit quaternion ``(w, x, y, z)`` equal to ``Rz(yaw) Ry(pitch) Rx(roll)``.
    """
    hr = 0.5 * roll_deg * RAD_PER_DEG
    hp = 0.5 * pitch_deg * RAD_PER_DEG
    hy = 0.5 * yaw_deg * RAD_PER_DEG
    cr, sr = math.cos(hr), math.sin(hr)
    cp, sp = math.cos(hp), math.sin(hp)
    cy, sy = math.cos(hy), math.sin(hy)
    return quat_normalize((
        cr * cp * cy + sr * sp * sy,
        sr * cp * cy - cr * sp * sy,
        cr * sp * cy + sr * cp * sy,
        cr * cp * sy - sr * sp * cy,
    ))


def quat_to_euler_deg(q: Quaternion) -> tuple[float, float, float]:
    """Convert a body-to-world quaternion to intrinsic ZYX Euler angles.

    Args:
        q: Unit or non-unit quaternion, ordered ``(w, x, y, z)``.

    Returns:
        ``(roll_deg, pitch_deg, yaw_deg)`` in degrees. Pitch is in ``[-90, 90]``;
        roll and yaw are in ``(-180, 180]`` except at the gimbal singularity.
    """
    w, x, y, z = quat_normalize(q)
    sin_pitch = max(-1.0, min(1.0, 2.0 * (w * y - z * x)))
    roll = math.atan2(2.0 * (w * x + y * z), 1.0 - 2.0 * (x * x + y * y))
    pitch = math.asin(sin_pitch)
    yaw = math.atan2(2.0 * (w * z + x * y), 1.0 - 2.0 * (y * y + z * z))
    return (roll * DEG_PER_RAD, pitch * DEG_PER_RAD, yaw * DEG_PER_RAD)


def quat_to_matrix(q: Quaternion) -> np.ndarray:
    """Build the body-to-world rotation matrix for a quaternion.

    Args:
        q: Quaternion ordered ``(w, x, y, z)``; normalised internally.

    Returns:
        A 3x3 float array ``R`` such that ``R @ v_body`` is ``v_world``.
    """
    w, x, y, z = quat_normalize(q)
    return np.array([
        [1.0 - 2.0 * (y * y + z * z), 2.0 * (x * y - w * z), 2.0 * (x * z + w * y)],
        [2.0 * (x * y + w * z), 1.0 - 2.0 * (x * x + z * z), 2.0 * (y * z - w * x)],
        [2.0 * (x * z - w * y), 2.0 * (y * z + w * x), 1.0 - 2.0 * (x * x + y * y)],
    ], dtype=float)


def quat_rotate_world_to_body(q: Quaternion, v: np.ndarray) -> np.ndarray:
    """Rotate a world-frame vector into the body frame.

    Args:
        q: Body-to-world quaternion.
        v: Three-vector in world coordinates.

    Returns:
        The same vector expressed in body coordinates.
    """
    return quat_to_matrix(q).T @ np.asarray(v, dtype=float)


def quat_rotate_body_to_world(q: Quaternion, v: np.ndarray) -> np.ndarray:
    """Rotate a body-frame vector into the world frame.

    Args:
        q: Body-to-world quaternion.
        v: Three-vector in body coordinates.

    Returns:
        The same vector expressed in world coordinates.
    """
    return quat_to_matrix(q) @ np.asarray(v, dtype=float)


class MahonyFilter:
    """Fuse gyro and accelerometer samples into a body-to-world quaternion.

    Gravity pins roll and pitch on a slow time constant while the gyro carries
    them through fast motion; yaw integrates from the gyro alone. The filter is
    stateful and expects samples in order.

    Args:
        kp: Proportional gravity-correction gain, dimensionless. The firmware's
            0.8 is the default; larger values trust the accelerometer more.

    Raises:
        ValueError: If ``kp`` is negative or not finite.
    """

    def __init__(self, kp: float = DEFAULT_KP) -> None:
        if not math.isfinite(kp) or kp < 0.0:
            raise ValueError(f"kp must be finite and non-negative, got {kp!r}")
        self.kp = float(kp)
        self._q: Quaternion = identity_quaternion()
        self._initialized = False

    @property
    def initialized(self) -> bool:
        """Whether a first accelerometer sample has seeded the orientation.

        Returns:
            True once :meth:`begin` or :meth:`update` has run.
        """
        return self._initialized

    @property
    def quaternion(self) -> Quaternion:
        """The current body-to-world orientation.

        Returns:
            A unit quaternion ordered ``(w, x, y, z)``; identity before the first
            sample.
        """
        return self._q

    @property
    def euler_deg(self) -> tuple[float, float, float]:
        """The current orientation as intrinsic ZYX angles.

        Returns:
            ``(roll_deg, pitch_deg, yaw_deg)``.
        """
        return quat_to_euler_deg(self._q)

    def begin(self, accel_g: np.ndarray) -> None:
        """Seed roll and pitch from one accelerometer sample, with yaw zero.

        Args:
            accel_g: Body-frame acceleration in g, ordered ``(x, y, z)``.

        Returns:
            None. A degenerate or out-of-window sample seeds the identity, which
            is a safe state rather than a fictitious tilt.
        """
        ax, ay, az = (float(accel_g[0]), float(accel_g[1]), float(accel_g[2]))
        magnitude = math.sqrt(ax * ax + ay * ay + az * az)
        if not math.isfinite(magnitude) or not MIN_ACCEL_G <= magnitude <= MAX_ACCEL_G:
            self._q = identity_quaternion()
            self._initialized = True
            return
        roll = math.atan2(ay, az) * DEG_PER_RAD
        pitch = math.atan2(-ax, math.sqrt(ay * ay + az * az)) * DEG_PER_RAD
        self._q = quat_from_euler_deg(roll, pitch, 0.0)
        self._initialized = True

    def reset(self) -> None:
        """Discard the orientation and wait for a new accelerometer seed.

        Returns:
            None.
        """
        self._q = identity_quaternion()
        self._initialized = False

    def gravity_estimate(self) -> np.ndarray:
        """Return the accelerometer reading this orientation predicts at rest.

        Args:
            None.

        Returns:
            A unit three-vector in body coordinates: world ``+Z`` rotated into the
            body frame. At rest and level this is ``(0, 0, 1)`` because the part
            measures the reaction to gravity.
        """
        return quat_rotate_world_to_body(self._q, np.array([0.0, 0.0, 1.0]))

    def update(self, gyro_dps: np.ndarray, accel_g: np.ndarray,
               dt_s: float) -> Quaternion:
        """Advance the estimate by one sample.

        Args:
            gyro_dps: Body angular rate in degrees per second, ordered
                ``(x, y, z)``, already bias-corrected.
            accel_g: Body-frame acceleration in g, ordered ``(x, y, z)``.
            dt_s: Seconds since the previous accepted sample. Clamped to
                ``[1 ms, 50 ms]`` so a scheduling hiccup cannot fling the
                quaternion.

        Returns:
            The updated unit quaternion ``(w, x, y, z)``.
        """
        if not self._initialized:
            self.begin(accel_g)

        dt = max(MIN_DT_S, min(MAX_DT_S, float(dt_s)))
        gx, gy, gz = (float(gyro_dps[0]) * RAD_PER_DEG,
                      float(gyro_dps[1]) * RAD_PER_DEG,
                      float(gyro_dps[2]) * RAD_PER_DEG)

        ax, ay, az = (float(accel_g[0]), float(accel_g[1]), float(accel_g[2]))
        magnitude = math.sqrt(ax * ax + ay * ay + az * az)
        ex = ey = ez = 0.0
        if math.isfinite(magnitude) and MIN_ACCEL_G <= magnitude <= MAX_ACCEL_G:
            ax, ay, az = ax / magnitude, ay / magnitude, az / magnitude
            vx, vy, vz = self.gravity_estimate()
            # Error between the measured "up" and the predicted "up"; the cross
            # product is the rotation that would bring one onto the other.
            ex = ay * vz - az * vy
            ey = az * vx - ax * vz
            ez = ax * vy - ay * vx

        gx += self.kp * ex
        gy += self.kp * ey
        gz += self.kp * ez

        w, x, y, z = self._q
        h = 0.5 * dt
        self._q = quat_normalize((
            w + h * (-x * gx - y * gy - z * gz),
            x + h * (w * gx + y * gz - z * gy),
            y + h * (w * gy - x * gz + z * gx),
            z + h * (w * gz + x * gy - y * gx),
        ))
        return self._q
