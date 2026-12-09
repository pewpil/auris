"""Camera intrinsic calibration, with an explicitly uncalibrated fallback.

Monocular marker pose is ill-posed without knowing the camera's intrinsics.
Given only a pinhole focal length and principal point, ``solvePnP`` will happily
return a pose for any image, but the metric scale and the angles are wrong in a
way that looks entirely plausible. For the compute unit that matters: the range
to the pointer drives the loudness of the rendered sound, and the bearing drives
where it is placed, so an uncalibrated camera produces a navigation aid that is
consistently miscalibrated rather than obviously broken.

The preferred path is :func:`calibrate_from_checkerboard`, which recovers real
intrinsics from photographs of a printed chessboard. When that is not possible,
:func:`from_field_of_view` builds intrinsics from an assumed field of view; it
is honest about being a guess and records that fact on the returned object so
the limitation travels with the data instead of being forgotten.

Nothing in this module requires a physical target to be present at runtime —
calibration is a setup-time activity and its result is cached to JSON.
"""

from __future__ import annotations

import json
import math
from dataclasses import dataclass
from pathlib import Path

import cv2
import numpy as np

__all__ = [
    "CameraCalibration",
    "calibrate_from_checkerboard",
    "from_field_of_view",
]


@dataclass(frozen=True)
class CameraCalibration:
    """A camera's intrinsic parameters and the provenance of those parameters.

    Attributes:
        camera_matrix: 3x3 float64 intrinsic matrix ``[[fx, 0, cx], [0, fy, cy],
            [0, 0, 1]]``, focal lengths and principal point in pixels.
        dist_coeffs: 1-D float64 distortion coefficients in ``solvePnP`` order
            ``(k1, k2, p1, p2, k3)``. Extra coefficients from higher-order models
            are appended if present.
        image_width: Image width in pixels this calibration was produced for.
        image_height: Image height in pixels.
        reprojection_rms_px: RMS reprojection error achieved during calibration,
            or ``None`` for a synthesised calibration with no measurement behind
            it. Values under 1.0 px are typical of a good calibration.
        source: How these numbers were obtained, either ``"checkerboard"`` for a
            real calibration or ``"assumed-fov"`` for a synthesised guess. Read
            this before trusting any measurement taken with the calibration.
    """

    camera_matrix: np.ndarray
    dist_coeffs: np.ndarray
    image_width: int
    image_height: int
    reprojection_rms_px: float | None = None
    source: str = "assumed-fov"

    @property
    def is_calibrated(self) -> bool:
        """Whether this calibration came from real measurements.

        Returns:
            True only if a calibration routine produced these intrinsics from
            observed chessboard corners. False for any synthesised or
            guessed parameters, in which case metric output is unreliable.
        """
        return self.source == "checkerboard"

    def save(self, path: str | Path) -> Path:
        """Write the calibration to a JSON file for reuse across sessions.

        Recalibrating on every program launch is wasteful and introduces
        run-to-run variation that makes results hard to compare, so the
        calibration is a setup-time artefact that gets cached.

        Args:
            path: Destination file path. Parent directories are created if
                they do not exist.

        Returns:
            The :class:`~pathlib.Path` written, so callers can log it.

        Raises:
            OSError: If the destination cannot be written.
        """
        path = Path(path)
        path.parent.mkdir(parents=True, exist_ok=True)
        payload = {
            "camera_matrix": self.camera_matrix.tolist(),
            "dist_coeffs": self.dist_coeffs.tolist(),
            "image_width": int(self.image_width),
            "image_height": int(self.image_height),
            "reprojection_rms_px": self.reprojection_rms_px,
            "source": self.source,
        }
        path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
        return path

    @classmethod
    def load(cls, path: str | Path) -> "CameraCalibration":
        """Read a calibration previously written by :meth:`save`.

        Args:
            path: Path to the JSON file.

        Returns:
            The reconstructed :class:`CameraCalibration`, with arrays restored
            to float64 and the provenance string preserved.

        Raises:
            FileNotFoundError: If no calibration exists at the path.
            ValueError: If the file is not a valid calibration document.
        """
        path = Path(path)
        if not path.exists():
            raise FileNotFoundError(
                f"No calibration at {path}. Run calibrate_checkerboard.py first, "
                f"or start with --assumed-hfov to proceed uncalibrated."
            )
        try:
            payload = json.loads(path.read_text(encoding="utf-8"))
            return cls(
                camera_matrix=np.asarray(payload["camera_matrix"], dtype=np.float64),
                dist_coeffs=np.asarray(payload["dist_coeffs"], dtype=np.float64).ravel(),
                image_width=int(payload["image_width"]),
                image_height=int(payload["image_height"]),
                reprojection_rms_px=payload.get("reprojection_rms_px"),
                source=payload.get("source", "unknown"),
            )
        except (KeyError, ValueError, TypeError) as exc:
            raise ValueError(f"{path} is not a valid calibration file: {exc}") from exc

    def matches_frame(self, frame_width: int, frame_height: int) -> bool:
        """Whether this calibration was taken at a resolution matching a frame.

        Intrinsics are expressed in pixels, so they do not transfer between
        resolutions: the same focal length at 1280x720 and 640x480 implies a
        different physical field of view. Rescaling the focal lengths by the
        resolution ratio recovers a usable approximation, which is why this
        returns a boolean rather than rejecting the calibration outright.

        Args:
            frame_width: Width in pixels of the frame about to be processed.
            frame_height: Height in pixels of that frame.

        Returns:
            True if the frame resolution equals the calibrated resolution.
        """
        return (int(frame_width), int(frame_height)) == (self.image_width, self.image_height)


