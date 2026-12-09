"""Track and smooth the pointer cube pose from its visible AprilTag face markers.

The head camera defines the positional origin. Fused face tags give the raygun
cube centre and orientation relative to that camera. While the observation is
fresh, the camera pose directly supplies raygun position and aim direction;
pointer and head IMUs provide relative-orientation fallback only after tags leave
view.

The tracker owns camera capture and its annotated MJPEG preview because V4L2
does not allow two processes to read the same device. A missing camera is
temporary: the thread retries and the audio pipeline continues with inertial
orientation and the configured position baseline.
"""

from __future__ import annotations

import math
import subprocess
import sys
import threading
import time
from dataclasses import dataclass

import cv2
import numpy as np

from aruco_pose.calibration import CameraCalibration, from_field_of_view
from aruco_pose.compat import draw_markers
from aruco_pose.pose import ArucoPoseEstimator, MarkerObservation
from aruco_pose.preview import FrameBroadcaster, MJPEGPreview

__all__ = ["MarkerFix", "CameraTracker", "DEFAULT_MARKER_ID", "DEFAULT_MARKER_IDS", "DEFAULT_MARKER_SIZE_M", "DEFAULT_CUBE_SIZE_M"]

#: The face names and DICT_APRILTAG_36H11 IDs printed on the pointer cube.
DEFAULT_MARKER_FACE_IDS = (("front", 11), ("top", 10), ("left", 8), ("right", 7))
#: The face IDs accepted as observations of one pointer cube.
DEFAULT_MARKER_IDS = tuple(marker_id for _, marker_id in DEFAULT_MARKER_FACE_IDS)
#: The top/front face tag ID retained for single-marker compatibility.
DEFAULT_MARKER_ID = 10
#: Printed black-square edge length, metres.
DEFAULT_MARKER_SIZE_M = 0.03
#: Pointer cube edge length, metres.
DEFAULT_CUBE_SIZE_M = 0.05
#: Exponential smoothing time constant for detected cube poses, seconds.
POSE_SMOOTHING_S = 0.045
#: Marker-frame axes expressed in the cube frame, assuming each tag is upright
#: on its named face and the cube +X axis points along the raygun barrel.
DEFAULT_MARKER_TO_CUBE_ROTATION = {
    11: np.array([[0.0, 0.0, 1.0], [1.0, 0.0, 0.0], [0.0, 1.0, 0.0]]),
    10: np.array([[0.0, 1.0, 0.0], [-1.0, 0.0, 0.0], [0.0, 0.0, 1.0]]),
    8: np.array([[-1.0, 0.0, 0.0], [0.0, 0.0, 1.0], [0.0, 1.0, 0.0]]),
    7: np.array([[1.0, 0.0, 0.0], [0.0, 0.0, -1.0], [0.0, 1.0, 0.0]]),
}

#: Default assumed horizontal field of view when no calibration file exists.
DEFAULT_ASSUMED_HFOV_DEG = 60.0

#: Maximum camera-fix age shown as a live tag observation, seconds.
CAMERA_FRESH_S = 0.25


@dataclass(frozen=True)
class MarkerFix:
    """One fused pointer-cube pose in the camera's optical frame.

    Attributes:
        marker_id: Best-reprojection visible face ID, retained for compatibility.
        translation_m: Fused cube centre in the camera frame, metres, ``(x, y, z)``
            with ``+Z`` along the optical axis.
        rotation: Fused 3x3 rotation mapping raygun cube-frame vectors into the
            camera frame, estimated from the accepted face tags and the documented
            upright face layout.
        reprojection_error_px: RMS reprojection error for the representative tag; lower is better.
        timestamp: ``time.monotonic()`` seconds when the frame was read.
        marker_ids: Sorted IDs contributing to the fused centre.
    """

    marker_id: int
    translation_m: np.ndarray
    rotation: np.ndarray
    reprojection_error_px: float
    timestamp: float
    marker_ids: tuple[int, ...] = ()

    @property
    def age_s(self) -> float:
        """Seconds since the frame was captured.

        Returns:
            ``time.monotonic() - timestamp``, never negative.
        """
        return max(0.0, time.monotonic() - self.timestamp)


