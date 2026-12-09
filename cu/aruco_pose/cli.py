"""Command-line program: detect ArUco markers from a webcam and print their pose.

Run this on the compute unit. It opens the camera, detects ArUco markers in each
frame, solves for each marker's position and orientation, and prints one line
per marker to the terminal over SSH.

Two outputs are produced per marker per frame, both in the camera frame described
in :mod:`aruco_pose.pose`:

* **Position** in metres as ``x y z``, plus the straight-line range. ``z`` is
  depth along the optical axis and range is the total distance, which is the
  quantity the renderer maps to sound level.
* **Orientation** as both a quaternion ``(w, x, y, z)`` and yaw-pitch-roll Euler
  angles in degrees. The quaternion is the representation to prefer when
  fusing into a filter; Euler angles are printed because they are readable.

Accuracy depends on the camera calibration. Without one, the program prints
results from an assumed field of view and says so loudly on startup; see
:mod:`aruco_pose.calibration`.

Examples:
    Print pose using a saved calibration::

        python -m aruco_pose --calibration calib.json --marker-size 0.03

    First run with no calibration, 4x4 markers assumed 6 cm wide::

        python -m aruco_pose --assumed-hfov 65

    Generate a printable marker to hold up to the camera::

        python -m aruco_pose --generate-marker 10 --marker-pixels 400 marker10.png
"""

from __future__ import annotations

import argparse
import contextlib
import os
import sys
import time

import cv2
import numpy as np

from . import compat
from .calibration import CameraCalibration, from_field_of_view
from .pose import ArucoPoseEstimator
from .preview import FrameBroadcaster, MJPEGPreview

__all__ = ["main", "build_parser", "format_observation", "generate_marker_image"]


def build_parser() -> argparse.ArgumentParser:
    """Construct the command-line argument parser.

    Returns:
        A configured :class:`argparse.ArgumentParser` exposing the camera,
        calibration, marker, and output options.
    """
    parser = argparse.ArgumentParser(
        prog="python -m aruco_pose",
        description=(
            "Detect ArUco markers from a webcam and print position and "
            "orientation to the terminal."
        ),
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )

    camera = parser.add_argument_group("camera")
    camera.add_argument(
        "--device",
        default="0",
        help="Camera index (default: 0) or a device path such as /dev/video0.",
    )
    camera.add_argument("--width", type=int, default=640, help="Capture width in pixels.")
    camera.add_argument("--height", type=int, default=480, help="Capture height in pixels.")
    camera.add_argument(
        "--preview",
        choices=("auto", "mjpeg", "x11", "none"),
        default="auto",
        help=(
            "Where to show the video. 'auto' (default) picks mjpeg when there is "
            "no local display, which is the normal case over SSH, and x11 "
            "otherwise. 'mjpeg' serves a live stream to a browser on your own "
            "machine. 'none' prints measurements only."
        ),
    )
    camera.add_argument(
        "--preview-port",
        type=int,
        default=8080,
        help="Port for the MJPEG preview server (default: 8080).",
    )
    camera.add_argument(
        "--preview-address",
        default=None,
        metavar="IP",
        help=(
            "Address to print in the preview URL (default: detected from the "
            "route to the default gateway)."
        ),
    )
    camera.add_argument(
        "--jpeg-quality",
        type=int,
        default=80,
        help="JPEG quality 1-100 for the MJPEG preview (default: 80).",
    )
    camera.add_argument(
        "--camera-retry",
        type=float,
        default=5.0,
        metavar="SEC",
        help=(
            "When no camera can be opened, wait this many seconds between "
            "attempts instead of exiting (default: 5). A camera plugged in "
            "later is picked up without restarting."
        ),
    )
    camera.add_argument(
        "--require-camera",
        action="store_true",
        help=(
            "Exit with an error when the camera cannot be opened, instead of "
            "waiting for one. Use this in scripts that must not hang."
        ),
    )

    marker = parser.add_argument_group("marker")
    marker.add_argument(
        "--dictionary",
        default="DICT_APRILTAG_36H11",
        help="Predefined ArUco dictionary to detect (default: DICT_APRILTAG_36H11).",
    )
    marker.add_argument(
        "--marker-size",
        type=float,
        default=0.03,
        help=(
            "Printed edge length of the marker in metres (default: 0.03). "
            "Pose scale is proportional to this, so measure the printed marker."
        ),
    )

    calib = parser.add_argument_group("calibration")
    calib.add_argument(
        "--calibration",
        default="calibration.json",
        help="Path to a calibration JSON written by the calibration script.",
    )
    calib.add_argument(
        "--assumed-hfov",
        type=float,
        default=None,
        metavar="DEG",
        help=(
            "Assume this horizontal field of view when no calibration file "
            "exists, instead of failing. Results are uncalibrated and metric "
            "values should not be trusted."
        ),
    )

    output = parser.add_argument_group("output")
    output.add_argument(
        "--max-reproj",
        type=float,
        default=8.0,
        metavar="PX",
        help=(
            "Drop markers whose reprojection error exceeds this many pixels "
            "(default: 8.0). Raise it to see noisy detections."
        ),
    )
    output.add_argument(
        "--frames",
        type=int,
        default=0,
        help="Stop after this many frames (default: 0, run until interrupted).",
    )
    output.add_argument(
        "--generate-marker",
        type=int,
        default=None,
        metavar="ID",
        help="Instead of running the camera, write a printable marker image "
             "for this ID and exit.",
    )
    output.add_argument(
        "--marker-pixels",
        type=int,
        default=400,
        help="Pixel edge length of the generated marker image (default: 400).",
    )
    output.add_argument(
        "--output",
        default=None,
        metavar="PATH",
        help="Destination for --generate-marker "
             "(default: marker<ID>.png in the current directory).",
    )
    return parser