def calibrate_from_checkerboard(
    images,
    pattern_size: tuple[int, int],
    square_size_m: float,
) -> CameraCalibration:
    """Recover intrinsics from chessboard photographs taken with the target.

    The target must be flat, printed accurately, and measured in metres after
    printing, since print scaling is a common source of a few percent scale
    error. Views should cover the frame including corners, because the
    principal point and the lens distortion are determined by what the camera
    saw at the edges of the image.

    Args:
        images: Iterable of BGR or greyscale images showing the same chessboard
            at different positions and orientations. At least 10 well-spread
            views are needed for a stable result; 20 or more is better.
        pattern_size: ``(columns, rows)`` of internal chessboard corners, so a
            board of 9x6 squares has ``pattern_size=(8, 5)``. This is the most
            common off-by-one in this procedure.
        square_size_m: Edge length of one printed square in metres, measured with
            a ruler after printing.

    Returns:
        A :class:`CameraCalibration` with ``source="checkerboard"`` and the
        achieved RMS reprojection error.

    Raises:
        ValueError: If fewer than 8 usable views were found, which is not enough
            to constrain the parameters, or if the requested square size is not
            positive.

    Note:
        A single calibration distorts rather than raises on a low-quality set,
        so check ``reprojection_rms_px`` on the result. Above roughly 1.0 px,
        the usual causes are a mis-measured or non-flat board, an inaccurate
        ``pattern_size``, and views that all cluster near the image centre.
    """
    if square_size_m <= 0:
        raise ValueError(f"square_size_m must be positive, got {square_size_m!r}")

    columns, rows = pattern_size
    pattern_points = np.zeros((rows * columns, 2), dtype=np.float32)
    pattern_points[:, :2] = np.mgrid[0:columns, 0:rows].T.reshape(-1, 2)
    # Retain the full float grid; template-finder refinement needs subpixel accuracy.
    pattern_points *= square_size_m

    object_points = [pattern_points.copy() for _ in range(0)]
    image_points: list[np.ndarray] = []
    used_sizes: set[tuple[int, int]] = set()
    rejected = 0

    for image in images:
        if image is None or image.size == 0:
            rejected += 1
            continue
        grey = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY) if image.ndim == 3 else image
        found, corners = cv2.findChessboardCorners(grey, (columns, rows), None)
        if not found:
            rejected += 1
            continue
        corners = cv2.cornerSubPix(
            grey,
            corners,
            (11, 11),
            (-1, -1),
            (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 30, 0.001),
        )
        image_points.append(corners)
        object_points.append(pattern_points.copy())
        used_sizes.add((image.shape[1], image.shape[0]))

    if len(image_points) < 8:
        raise ValueError(
            f"Only {len(image_points)} usable chessboard views (need >= 8, "
            f"{rejected} rejected). Capture more views spread across the frame."
        )

    if len(used_sizes) > 1:
        sizes = ", ".join(f"{w}x{h}" for w, h in sorted(used_sizes))
        raise ValueError(
            f"Calibration images must all share one resolution; found {sizes}. "
            f"Re-capture at a single fixed resolution."
        )

    width, height = used_sizes.pop()
    rms, camera_matrix, dist_coeffs, _rvecs, _tvecs = cv2.calibrateCamera(
        object_points, image_points, (width, height), None, None
    )
    return CameraCalibration(
        camera_matrix=camera_matrix,
        dist_coeffs=dist_coeffs.ravel(),
        image_width=width,
        image_height=height,
        reprojection_rms_px=float(rms),
        source="checkerboard",
    )


def from_field_of_view(
    image_width: int,
    image_height: int,
    hfov_deg: float = 60.0,
) -> CameraCalibration:
    """Synthesise pinhole intrinsics from an assumed horizontal field of view.

    This is the escape hatch for a first run before a chessboard exists. It
    assumes square pixels and a perfectly centred principal point, then sets
    the focal length from the assumed field of view.

    Args:
        image_width: Image width in pixels.
        image_height: Image height in pixels.
        hfov_deg: Assumed horizontal field of view in degrees. A typical cheap
            webcam is near 60-70 degrees, but this varies widely per unit and
            is the dominant error term.

    Returns:
        A :class:`CameraCalibration` with ``source="assumed-fov"``, zero
        distortion, and ``reprojection_rms_px`` left as ``None`` because no
        measurement was made. :attr:`CameraCalibration.is_calibrated` is False,
        so the limitation is visible to any code that checks it.

    Raises:
        ValueError: If dimensions are not positive or the field of view is not
            in the open interval ``(0, 180)`` degrees.
    """
    if image_width <= 0 or image_height <= 0:
        raise ValueError(
            f"image dimensions must be positive, got {image_width}x{image_height}"
        )
    if not 0.0 < hfov_deg < 180.0:
        raise ValueError(f"hfov_deg must be in (0, 180), got {hfov_deg!r}")

    focal = (image_width / 2.0) / math.tan(math.radians(hfov_deg) / 2.0)
    camera_matrix = np.array(
        [
            [focal, 0.0, image_width / 2.0],
            [0.0, focal, image_height / 2.0],
            [0.0, 0.0, 1.0],
        ],
        dtype=np.float64,
    )
    return CameraCalibration(
        camera_matrix=camera_matrix,
        dist_coeffs=np.zeros(5, dtype=np.float64),
        image_width=int(image_width),
        image_height=int(image_height),
        reprojection_rms_px=None,
        source="assumed-fov",
    )