def _smooth_marker_fix(previous: MarkerFix | None, current: MarkerFix) -> MarkerFix:
    """Filter consecutive camera poses while preserving a valid rotation matrix.

    Args:
        previous: Previously filtered fix, or None before acquisition.
        current: New raw camera fix in camera coordinates, metres and rotation.

    Returns:
        A low-pass filtered fix. Gaps over 200 ms start a fresh pose without
        smoothing so occlusion reacquisition does not drag from an old pose.
    """
    if previous is None:
        return current
    dt = current.timestamp - previous.timestamp
    if dt <= 0.0 or dt > 0.2:
        return current
    alpha = 1.0 - math.exp(-dt / POSE_SMOOTHING_S)
    translation = (1.0 - alpha) * previous.translation_m + alpha * current.translation_m
    mean_rotation = (1.0 - alpha) * previous.rotation + alpha * current.rotation
    left, _, right = np.linalg.svd(mean_rotation)
    sign = np.linalg.det(left @ right)
    rotation = left @ np.diag([1.0, 1.0, sign]) @ right
    return MarkerFix(
        marker_id=current.marker_id,
        translation_m=translation,
        rotation=rotation,
        reprojection_error_px=current.reprojection_error_px,
        timestamp=current.timestamp,
        marker_ids=current.marker_ids,
    )