def generate_marker_image(
    marker_id: int,
    dictionary_name: str,
    pixels: int,
    path: str,
) -> str:
    """Write a printable image of a single ArUco marker.

    The generated image is used with ``--marker-size`` describing the printed
    physical width; the two must agree, since scale error in the assumed size
    propagates directly into every reported distance.

    Args:
        marker_id: Marker ID to render, within the dictionary's ID count.
        dictionary_name: Predefined dictionary to take the marker from.
        pixels: Edge length of the output image in pixels.
        path: Destination image path.

    Returns:
        The path written.

    Raises:
        ValueError: If ``marker_id`` is outside the dictionary's range or
            ``pixels`` is not positive.
        cv2.error: If the image cannot be encoded to ``path``.
    """
    if pixels <= 0:
        raise ValueError(f"pixels must be positive, got {pixels!r}")
    dictionary = compat.get_dictionary(dictionary_name)
    count = compat.dictionary_size(dictionary)
    if not 0 <= marker_id < count:
        raise ValueError(
            f"marker id {marker_id} is outside {dictionary_name}, "
            f"which holds {count} markers (0..{count - 1})"
        )
    image = compat.generate_marker_image_for_id(dictionary, marker_id, pixels)
    cv2.imwrite(path, image)
    return path


def format_observation(observation, include_corners: bool = False) -> str:
    """Render one marker observation as a single terminal line.

    Args:
        observation: A :class:`aruco_pose.pose.MarkerObservation` to render.
        include_corners: If True, append the four detected corner coordinates,
            which is useful for checking detection geometry when debugging.

    Returns:
        A one-line string with position, range, orientation, and quality.
    """
    x, y, z = observation.translation_m
    qw, qx, qy, qz = observation.quaternion_wxyz
    roll, pitch, yaw = observation.euler_rpy_deg
    line = (
        f"id={observation.marker_id:>3d} "
        f"pos_m=({x:+.4f}, {y:+.4f}, {z:+.4f}) "
        f"range={observation.range_m:.4f}m "
        f"quat_wxyz=({qw:+.4f}, {qx:+.4f}, {qy:+.4f}, {qz:+.4f}) "
        f"rpy_deg=({roll:+.2f}, {pitch:+.2f}, {yaw:+.2f}) "
        f"reproj={observation.reprojection_error_px:.2f}px"
    )
    if include_corners:
        corners = ", ".join(
            f"({u:.0f},{v:.0f})" for u, v in observation.corners_px
        )
        line += f" corners=[{corners}]"
    return line


