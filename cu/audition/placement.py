"""Place a ToF hit in the listener's head frame and map it onto the tone.

This is the geometric core for locating the ToF hit in the listener's head
frame. The pointer stream supplies ToF range, button and IMU orientation; the
head IMU supplies relative orientation during tag occlusion; and a fresh camera
cube pose supplies raygun origin and aim direction while visible. Vision is
authoritative for raygun orientation whenever it is fresh.
Frames
------
The **head body frame** is right-handed with ``+X`` forward, ``+Z`` up and
therefore ``+Y`` to the **left** (``X x Y = Z``). Azimuth is ``atan2(y, x)``, so
it is positive to the left. The stereo pan convention is positive to the right,
so the last step negates it. That sign is easy to invert by accident, which is
why it lives in one function and is covered by a test.

The **pointer world frame** and the **head world frame** are each gravity-aligned
but have independent yaw zeroes: neither MPU6050 has a magnetometer, so each
filter starts with yaw zero wherever the device happened to be. A single rotation
about the vertical, :func:`compute_yaw_offset`, ties them together. Roll and
pitch need no alignment because gravity is an absolute reference for both.

The placement
-------------
With ``u`` the ToF beam unit vector in the head frame, ``d`` the range, ``t`` the
pointer position in the head frame, and ``p = t + d*u`` the hit:

``|p|`` is the distance from the head to the hit, and ``p/|p|`` is the direction.
Loudness uses ``|p|`` rather than ``d`` so the gain is correct at short range,
where the arm's length is a large fraction of the target distance. The direction
uses ``p`` rather than ``u`` for the same reason.

Without a camera fix, ``t`` is the configured default baseline along the beam
(0.4 m unless changed) and the placement still works; only the parallax
correction is missing. Set the baseline to zero to put the pointer at the head.
"""

from __future__ import annotations

import math
from dataclasses import dataclass

import numpy as np

from .mahony import Quaternion, quat_to_matrix
from .spatial import (
    AZIMUTH_FULL_SCALE_DEG,
    DEFAULT_MAX_RANGE_M,
    SpatialState,
    azimuth_to_pan,
    range_to_gain,
)

__all__ = [
    "Placement",
    "compute_yaw_offset",
    "compute_camera_yaw_offset",
    "place",
    "camera_to_head_matrix",
    "marker_to_head",
    "rotation_z",
    "DEFAULT_MAX_RANGE_M",
    "DEFAULT_BASELINE_M",
    "CAMERA_AXES_IN_HEAD",
]

#: Head-to-pointer distance used when no camera fix is available, in metres.
#: A hand-held pointer is roughly an arm's length from the head; using this
#: instead of zero keeps near targets from being made too loud.
DEFAULT_BASELINE_M = 0.4

#: Rotation taking a point in the OpenCV camera frame (+X right, +Y down, +Z
#: forward) into the head body frame (+X forward, +Y left, +Z up). It is a
#: proper rotation for a camera mounted square to the head; a tilted mount is
#: composed with it by :func:`camera_to_head_matrix`.
CAMERA_AXES_IN_HEAD = np.array([
    [0.0, 0.0, 1.0],
    [-1.0, 0.0, 0.0],
    [0.0, -1.0, 0.0],
], dtype=float)


def rotation_z(angle_rad: float) -> np.ndarray:
    """Build a rotation about the ``+Z`` axis.

    Args:
        angle_rad: Rotation angle in radians, positive from ``+X`` toward ``+Y``.

    Returns:
        A 3x3 float rotation matrix.
    """
    c = math.cos(angle_rad)
    s = math.sin(angle_rad)
    return np.array([[c, -s, 0.0], [s, c, 0.0], [0.0, 0.0, 1.0]], dtype=float)


def _mount_rotation(pitch_deg: float, yaw_deg: float, roll_deg: float) -> np.ndarray:
    """Build a small camera-mount correction as intrinsic ZYX angles.

    Args:
        pitch_deg: Mount pitch error, degrees.
        yaw_deg: Mount yaw error, degrees.
        roll_deg: Mount roll error, degrees.

    Returns:
        A 3x3 rotation matrix applied to camera-frame vectors before the optical
        axes are mapped onto the head frame.
    """
    rx = np.array([[1.0, 0.0, 0.0],
                   [0.0, math.cos(math.radians(roll_deg)), -math.sin(math.radians(roll_deg))],
                   [0.0, math.sin(math.radians(roll_deg)), math.cos(math.radians(roll_deg))]])
    ry = np.array([[math.cos(math.radians(pitch_deg)), 0.0, math.sin(math.radians(pitch_deg))],
                   [0.0, 1.0, 0.0],
                   [-math.sin(math.radians(pitch_deg)), 0.0, math.cos(math.radians(pitch_deg))]])
    rz = rotation_z(math.radians(yaw_deg))
    return rz @ ry @ rx