class CameraTracker:
    """Run ArUco detection on a camera in a background thread.

    Args:
        device: Camera index as text (``"0"``) or a device path.
        width: Requested capture width in pixels.
        height: Requested capture height in pixels.
        marker_size_m: Printed black-square edge length, metres.
        marker_ids: IDs mounted on the cube faces, fused into its centre.
        cube_size_m: Outer edge length of the pointer cube, metres.
        marker_id: Optional legacy single marker override.
        dictionary_name: ArUco dictionary name.
        calibration_path: Calibration JSON to load, or ``None`` to synthesise one
            from the assumed field of view.
        assumed_hfov_deg: Horizontal field of view used when no calibration
            file exists.
        preview_port: TCP port for the MJPEG preview, or 0 to disable it.
        fps: Requested capture rate.
        retry_s: Seconds between attempts to reopen a missing camera.

    Raises:
        ValueError: If the marker size, dimensions, or preview port are invalid.
    """

    def __init__(
        self,
        device: str = "0",
        width: int = 640,
        height: int = 480,
        marker_size_m: float = DEFAULT_MARKER_SIZE_M,
        marker_id: int | None = None,
        marker_ids: tuple[int, ...] = DEFAULT_MARKER_IDS,
        cube_size_m: float = DEFAULT_CUBE_SIZE_M,
        dictionary_name: str = "DICT_APRILTAG_36H11",
        calibration_path: str | None = "calibration.json",
        assumed_hfov_deg: float = DEFAULT_ASSUMED_HFOV_DEG,
        preview_port: int = 0,
        fps: int = 30,
        retry_s: float = 2.0,
    ) -> None:
        if marker_size_m <= 0:
            raise ValueError(f"marker_size_m must be positive, got {marker_size_m!r}")
        if cube_size_m <= 0:
            raise ValueError(f"cube_size_m must be positive, got {cube_size_m!r}")
        if width <= 0 or height <= 0:
            raise ValueError(f"frame size must be positive, got {width}x{height}")
        if preview_port < 0:
            raise ValueError(f"preview_port must be non-negative, got {preview_port}")
        self.device = str(device)
        self.width = int(width)
        self.height = int(height)
        self.marker_size_m = float(marker_size_m)
        self.marker_ids = (int(marker_id),) if marker_id is not None else tuple(int(item) for item in marker_ids)
        if not self.marker_ids or len(set(self.marker_ids)) != len(self.marker_ids):
            raise ValueError("marker_ids must be a non-empty sequence of unique IDs")
        self.cube_size_m = float(cube_size_m)
        self.marker_id = self.marker_ids[0]
        self.dictionary_name = dictionary_name
        self.calibration_path = calibration_path
        self.assumed_hfov_deg = float(assumed_hfov_deg)
        self.preview_port = int(preview_port)
        self.fps = int(fps)
        self.retry_s = float(retry_s)

        self._capture: cv2.VideoCapture | None = None
        self._estimator: ArucoPoseEstimator | None = None
        self._calibration: CameraCalibration | None = None
        self._broadcaster: FrameBroadcaster | None = None
        self._preview: MJPEGPreview | None = None
        self._fix: MarkerFix | None = None
        self._lock = threading.Lock()
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None
        self.frames = 0
        self.detections = 0
        self.read_failures = 0
        self.reopen_count = 0
        self.frame_size_px = (self.width, self.height)
        self.last_read_ms = 0.0
        self.last_detection_ms = 0.0
        self.last_error: str | None = None

    @property
    def calibration_source(self) -> str:
        """Report whether calibration is measured or assumed.

        Returns:
            Camera-calibration source label for the live pose estimator.
        """
        return self._calibration.source if self._calibration is not None else "initializing"

    @property
    def preview(self) -> MJPEGPreview | None:
        """The MJPEG server, when one was started.

        Returns:
            The server instance, or ``None`` when the preview is disabled.
        """
        return self._preview

    def describe(self) -> str:
        """Describe the camera and marker configuration for the startup log.

        Returns:
            A single line naming the device, resolution, marker and calibration.
        """
        calibration = "none"
        if self._calibration is not None:
            calibration = self._calibration.source
        return (
            f"camera {self.device} at {self.width}x{self.height}, "
            f"cube tags {self.marker_ids} ({self.marker_size_m:.3f} m), "
            f"cube {self.cube_size_m:.3f} m, "
            f"{self.dictionary_name}), calibration={calibration}"
        )

    def _build_estimator(self, frame_width: int, frame_height: int) -> None:
        """Resolve the calibration and construct the pose estimator.

        Args:
            frame_width: Width the camera actually delivered, pixels.
            frame_height: Height the camera actually delivered, pixels.

        Raises:
            RuntimeError: If no calibration can be loaded or synthesised.
        """
        calibration: CameraCalibration | None = None
        if self.calibration_path:
            try:
                calibration = CameraCalibration.load(self.calibration_path)
                if not calibration.matches_frame(frame_width, frame_height):
                    print(
                        f"camera: calibration was taken at "
                        f"{calibration.image_width}x{calibration.image_height} but "
                        f"the device delivers {frame_width}x{frame_height}; depth "
                        f"scale will be off",
                        file=sys.stderr,
                    )
            except (OSError, ValueError):
                calibration = None
        if calibration is None:
            calibration = from_field_of_view(
                frame_width, frame_height, self.assumed_hfov_deg
            )
            print(
                f"camera: no calibration at {self.calibration_path!r}; assuming "
                f"{self.assumed_hfov_deg:g} deg horizontal field of view",
                file=sys.stderr,
            )
        self._calibration = calibration
        self._estimator = ArucoPoseEstimator(
            camera_matrix=calibration.camera_matrix,
            dist_coeffs=calibration.dist_coeffs,
            dictionary_name=self.dictionary_name,
            marker_size_m=self.marker_size_m,
        )

    def start(self) -> None:
        """Start the capture thread and, if requested, the preview server.

        A preview port that is already in use disables the preview but not the
        camera: the audio aid does not depend on a browser being able to watch.

        Returns:
            None. Safe to call twice.
        """
        if self._thread is not None:
            return
        if self.preview_port > 0:
            self._broadcaster = FrameBroadcaster()
            try:
                self._preview = MJPEGPreview(self._broadcaster, port=self.preview_port)
                self._preview.start()
            except OSError as exc:
                print(
                    f"camera: preview port {self.preview_port} unavailable "
                    f"({exc}); continuing without a preview",
                    file=sys.stderr,
                )
                self._broadcaster = None
                self._preview = None
        self._stop.clear()
        self._thread = threading.Thread(target=self._run, name="camera", daemon=True)
        self._thread.start()

    def stop(self) -> None:
        """Stop the capture thread and release the camera.

        Returns:
            None. Safe to call when the thread never started.
        """
        self._stop.set()
        if self._thread is not None:
            self._thread.join(timeout=3.0)
            self._thread = None
        self._release_capture()
        if self._preview is not None:
            self._preview.stop()
            self._preview = None

    def latest(self) -> tuple[MarkerFix | None, float | None]:
        """Return the newest fix and its age.

        Returns:
            ``(fix, age_s)``, or ``(None, None)`` before the first detection.
        """
        with self._lock:
            fix = self._fix
        if fix is None:
            return None, None
        return fix, fix.age_s

    def _open_capture(self) -> cv2.VideoCapture:
        """Open the camera with low-latency settings.

        Returns:
            An opened capture.

        Raises:
            RuntimeError: If the device cannot be opened.
        """
        source = int(self.device) if self.device.isdigit() else self.device
        capture = cv2.VideoCapture(source, cv2.CAP_V4L2)
        if not capture.isOpened():
            raise RuntimeError(
                f"could not open camera {self.device!r}; check the device index, "
                f"that another process is not using it, and membership of 'video'"
            )
        capture.set(cv2.CAP_PROP_FOURCC, cv2.VideoWriter_fourcc(*"MJPG"))
        capture.set(cv2.CAP_PROP_FRAME_WIDTH, self.width)
        capture.set(cv2.CAP_PROP_FRAME_HEIGHT, self.height)
        capture.set(cv2.CAP_PROP_FPS, self.fps)
        capture.set(cv2.CAP_PROP_BUFFERSIZE, 1)
        control_device = self.device if not self.device.isdigit() else f"/dev/video{self.device}"
        try:
            controls = subprocess.run(
                ["v4l2-ctl", "--device", control_device,
                 "--set-ctrl=exposure_dynamic_framerate=0"],
                check=False, capture_output=True, text=True, timeout=2.0,
            )
        except (FileNotFoundError, subprocess.TimeoutExpired) as exc:
            print(f"camera: could not disable dynamic exposure frame dropping ({exc})",
                  file=sys.stderr)
        else:
            if controls.returncode != 0:
                detail = controls.stderr.strip() or f"exit {controls.returncode}"
                print(f"camera: could not disable dynamic exposure frame dropping ({detail})",
                      file=sys.stderr)
        return capture

    def _release_capture(self) -> None:
        """Release the capture device if one is open.

        Returns:
            None.
        """
        if self._capture is not None:
            self._capture.release()
            self._capture = None

    def _run(self) -> None:
        """Capture, detect and publish until :meth:`stop` is called.

        Returns:
            None. A missing or failed camera is retried at ``retry_s``; the
            pipeline keeps running with the last fix, then with none.
        """
        announced_missing = False
        while not self._stop.is_set():
            if self._capture is None:
                try:
                    self._capture = self._open_capture()
                except RuntimeError as exc:
                    if not announced_missing:
                        print(f"camera: {exc}; retrying", file=sys.stderr)
                        announced_missing = True
                    self.last_error = str(exc)
                    self._stop.wait(self.retry_s)
                    continue
                announced_missing = False
                ok, probe = self._capture.read()
                if not ok or probe is None:
                    self.last_error = "camera opened but delivered no frame"
                    self._release_capture()
                    self._stop.wait(self.retry_s)
                    continue
                height, width = probe.shape[:2]
                self.frame_size_px = (width, height)
                if self._estimator is None:
                    try:
                        self._build_estimator(width, height)
                    except (ValueError, cv2.error) as exc:
                        print(f"camera: cannot build pose estimator: {exc}",
                              file=sys.stderr)
                        self._release_capture()
                        return
                print(
                    f"camera: opened {self.describe()}, delivering {width}x{height}",
                    file=sys.stderr,
                )

            read_started = time.perf_counter()
            ok, frame = self._capture.read()
            self.last_read_ms = (time.perf_counter() - read_started) * 1000.0
            if not ok or frame is None:
                self.read_failures += 1
                self.last_error = "frame read failed"
                self._release_capture()
                self.reopen_count += 1
                self._stop.wait(self.retry_s)
                continue

            self.frames += 1
            if self._estimator is None:
                try:
                    self._build_estimator(frame.shape[1], frame.shape[0])
                except (ValueError, cv2.error) as exc:
                    print(f"camera: cannot build pose estimator: {exc}",
                          file=sys.stderr)
                    self._release_capture()
                    return

            detection_started = time.perf_counter()
            try:
                observations = self._estimator.estimate(frame)
            except (cv2.error, ValueError) as exc:
                self.last_detection_ms = (time.perf_counter() - detection_started) * 1000.0
                self.read_failures += 1
                self.last_error = f"pose estimate failed: {exc}"
                continue
            self.last_detection_ms = (time.perf_counter() - detection_started) * 1000.0
            candidates = [obs for obs in observations if obs.marker_id in self.marker_ids]
            target: MarkerFix | None = None
            if candidates:
                # A centered face tag is one half-cube outward from the cube centre.
                centers = np.asarray([
                    np.asarray(obs.translation_m, dtype=float)
                    - np.asarray(obs.rotation, dtype=float)[:, 2] * (self.cube_size_m / 2.0)
                    for obs in candidates
                ])
                median = np.median(centers, axis=0)
                keep = np.linalg.norm(centers - median, axis=1) <= max(0.015, self.cube_size_m * 0.75)
                accepted = [obs for obs, valid in zip(candidates, keep) if valid]
                accepted_centers = centers[keep]
                weights = np.asarray([1.0 / max(obs.reprojection_error_px, 0.25) for obs in accepted])
                center = np.average(accepted_centers, axis=0, weights=weights)
                representative = min(accepted, key=lambda obs: obs.reprojection_error_px)
                cube_rotations = [
                    np.asarray(obs.rotation, dtype=float)
                    @ DEFAULT_MARKER_TO_CUBE_ROTATION[obs.marker_id].T
                    for obs in accepted
                ]
                rotation_mean = sum(
                    weight * rotation
                    for weight, rotation in zip(weights, cube_rotations)
                )
                left, _, right = np.linalg.svd(rotation_mean)
                orientation_sign = np.linalg.det(left @ right)
                cube_rotation_camera = (
                    left @ np.diag([1.0, 1.0, orientation_sign]) @ right
                )
                target = MarkerFix(
                    marker_id=representative.marker_id,
                    translation_m=center,
                    rotation=cube_rotation_camera,
                    reprojection_error_px=float(representative.reprojection_error_px),
                    timestamp=time.monotonic(),
                    marker_ids=tuple(sorted(obs.marker_id for obs in accepted)),
                )
                self.detections += 1
                with self._lock:
                    target = _smooth_marker_fix(self._fix, target)
                    self._fix = target

            if self._broadcaster is not None:
                self._draw(frame, observations, target)
                self._broadcaster.publish(frame)

        self._release_capture()

    def _draw(self, frame: np.ndarray, observations: list[MarkerObservation],
              target: MarkerFix | None) -> None:
        """Annotate detections and show a held pose across brief dropouts.

        Args:
            frame: Writable BGR image in camera pixel coordinates, modified in place.
            observations: Markers found in this frame, with corners in pixels.
            target: Current accepted cube pose in the camera optical frame, with
                translation in metres, or ``None`` when this frame has no accepted tag.

        Returns:
            None.

        Raises:
            cv2.error: If OpenCV cannot annotate the supplied image.
        """
        if observations:
            corners = [observation.corners_px for observation in observations]
            ids = np.array([observation.marker_id for observation in observations])
            try:
                draw_markers(frame, corners, ids)
            except (cv2.error, ValueError):
                # A preview annotation is never worth losing the stream over.
                pass
        if target is not None:
            ids_text = ",".join(str(item) for item in target.marker_ids)
            distance = float(np.linalg.norm(target.translation_m))
            text = f"cube ids={ids_text} center={distance:.2f}m"
            cv2.putText(frame, text, (10, 24), cv2.FONT_HERSHEY_SIMPLEX,
                        0.6, (0, 255, 0), 2, cv2.LINE_AA)
        else:
            with self._lock:
                held = self._fix
            held_age_s = held.age_s if held is not None else None
            if held is not None and held_age_s is not None and held_age_s <= CAMERA_FRESH_S:
                ids_text = ",".join(str(item) for item in held.marker_ids)
                text = f"pose held ids={ids_text} age={held_age_s * 1000.0:.0f}ms"
                color = (0, 191, 255)
            else:
                text = f"no cube tags {self.marker_ids}"
                color = (0, 0, 255)
            cv2.putText(frame, text, (10, 24), cv2.FONT_HERSHEY_SIMPLEX,
                        0.6, color, 2, cv2.LINE_AA)