def _resolve_preview_mode(requested: str) -> str:
    """Decide which preview backend to use.

    Args:
        requested: One of ``auto``, ``mjpeg``, ``x11``, or ``none``.

    Returns:
        The backend to use. ``auto`` resolves to ``mjpeg`` when no ``DISPLAY``
        is set, which is the usual case for a headless compute unit reached over
        SSH, and to ``x11`` otherwise.

    Raises:
        ValueError: If ``requested`` is not one of the accepted values. The
            argparse choices normally prevent this.
    """
    if requested != "auto":
        return requested
    import os

    return "x11" if os.environ.get("DISPLAY") else "mjpeg"


def _detect_local_address() -> str:
    """Find this machine's address on the network the viewer would reach it on.

    A UDP socket is "connected" to the default gateway without sending anything,
    which makes the kernel pick the outbound interface and so yields the address
    a peer on the same network would use.

    Returns:
        An IPv4 address as a string, or ``"127.0.0.1"`` if the route cannot be
        determined, which makes the printed URL wrong but harmless.
    """
    import socket

    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        sock.connect(("192.0.2.1", 9))  # TEST-NET-1; no packets are sent.
        return sock.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        sock.close()


@contextlib.contextmanager
def _suppress_native_stderr():
    """Silence writes to file descriptor 2 for the duration of the block.

    OpenCV's camera backends report failures from C++ directly to ``stderr``,
    which ``cv2.utils.logging.setLogLevel`` does not intercept: the GStreamer and
    V4L2 probes log regardless of the Python-level level setting. When the
    program is deliberately retrying a missing camera, those lines repeat every
    attempt and bury the one message that matters.

    Redirecting the descriptor works across OpenCV versions and backends because
    it catches the output wherever in the stack it is produced. Python's own
    ``print`` also writes to that descriptor, so callers must do their reporting
    outside the block.

    Yields:
        None. The previous descriptor is restored on exit, including when the
        block raises.
    """
    try:
        saved = os.dup(2)
    except OSError:
        # No usable stderr descriptor; run the block unsuppressed rather than
        # letting a cosmetic concern stop the program.
        yield
        return

    devnull = os.open(os.devnull, os.O_WRONLY)
    try:
        os.dup2(devnull, 2)
        yield
    finally:
        os.dup2(saved, 2)
        os.close(saved)
        os.close(devnull)


def _open_capture_when_available(args: argparse.Namespace) -> cv2.VideoCapture:
    """Wait until the camera can be opened, then return the capture.

    A missing camera is treated as a temporary condition rather than an error.
    The compute unit has no display and is reached over SSH, so a camera may
    simply not be plugged in yet, and refusing to start would make an absent
    webcam indistinguishable from a broken program. The wait is announced once
    and then repeated at the retry interval, so the terminal stays readable while
    the condition persists.

    Args:
        args: Parsed command-line arguments, supplying ``device``, ``width``,
            ``height``, ``camera_retry``, and ``require_camera``.

    Returns:
        An opened :class:`cv2.VideoCapture` ready to read frames.

    Raises:
        SystemExit: With status 2 when ``--require-camera`` was given and the
            device cannot be opened, since a caller that asked for the camera to
            be mandatory wants the failure rather than a wait.
    """
    attempt = 0
    while True:
        try:
            if attempt == 0:
                capture = _open_capture(args.device, args.width, args.height)
            else:
                # Later attempts are expected to fail while no camera is present;
                # suppressing the backend's own complaint keeps the retry quiet.
                with _suppress_native_stderr():
                    capture = _open_capture(args.device, args.width, args.height)
            return capture
        except RuntimeError as exc:
            attempt += 1
            if args.require_camera:
                print(f"error: {exc}", file=sys.stderr)
                raise SystemExit(2) from None
            if attempt == 1:
                print(f"no camera: {exc}", file=sys.stderr)
                print(
                    f"waiting for a camera on {args.device!r}; retrying every "
                    f"{args.camera_retry:g}s. Press Ctrl-C to stop, or pass "
                    f"--require-camera to treat this as an error.",
                    file=sys.stderr,
                )
            try:
                time.sleep(args.camera_retry)
            except KeyboardInterrupt:
                raise SystemExit(130) from None