def camera_to_head_matrix(pitch_deg: float = 0.0, yaw_deg: float = 0.0,
                          roll_deg: float = 0.0) -> np.ndarray:
    """Return the camera-to-head rotation for a mounted camera.

    Args:
        pitch_deg: Mount pitch error, degrees, zero for a square mount.
        yaw_deg: Mount yaw error, degrees.
        roll_deg: Mount roll error, degrees.

    Returns:
        A 3x3 matrix mapping camera-frame vectors into the head body frame.
    """
    return CAMERA_AXES_IN_HEAD @ _mount_rotation(pitch_deg, yaw_deg, roll_deg)


def marker_to_head(translation_cam_m: np.ndarray, rotation: np.ndarray,
                   offset_head_m: np.ndarray | None = None) -> np.ndarray:
    """Convert the marker centre from the camera frame into the head frame.

    Args:
        translation_cam_m: Marker centre in the camera frame, metres, as
            :attr:`aruco_pose.pose.MarkerObservation.translation_m` reports it.
        rotation: Camera-to-head rotation from :func:`camera_to_head_matrix`.
        offset_head_m: Camera origin in the head frame, metres. ``None`` treats
            the camera as the head origin.

    Returns:
        The marker centre in the head body frame, metres.
    """
    head = np.asarray(rotation, dtype=float) @ np.asarray(translation_cam_m, dtype=float)
    if offset_head_m is not None:
        head = head + np.asarray(offset_head_m, dtype=float)
    return head


def compute_yaw_offset(pointer_quat: Quaternion, aim_axis: np.ndarray,
                       head_quat: Quaternion) -> float:
    """Measure the yaw rotation from the pointer world frame to the head world frame.

    The user points the pointer along their gaze when this is called. The
    horizontal projection of the beam is declared to be the head's forward
    direction, and the returned angle is the rotation about ``+Z`` that makes
    that true.

    Args:
        pointer_quat: Pointer body-to-world quaternion.
        aim_axis: ToF beam direction in the pointer body frame, a unit 3-vector.
        head_quat: Head body-to-world quaternion.

    Returns:
        The yaw offset in radians, to be applied to pointer-world vectors before
        they are expressed in the head frame.

    Raises:
        ValueError: If either horizontal projection is shorter than half a unit
            vector, which means the pointer or the head is aimed too steeply for
            the alignment to be well conditioned.
    """
    pointer_world = quat_to_matrix(pointer_quat) @ np.asarray(aim_axis, dtype=float)
    head_forward_world = quat_to_matrix(head_quat) @ np.array([1.0, 0.0, 0.0])

    px, py = float(pointer_world[0]), float(pointer_world[1])
    hx, hy = float(head_forward_world[0]), float(head_forward_world[1])
    p_norm = math.hypot(px, py)
    h_norm = math.hypot(hx, hy)
    if p_norm < 0.5 or h_norm < 0.5:
        raise ValueError(
            "alignment needs the pointer and the head aimed within about 60 "
            "degrees of level; aim straight ahead and try again"
        )
    # Signed angle from the pointer's horizontal beam to the head's horizontal
    # forward, about +Z.
    return math.atan2(px * hy - py * hx, px * hx + py * hy)


