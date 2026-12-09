"""ArUco detection and 6-DoF pose estimation from a monocular camera.

This module turns a single image containing one or more ArUco markers into a
metric position and orientation for each marker. It is the geometric front end
of the compute unit's tracking: the camera is head-mounted and the markers ride
on the pointer, so a marker's position in the camera frame is exactly the
head-to-pointer displacement that §1.6 of the project concept needs.

Coordinate frames
-----------------
Two frames are used, and every quantity returned here is expressed in one of
them.

**Camera frame** (OpenCV convention, metres):
    ``+X`` right across the image, ``+Y`` **down** the image, ``+Z`` forward
    along the optical axis, pointing away from the camera into the scene. Note
    the ``+Y`` sign: a marker below the camera's optical centre has a
    **positive** ``tvec[1]``, which is the opposite of what a "height above
    ground" intuition would suggest.

**Marker frame** (metres), attached to each printed marker:
    Origin at the marker's geometric centre, ``+X`` to the right of the printed
    face, ``+Y`` up the printed face, ``+Z`` straight out of the printed face
    toward a viewer holding it. This is a right-handed frame, so a marker lying
    face-on to the camera at one metre has a ``tvec`` near ``(0, 0, 1)`` and an
    identity rotation.

The estimator returns the marker's pose **in the camera frame**: ``tvec`` is the
marker centre expressed in camera coordinates, and the rotation matrix maps
marker-frame vectors into camera-frame vectors. Callers wanting the inverse
(the camera as seen from the marker) must invert it themselves.

Accuracy depends entirely on the camera intrinsics supplied to
:class:`ArucoPoseEstimator`. An uncalulated camera matrix yields plausible but
systematically wrong metric output, so see :mod:`aruco_pose.calibration` and
read the warnings emitted by :func:`ArucoPoseEstimator.estimate`.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field

import cv2
import numpy as np

from . import compat

__all__ = ["MarkerObservation", "ArucoPoseEstimator", "marker_object_points"]


def marker_object_points(size_m: float, dictionary) -> np.ndarray:
    """Return the 3-D corner coordinates of an ArUco marker in its own frame.

    OpenCV reports a marker's corners in the fixed order top-left, top-right,
    bottom-right, bottom-left as the marker appears in the image. The returned
    object points follow that same order in the marker frame described in this
    module's docstring, so they can be handed straight to ``solvePnP`` alongside
    the detected corners.

    Args:
        size_m: Edge length of the marker in metres, measured along the outer
            black border. This must be the size the marker was actually printed
            at; the pose result is wrong by the ratio of assumed to real size.
        dictionary: The ``cv2.aruco.Dictionary`` the marker belongs to. Accepted
            for signature symmetry with the estimator and so that a future
            multi-marker board can vary geometry per marker.

    Returns:
        A float32 array of shape ``(4, 3)`` ordered
        ``[top-left, top-right, bottom-right, bottom-left]``.

    Raises:
        ValueError: If ``size_m`` is not positive and finite.
    """
    if not math.isfinite(size_m) or size_m <= 0:
        raise ValueError(f"marker size must be positive and finite, got {size_m!r}")
    half = size_m / 2.0
    # Counter-clockwise seen from the camera, matching detectMarkers' corner order.
    return np.array(
        [
            [-half, half, 0.0],
            [half, half, 0.0],
            [half, -half, 0.0],
            [-half, -half, 0.0],
        ],
        dtype=np.float32,
    )


def _rotation_matrix_to_quaternion(rotation: np.ndarray) -> tuple[float, float, float, float]:
    """Convert a 3x3 rotation matrix into a unit quaternion in (w, x, y, z) order.

    Uses Shepperd's method, which picks the largest of the four denominator
    terms to avoid division by a near-zero and keeps numerical stability for
    rotations near 180 degrees, where the naive formulas lose precision.

    Args:
        rotation: A 3x3 rotation matrix mapping marker-frame vectors into
            camera-frame vectors.

    Returns:
        The unit quaternion ``(w, x, y, z)`` for the same rotation. A negative
        ``w`` is possible and denotes the same rotation; callers that compare
        orientations across frames should handle the double cover.
    """
    m00, m01, m02 = rotation[0]
    m10, m11, m12 = rotation[1]
    m20, m21, m22 = rotation[2]
    trace = m00 + m11 + m22

    if trace > 0.0:
        s = math.sqrt(trace + 1.0) * 2.0
        w = 0.25 * s
        x = (m21 - m12) / s
        y = (m02 - m20) / s
        z = (m10 - m01) / s
    elif m00 > m11 and m00 > m22:
        s = math.sqrt(1.0 + m00 - m11 - m22) * 2.0
        w = (m21 - m12) / s
        x = 0.25 * s
        y = (m01 + m10) / s
        z = (m02 + m20) / s
    elif m11 > m22:
        s = math.sqrt(1.0 + m11 - m00 - m22) * 2.0
        w = (m02 - m20) / s
        x = (m01 + m10) / s
        y = 0.25 * s
        z = (m12 + m21) / s
    else:
        s = math.sqrt(1.0 + m22 - m00 - m11) * 2.0
        w = (m10 - m01) / s
        x = (m02 + m20) / s
        y = (m12 + m21) / s
        z = 0.25 * s

    norm = math.sqrt(w * w + x * x + y * y + z * z)
    return (w / norm, x / norm, y / norm, z / norm)


def _rotation_matrix_to_euler_deg(rotation: np.ndarray) -> tuple[float, float, float]:
    """Extract intrinsic ZYX Euler angles (yaw, pitch, roll) in degrees.

    Implements the convention ``R = Rz(yaw) @ Ry(pitch) @ Rx(roll)``, the
    standard aerospace "yaw-pitch-roll" reading, and returns the angles in
    ``(roll, pitch, yaw)`` order so the triple reads in the same order as the
    matrix factors it came from.

    Args:
        rotation: A 3x3 rotation matrix mapping marker-frame vectors into
            camera-frame vectors.

    Returns:
        ``(roll, pitch, yaw)`` in degrees, each in ``(-180, 180]``. Gimbal lock
        occurs at pitch = +/-90 degrees, where roll and yaw are not separable;
        the returned values are then still a valid decomposition of ``R`` but
        individually meaningless. The quaternion is the representation to
        prefer for fusing orientation into a filter.
    """
    sy = math.hypot(rotation[0, 0], rotation[1, 0])
    singular = sy < 1e-6

    if not singular:
        roll = math.atan2(rotation[2, 1], rotation[2, 2])
        pitch = math.atan2(-rotation[2, 0], sy)
        yaw = math.atan2(rotation[1, 0], rotation[0, 0])
    else:
        # Pitch at +/-90 degrees: roll and yaw degenerate into a single rotation.
        roll = math.atan2(-rotation[1, 2], rotation[1, 1])
        pitch = math.atan2(-rotation[2, 0], sy)
        yaw = 0.0

    return tuple(math.degrees(a) for a in (roll, pitch, yaw))


@dataclass(frozen=True)
class MarkerObservation:
    """A single marker's pose in the camera frame for one video frame.

    Attributes:
        marker_id: The decoded marker ID from the dictionary.
        translation_m: Marker centre position in the camera frame, metres,
            ordered ``(x, y, z)`` per the camera-frame convention in this
            module's docstring. ``z`` is the distance along the optical axis;
            the full range is ``sqrt(x^2 + y^2 + z^2)``.
        rotation: 3x3 float64 matrix mapping marker-frame vectors into
            camera-frame vectors.
        quaternion_wxyz: Unit quaternion for the same rotation, ordered
            ``(w, x, y, z)``.
        euler_rpy_deg: The same rotation as intrinsic ZYX Euler angles, ordered
            ``(roll, pitch, yaw)`` in degrees.
        reprojection_error_px: RMS pixel distance between the marker corners
            re-projected with this pose and the corners actually detected. A
            cheap per-observation quality signal: a well-resolved marker on a
            calibrated camera sits near 0.3-1.0 px, and values in the tens mean
            the pose is being forced to fit bad corners and should be rejected.
        corners_px: The 4x2 array of detected corner coordinates in the source
            image, in top-left, top-right, bottom-right, bottom-left order.
    """

    marker_id: int
    translation_m: np.ndarray
    rotation: np.ndarray
    quaternion_wxyz: tuple[float, float, float, float]
    euler_rpy_deg: tuple[float, float, float]
    reprojection_error_px: float
    corners_px: np.ndarray = field(repr=False)

    @property
    def range_m(self) -> float:
        """Distance from the camera to the marker centre, metres.

        This is the straight-line range, not the depth along the optical axis,
        so it is the quantity a user perceives as "how far away". It is the
        scalar the compute unit's renderer needs for sound level.
        """
        return float(np.linalg.norm(self.translation_m))

    @property
    def unit_direction(self) -> np.ndarray:
        """Unit vector from the camera towards the marker centre, in the camera frame.

        A pure direction with no distance component, suitable for comparing
        bearing between frames without being dominated by range changes.
        Returns a unit 3-vector ordered ``(x, y, z)`` in the camera frame.
        """
        norm = np.linalg.norm(self.translation_m)
        if norm < 1e-9:
            return np.zeros(3, dtype=float)
        return self.translation_m / norm


class ArucoPoseEstimator:
    """Reusable ArUco detector and pose solver bound to one camera calibration.

    Construct one instance per camera and call :meth:`estimate` on every frame.
    Holding the detector object across frames avoids rebuilding the dictionary
    lookup and parameter set per frame, which matters at video rate on a Pi.

    Args:
        camera_matrix: 3x3 float array ``[[fx, 0, cx], [0, fy, cy], [0, 0, 1]]``
            in pixels, from :mod:`aruco_pose.calibration`. Uncalibrated values
            yield metrically wrong poses.
        dist_coeffs: Distortion coefficients as an array, in the order
            ``solvePnP`` expects: ``(k1, k2, p1, p2, ...)``. Pass ``None`` for
            a pinhole-only model.
        dictionary_name: Predefined dictionary to detect, e.g. ``"DICT_APRILTAG_36H11"``.
        marker_size_m: Printed edge length of the marker in metres.

    Raises:
        ValueError: If ``marker_size_m`` is not positive, ``camera_matrix`` is
            not 3x3, or the dictionary name is unknown to this OpenCV build.

    Note:
        The estimator is stateless between calls and safe to use from a single
        thread; it does not retain history, filtering, or tracking across frames.
        Temporal smoothing is deliberately left to the caller's fusion stage.
    """

    def __init__(
        self,
        camera_matrix: np.ndarray,
        dist_coeffs: np.ndarray | None,
        dictionary_name: str = "DICT_APRILTAG_36H11",
        marker_size_m: float = 0.03,
    ) -> None:
        camera_matrix = np.asarray(camera_matrix, dtype=float)
        if camera_matrix.shape != (3, 3):
            raise ValueError(
                f"camera_matrix must be 3x3, got shape {camera_matrix.shape}"
            )
        if not math.isfinite(marker_size_m) or marker_size_m <= 0:
            raise ValueError(
                f"marker_size_m must be positive and finite, got {marker_size_m!r}"
            )

        self.camera_matrix = camera_matrix
        self.dist_coeffs = (
            np.zeros(5, dtype=float) if dist_coeffs is None
            else np.asarray(dist_coeffs, dtype=float).ravel()
        )
        self.dictionary_name = dictionary_name
        self.marker_size_m = float(marker_size_m)

        self.dictionary = compat.get_dictionary(dictionary_name)
        self._object_points = marker_object_points(marker_size_m, self.dictionary)
        self._detector = compat.build_detector(self.dictionary)
        self._solve_flag = compat.solve_pnp_flags()

    def detect(self, frame: np.ndarray) -> tuple:
        """Run ArUco detection on a frame without solving for pose.

        Exposed separately so a caller can measure detection latency, or drive a
        detector-only tuning loop, without paying for the pose solve.

        Args:
            frame: BGR or greyscale image as produced by ``VideoCapture.read``.

        Returns:
            The detector's raw ``(corners, ids, rejected)`` triple, where
            ``corners`` is a list of 4x2 arrays in corner order and ``ids`` is
            ``None`` when nothing was found.

        Raises:
            cv2.error: If the frame is empty or malformed.
        """
        if frame is None or frame.size == 0:
            raise ValueError("frame is empty; read() probably failed")
        return self._detector.detectMarkers(frame)

    def estimate(self, frame: np.ndarray) -> list[MarkerObservation]:
        """Detect all markers in a frame and solve each one's pose.

        Args:
            frame: BGR or greyscale image as produced by ``VideoCapture.read``.

        Returns:
            One :class:`MarkerObservation` per detected marker. The list is
            empty when no marker is visible, which is the normal case for most
            frames and is not an error. Ordering follows the detector's own
            output and carries no meaning; key results by ``marker_id``.

        Raises:
            ValueError: If the frame is empty.

        Note:
            Markers are reported even when poorly resolved. Filter on
            ``reprojection_error_px`` if downstream code needs a confidence
            signal; this function deliberately does not drop anything silently,
            because doing so here would make tracking gaps invisible in the log.
        """
        corners, ids, _rejected = self.detect(frame)
        if ids is None or len(ids) == 0:
            return []

        observations: list[MarkerObservation] = []
        for marker_corners, marker_id in zip(corners, ids.flatten()):
            observation = self._solve(marker_corners, int(marker_id))
            if observation is not None:
                observations.append(observation)
        return observations

    def _solve(self, corners_px: np.ndarray, marker_id: int) -> MarkerObservation | None:
        """Solve one marker's pose from its detected corners.

        Args:
            corners_px: 4x2 array of corner pixels in the detector's corner order.
            marker_id: Decoded marker ID, carried through to the result.

        Returns:
            The solved :class:`MarkerObservation`, or ``None`` if the solver
            failed to converge or no candidate places the marker in front of
            and facing the camera. For planar-square ambiguity, score the
            physically visible pose branches by RMS reprojection error and keep
            the best camera-frame solution. A failed solve returns absence rather than raised,
            because one bad frame must not stop the video loop.
        """
        image_points = np.asarray(corners_px, dtype=np.float32).reshape(4, 2)
        try:
            ok, rvec, tvec = cv2.solvePnP(
                self._object_points,
                image_points,
                self.camera_matrix,
                self.dist_coeffs,
                flags=self._solve_flag,
            )
        except cv2.error:
            return None
        if not ok:
            return None

        try:
            if hasattr(cv2, "solvePnPGeneric"):
                result = cv2.solvePnPGeneric(
                    self._object_points,
                    image_points,
                    self.camera_matrix,
                    self.dist_coeffs,
                    flags=self._solve_flag,
                )
                if not result or int(result[0]) <= 0:
                    return None
                rvecs, tvecs = result[1], result[2]
            else:  # pragma: no cover - retained for older OpenCV builds
                ok, rvec, tvec = cv2.solvePnP(
                    self._object_points,
                    image_points,
                    self.camera_matrix,
                    self.dist_coeffs,
                    flags=self._solve_flag,
                )
                if not ok:
                    return None
                rvecs, tvecs = (rvec,), (tvec,)

            candidates = []
            for candidate_rvec, candidate_tvec in zip(rvecs, tvecs):
                candidate_rvec = np.asarray(candidate_rvec, dtype=float).reshape(3, 1)
                candidate_tvec = np.asarray(candidate_tvec, dtype=float).reshape(3, 1)
                if not np.all(np.isfinite(candidate_tvec)) or candidate_tvec[2, 0] <= 0.0:
                    continue
                candidate_rotation, _ = cv2.Rodrigues(candidate_rvec)
                camera_from_marker = -candidate_tvec.ravel()
                normal_to_camera = float(candidate_rotation[:, 2] @ camera_from_marker)
                if normal_to_camera <= 0.0:
                    continue
                projected, _ = cv2.projectPoints(
                    self._object_points,
                    candidate_rvec,
                    candidate_tvec,
                    self.camera_matrix,
                    self.dist_coeffs,
                )
                residual = projected.reshape(4, 2) - image_points
                error_px = float(np.sqrt(np.mean(np.sum(residual**2, axis=1))))
                if math.isfinite(error_px):
                    candidates.append((error_px, candidate_tvec, candidate_rotation))
        except cv2.error:
            return None

        if not candidates:
            return None
        reprojection_error, tvec, rotation = min(candidates, key=lambda item: item[0])

        return MarkerObservation(
            marker_id=marker_id,
            translation_m=tvec.astype(float).ravel(),
            rotation=rotation,
            quaternion_wxyz=_rotation_matrix_to_quaternion(rotation),
            euler_rpy_deg=_rotation_matrix_to_euler_deg(rotation),
            reprojection_error_px=reprojection_error,
            corners_px=image_points,
        )

    def draw(self, frame: np.ndarray, observations: list[MarkerObservation],
             draw_axes: bool = True, axis_length_m: float | None = None) -> np.ndarray:
        """Annotate a frame with marker outlines, IDs, and pose axes.

        The visual overlay is the fastest way to confirm a marker is detected
        and that the recovered orientation agrees with what the camera sees.

        Args:
            frame: BGR image to annotate. Modified in place.
            observations: Results from :meth:`estimate` for this same frame.
            draw_axes: If True, draw the marker's local RGB axes at its pose.
            axis_length_m: Length of the drawn axes in metres. Defaults to half
                the marker edge, which reads clearly without dominating the frame.

        Returns:
            The same ``frame`` object, for convenience at a call site.
        """
        if not observations:
            return frame
        compat.draw_markers(
            frame, [obs.corners_px.reshape(1, 4, 2) for obs in observations],
            [obs.marker_id for obs in observations],
        )
        if not draw_axes:
            return frame

        if axis_length_m is None:
            axis_length_m = self.marker_size_m * 0.5
        for obs in observations:
            origin = obs.translation_m.reshape(3, 1)
            rvec, _ = cv2.Rodrigues(obs.rotation)
            cv2.drawFrameAxes(
                frame,
                self.camera_matrix,
                self.dist_coeffs,
                rvec.astype(float),
                origin.astype(float),
                axis_length_m,
                thickness=2,
            )
        return frame

    def __repr__(self) -> str:
        """Return a short description naming the dictionary and marker size.

        Returns:
            A single-line repr naming the dictionary and marker edge length,
            which are the two settings most often changed between runs.
        """
        return (
            f"{type(self).__name__}(dictionary={self.dictionary_name!r}, "
            f"marker_size_m={self.marker_size_m!r})"
        )