def _open_capture(device: str, width: int, height: int) -> cv2.VideoCapture:
    """Open the camera with settings tuned for low capture latency.

    Sets a one-frame buffer where the backend honours it, because this
    application sits on a latency-critical path where a queued frame is a
    stale answer.

    Args:
        device: Camera index as a string, or a device path.
        width: Requested capture width in pixels.
        height: Requested capture height in pixels.

    Returns:
        An opened :class:`cv2.VideoCapture`.

    Raises:
        RuntimeError: If the camera cannot be opened, with the device string
            included since a wrong index is the usual cause.
    """
    capture = cv2.VideoCapture(int(device) if device.isdigit() else device)
    if not capture.isOpened():
        raise RuntimeError(
            f"Could not open camera {device!r}. Check the device index, that the "
            f"camera is not claimed by another process, and that you are in the "
            f"'video' group (id: ls -l /dev/video*)."
        )
    capture.set(cv2.CAP_PROP_FRAME_WIDTH, width)
    capture.set(cv2.CAP_PROP_FRAME_HEIGHT, height)
    capture.set(cv2.CAP_PROP_BUFFERSIZE, 1)
    return capture


def _resolve_calibration(args: argparse.Namespace, frame_width: int,
                         frame_height: int) -> CameraCalibration:
    """Load the requested calibration, or synthesise one if permitted.

    Args:
        args: Parsed command-line arguments.
        frame_width: Actual capture width, used if a calibration must be
            synthesised.
        frame_height: Actual capture height.

    Returns:
        A :class:`aruco_pose.calibration.CameraCalibration`.

    Raises:
        SystemExit: If no calibration exists and ``--assumed-hfov`` was not
            supplied, since continuing silently would produce wrong numbers.
    """
    try:
        return CameraCalibration.load(args.calibration)
    except FileNotFoundError:
        if args.assumed_hfov is None:
            print(
                f"No calibration found at {args.calibration!r}.\n"
                f"Either calibrate the camera first, or pass --assumed-hfov DEG "
                f"to proceed with uncalibrated intrinsics.",
                file=sys.stderr,
            )
            raise SystemExit(2) from None

    calibration = from_field_of_view(frame_width, frame_height, args.assumed_hfov)
    print(
        f"WARNING: no calibration at {args.calibration!r}; assuming "
        f"{args.assumed_hfov:g} deg horizontal field of view.\n"
        f"         Positions and angles are APPROXIMATE and systematically "
        f"wrong. Calibrate for real measurements.",
        file=sys.stderr,
    )
    return calibration