def compute_camera_yaw_offset(
    pointer_quat: Quaternion,
    head_quat: Quaternion,
    camera_rotation_head: np.ndarray,
) -> float:
    """Recover the pointer-to-head yaw alignment from one visible cube pose.

    Args:
        pointer_quat: Pointer body-to-world quaternion, ordered ``(w, x, y, z)``.
        head_quat: Head body-to-world quaternion in its independent world frame.
        camera_rotation_head: Camera-observed pointer-cube-to-head-body rotation,
            as a 3x3 dimensionless matrix.

    Returns:
        Yaw rotation in radians that maps the pointer world frame into the head
        world frame; this replaces the accumulated IMU yaw offset.

    Raises:
        ValueError: If the camera matrix is not a finite proper rotation or its
            horizontal yaw projection is too small to resolve reliably.
    """
    camera_matrix = np.asarray(camera_rotation_head, dtype=float)
    if camera_matrix.shape != (3, 3) or not np.all(np.isfinite(camera_matrix)):
        raise ValueError("camera_rotation_head must be a finite 3x3 matrix")
    determinant = float(np.linalg.det(camera_matrix))
    if (not np.allclose(camera_matrix.T @ camera_matrix, np.eye(3), atol=1e-3)
            or not math.isclose(determinant, 1.0, rel_tol=0.0, abs_tol=1e-3)):
        raise ValueError("camera_rotation_head must be a proper rotation")

    pointer_world = quat_to_matrix(pointer_quat)
    head_world = quat_to_matrix(head_quat)
    world_alignment = head_world @ camera_matrix @ pointer_world.T
    horizontal_norm = math.hypot(
        float(world_alignment[0, 0]), float(world_alignment[1, 0])
    )
    if horizontal_norm < 0.5:
        raise ValueError("camera pose does not provide a stable yaw alignment")
    return math.atan2(
        float(world_alignment[1, 0]), float(world_alignment[0, 0])
    )


@dataclass(frozen=True)
class Placement:
    """One hit point expressed in the listener's head frame.

    Attributes:
        direction_head: Unit vector from the head toward the hit, in the head
            body frame. ``+X`` forward, ``+Y`` left, ``+Z`` up.
        hit_head_m: Hit point in the head frame, metres, or ``None`` when there
            was no usable range.
        range_m: ToF range along the beam, metres, or ``None``.
        distance_m: Distance from the head to the hit, metres, or ``None``.
        azimuth_deg: Bearing in the head frame, degrees, positive to the left.
        elevation_deg: Elevation in the head frame, degrees, positive up.
        gain: Amplitude multiplier in ``[0, 1]`` from :func:`range_to_gain`.
        pan: Stereo position in ``[-1, 1]``, positive to the right.
        baseline: ``"camera"`` when a fresh camera fix supplied the pointer
            position, ``"hold"`` when the last fix is being held, ``"default"``
            when the configured default baseline is used, or ``"assumed"`` when
            the pointer is treated as co-located with the head.
        pointer_head_m: Pointer origin in the head frame, metres. It is carried
            for reporting and for the debug view, which draws the pointer at the
            position the beam starts from. ``None`` only for a placement built
            without an origin.
    """

    direction_head: np.ndarray
    hit_head_m: np.ndarray | None
    range_m: float | None
    distance_m: float | None
    azimuth_deg: float
    elevation_deg: float
    gain: float
    pan: float
    baseline: str
    pointer_head_m: np.ndarray | None = None

    def to_spatial(self) -> SpatialState:
        """Convert the placement into the renderer's parameter carrier.

        Returns:
            A :class:`audition.spatial.SpatialState` whose ``range_m`` is the
            head-to-hit distance, so the printed value is the one the gain used.
        """
        return SpatialState(
            gain=self.gain,
            pan=self.pan,
            azimuth_deg=self.azimuth_deg,
            elevation_deg=self.elevation_deg,
            range_m=self.distance_m,
        )

    def __repr__(self) -> str:
        """Return a compact one-line description for logging.

        Returns:
            A line naming the bearing, elevation, distance, gain and baseline.
        """
        distance = "nan" if self.distance_m is None else f"{self.distance_m:.2f}m"
        return (
            f"Placement(az={self.azimuth_deg:+.1f}deg, "
            f"el={self.elevation_deg:+.1f}deg, dist={distance}, "
            f"gain={self.gain:.3f}, pan={self.pan:+.2f}, "
            f"baseline={self.baseline})"
        )


def _silent(direction: np.ndarray, range_m: float | None,
            baseline: str,
            pointer_head_m: np.ndarray | None = None) -> Placement:
    """Build a silent placement that still carries a direction for reporting.

    Args:
        direction_head: Unit vector in the head frame.
        range_m: ToF range in metres, or ``None``.
        baseline: Baseline provenance string.
        pointer_head_m: Pointer origin in the head frame, metres, or ``None``.

    Returns:
        A placement with zero gain and zero pan.
    """
    azimuth = math.degrees(math.atan2(float(direction[1]), float(direction[0])))
    elevation = math.degrees(math.asin(max(-1.0, min(1.0, float(direction[2])))))
    return Placement(
        direction_head=direction,
        hit_head_m=None,
        range_m=range_m,
        distance_m=None,
        azimuth_deg=azimuth,
        elevation_deg=elevation,
        gain=0.0,
        pan=0.0,
        baseline=baseline,
        pointer_head_m=pointer_head_m,
    )