def main(argv: list[str] | None = None) -> int:
    """Run the ArUco detection loop until interrupted or frame limit reached.

    Args:
        argv: Argument list, or ``None`` to read ``sys.argv``.

    Returns:
        A process exit status: 0 on a clean stop, 2 on a configuration error,
        130 on interrupt.

    Raises:
        KeyboardInterrupt: Handled internally and converted to status 130.
    """
    args = build_parser().parse_args(argv)

    if args.generate_marker is not None:
        target = args.output or f"marker{args.generate_marker}.png"
        try:
            written = generate_marker_image(
                args.generate_marker, args.dictionary, args.marker_pixels, target
            )
        except (ValueError, cv2.error) as exc:
            print(f"error: {exc}", file=sys.stderr)
            return 2
        print(f"Wrote marker {args.generate_marker} to {written}")
        return 0

    capture = _open_capture_when_available(args)

    frame_width = int(capture.get(cv2.CAP_PROP_FRAME_WIDTH))
    frame_height = int(capture.get(cv2.CAP_PROP_FRAME_HEIGHT))
    calibration = _resolve_calibration(args, frame_width, frame_height)

    if not calibration.matches_frame(frame_width, frame_height):
        print(
            f"note: calibration was taken at {calibration.image_width}x"
            f"{calibration.image_height} but the camera is delivering "
            f"{frame_width}x{frame_height}; metric accuracy will be degraded.",
            file=sys.stderr,
        )

    try:
        estimator = ArucoPoseEstimator(
            camera_matrix=calibration.camera_matrix,
            dist_coeffs=calibration.dist_coeffs,
            dictionary_name=args.dictionary,
            marker_size_m=args.marker_size,
        )
    except ValueError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2

    mode = _resolve_preview_mode(args.preview)
    broadcaster = None
    server = None

    if mode == "mjpeg":
        broadcaster = FrameBroadcaster(jpeg_quality=args.jpeg_quality)
        try:
            server = MJPEGPreview(broadcaster, port=args.preview_port)
        except OSError as exc:
            print(f"error: could not bind preview port {args.preview_port}: {exc}",
                  file=sys.stderr)
            return 2
        server.start()
        address = args.preview_address or _detect_local_address()
        print(f"preview: open {server.url(address)} in a browser on this machine")
    elif mode == "x11":
        try:
            cv2.namedWindow("aruco_pose", cv2.WINDOW_AUTOSIZE)
        except cv2.error:
            print("note: X11 preview unavailable; falling back to measurements only.",
                  file=sys.stderr)
            mode = "none"

    print(f"dictionary={args.dictionary} marker_size={args.marker_size:g}m "
          f"source={calibration.source}")
    print("position is in the camera frame: +X right, +Y down, +Z forward "
          "(all metres)")
    print("---")

    frames = 0
    detections = 0
    consecutive_read_failures = 0
    started = time.monotonic()
    try:
        while True:
            ok, frame = capture.read()
            if not ok or frame is None:
                consecutive_read_failures += 1
                if consecutive_read_failures == 1:
                    print(f"warning: frame read failed on {args.device!r}",
                          file=sys.stderr)
                # A UVC camera exposes several /dev/video nodes and only one of
                # them streams: the others open successfully and return nothing.
                # Retrying forever would hang here with no diagnosis, so give up
                # once the node has demonstrably failed to produce any frame.
                if consecutive_read_failures >= 30:
                    print(
                        f"error: {args.device!r} opened but delivered no frames in "
                        f"30 attempts. This is usually a metadata-only node rather "
                        f"than the capture node -- try another index, e.g. "
                        f"--device 1 or --device /dev/video2. "
                        f"List them with: ls /dev/video*",
                        file=sys.stderr,
                    )
                    return 2
                time.sleep(0.05)
                continue
            consecutive_read_failures = 0

            observations = estimator.estimate(frame)
            kept = [o for o in observations if o.reprojection_error_px <= args.max_reproj]
            stamp = time.monotonic() - started
            if kept:
                detections += 1
                print(f"[{frames:06d} t={stamp:7.3f}s] " +
                      "  ".join(format_observation(o) for o in kept))
            else:
                print(f"[{frames:06d} t={stamp:7.3f}s] no marker")

            if mode in ("mjpeg", "x11"):
                estimator.draw(frame, kept)
            if mode == "mjpeg" and broadcaster is not None:
                broadcaster.publish(frame)
            elif mode == "x11":
                cv2.imshow("aruco_pose", frame)
                if cv2.waitKey(1) & 0xFF in (27, ord("q")):
                    break

            frames += 1
            if args.frames and frames >= args.frames:
                break
    except KeyboardInterrupt:
        print("\ninterrupted")
    finally:
        capture.release()
        if server is not None:
            server.stop()
        if mode == "x11":
            cv2.destroyAllWindows()

    elapsed = time.monotonic() - started
    if elapsed > 0:
        print(f"--- processed {frames} frames in {elapsed:.2f}s "
              f"({frames / elapsed:.1f} fps), markers seen in "
              f"{detections} frames")
    return 0