def place(*, pointer_quat: Quaternion, aim_axis: np.ndarray,
          range_m: float | None, head_quat: Quaternion,
          yaw_offset_rad: float,
          beam_direction_head: np.ndarray | None = None,
          pointer_position_head_m: np.ndarray | None = None,
          default_baseline_m: float = 0.0,
          max_range_m: float = DEFAULT_MAX_RANGE_M,
          full_scale_deg: float = AZIMUTH_FULL_SCALE_DEG,
          baseline: str = "assumed") -> Placement:
    """Place one ToF hit in the head frame and derive the audible parameters.

    Args:
        pointer_quat: Pointer body-to-world quaternion from the ``P1`` row.
        aim_axis: ToF beam direction in the pointer body frame, a unit 3-vector.
        range_m: ToF range along the beam in metres, or ``None`` when there is no
            usable measurement.
        head_quat: Head body-to-world quaternion.
        yaw_offset_rad: Rotation about ``+Z`` taking pointer-world vectors into
            the head world frame, from :func:`compute_yaw_offset`.
        beam_direction_head: Optional authoritative unit beam from the camera-observed
            cube pose, expressed in the head body frame. When present, it bypasses
            both IMU orientations for this update.
        pointer_position_head_m: Pointer position in the head frame, metres, from
            the camera. ``None`` uses ``default_baseline_m`` along the beam.
        default_baseline_m: Head-to-pointer distance used when
            ``pointer_position_head_m`` is ``None``, metres. Zero places the
            pointer at the head; 0.4 m is the project's arm's-length default.
        max_range_m: Distance at which the tone falls silent, metres.
        full_scale_deg: Bearing at which the pan reaches a full side, degrees.
        baseline: Provenance of ``pointer_position_head_m``, echoed in the result.

    Returns:
        The :class:`Placement`. When ``range_m`` is ``None`` the result is silent
        but still carries the beam direction for the terminal.

    Raises:
        ValueError: If ``max_range_m`` or ``full_scale_deg`` is not positive.
    """
    if beam_direction_head is None:
        pointer_world = quat_to_matrix(pointer_quat) @ np.asarray(aim_axis, dtype=float)
        beam_world = rotation_z(yaw_offset_rad) @ pointer_world
        head_rotation = quat_to_matrix(head_quat)
        beam_head = head_rotation.T @ beam_world
    else:
        beam_head = np.asarray(beam_direction_head, dtype=float).reshape(3)
    norm = float(np.linalg.norm(beam_head))
    if norm < 1e-9:
        beam_head = np.array([1.0, 0.0, 0.0])
    else:
        beam_head = beam_head / norm

    if pointer_position_head_m is None:
        # No camera fix: place the pointer along its own beam at the configured
        # baseline. That preserves the bearing and adds the missing distance,
        # which is the part the gain needs.
        origin = float(default_baseline_m) * beam_head
    else:
        origin = np.asarray(pointer_position_head_m, dtype=float)

    if range_m is None or not math.isfinite(range_m) or range_m < 0.0:
        return _silent(beam_head, range_m, baseline, origin)

    hit = origin + float(range_m) * beam_head
    distance = float(np.linalg.norm(hit))
    if distance < 1e-6:
        return _silent(beam_head, range_m, baseline, origin)

    direction = hit / distance
    azimuth = math.degrees(math.atan2(float(direction[1]), float(direction[0])))
    elevation = math.degrees(math.asin(max(-1.0, min(1.0, float(direction[2])))))
    gain = range_to_gain(distance, max_range_m)
    # Azimuth is positive to the left; the pan convention is positive right.
    pan = azimuth_to_pan(-azimuth, full_scale_deg)

    return Placement(
        direction_head=direction,
        hit_head_m=hit,
        range_m=float(range_m),
        distance_m=distance,
        azimuth_deg=azimuth,
        elevation_deg=elevation,
        gain=gain,
        pan=pan,
        baseline=baseline,
        pointer_head_m=origin,
    )
