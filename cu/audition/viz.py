"""Publish the live placement as JSON for the three.js debug view.

The compute unit owns the geometry; the browser only draws what it is told.
Every snapshot is expressed in the head body frame used by
:mod:`audition.placement` -- ``+X`` forward, ``+Y`` left, ``+Z`` up -- with
metres for lengths and degrees for angles, so the numbers on screen are the
numbers the renderer used.

The transport is a plain ``GET /state`` returning the latest snapshot as JSON.
It is deliberately a pull endpoint: no WebSocket dependency, no client state to
recover, and a browser that reloads simply starts polling again. The page itself
is served from the repository's ``3d/`` directory when it is present, so the
same URL works for the canvas and for the data.
"""

from __future__ import annotations

import json
import math
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any, Sequence
from urllib.error import URLError
from urllib.request import urlopen

import numpy as np

from .mahony import Quaternion, quat_to_matrix
from .placement import Placement, rotation_z
from .tracking import TrackedState

__all__ = [
    "DEFAULT_VIZ_PORT",
    "VizServer",
    "build_state",
    "pointer_head_matrix",
]

#: Port for the debug view. The camera preview already owns 8080, so the two
#: servers can run side by side without a flag conflict.
DEFAULT_VIZ_PORT = 8081

#: Content types the static handler knows. Anything else is served as binary.
_CONTENT_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".ico": "image/x-icon",
}


def pointer_head_matrix(pointer_quat: Quaternion, head_quat: Quaternion,
                        yaw_offset_rad: float) -> np.ndarray:
    """Return the pointer's body-to-head-frame rotation.

    This is the rotation the placement already applies to the beam, kept as a
    matrix so the debug view can draw the pointer's full attitude rather than
    only its aim.

    Args:
        pointer_quat: Pointer body-to-world quaternion from the ``P1`` row.
        head_quat: Head body-to-world quaternion.
        yaw_offset_rad: Rotation about ``+Z`` taking pointer-world vectors into
            the head world frame, from :func:`compute_yaw_offset`.

    Returns:
        A 3x3 rotation matrix. Multiplying it by the pointer's aim axis gives
        the beam direction in the head frame used by :func:`place`.
    """
    head = quat_to_matrix(head_quat)
    return head.T @ rotation_z(yaw_offset_rad) @ quat_to_matrix(pointer_quat)


def _finite(value: float | None) -> float | None:
    """Return a rounded finite float, or ``None`` for a missing/non-finite one.

    Args:
        value: Number to sanitise, or ``None``.

    Returns:
        The number rounded to six decimals, or ``None``. ``None`` is what JSON
        uses for "no value"; ``NaN`` would make the document unparsable.
    """
    if value is None:
        return None
    number = float(value)
    return round(number, 6) if math.isfinite(number) else None


def _vector(values: Sequence[float] | np.ndarray | None) -> list[float] | None:
    """Return a JSON-safe list for a vector, or ``None`` if it is unusable.

    Args:
        values: Three numeric components, or ``None``.

    Returns:
        The components rounded to six decimals, or ``None`` when the input is
        missing or contains a non-finite component.
    """
    if values is None:
        return None
    numbers = [float(value) for value in values]
    if not all(math.isfinite(number) for number in numbers):
        return None
    return [round(number, 6) for number in numbers]


def _matrix(values: np.ndarray | None) -> list[float] | None:
    """Return a row-major 3x3 rotation as nine JSON-safe floats.

    Args:
        values: A 3x3 matrix, or ``None``.

    Returns:
        Nine numbers in row-major order, or ``None`` when the matrix is missing
        or contains a non-finite component. Row-major is what
        ``THREE.Matrix4.set`` expects.
    """
    if values is None:
        return None
    matrix = np.asarray(values, dtype=float)
    if matrix.shape != (3, 3) or not np.all(np.isfinite(matrix)):
        return None
    return [round(float(value), 6) for value in matrix.reshape(9)]


def build_state(*, elapsed_s: float, aligned: bool, muted: bool,
                head_euler_deg: Sequence[float] | None, head_fresh: bool,
                pointer_matrix: np.ndarray | None, range_m: float | None,
                button: int | None, placement: Placement | None,
                audio_gain: float, audio_pan: float,
                camera_distance_m: float | None, camera_age_s: float | None,
                max_range_m: float, full_scale_deg: float,
                pointer_schema: str | None = None,
                pointer_source: str | None = None,
                pointer_imu_fresh: bool | None = None,
                pointer_tof_fresh: bool | None = None,
                pointer_age_s: float | None = None,
                head_source: str | None = None,
                head_age_s: float | None = None,
                pointer_accel_g: Sequence[float] | None = None,
                pointer_gyro_dps: Sequence[float] | None = None,
                pointer_temperature_c: float | None = None,
                pointer_range_status: int | None = None,
                pointer_range_age_ms: int | None = None,
                pointer_calibrated: bool | None = None,
                pointer_flags: int | None = None,
                pointer_inertial_matrix: np.ndarray | None = None,
                tracked: TrackedState | None = None,
                mock: bool = False,
                camera_position_head_m: Sequence[float] | None = None,
                camera_marker_ids: Sequence[int] = (),
                camera_position_fresh: bool = False,
                camera_rotation_head: np.ndarray | None = None,
                camera_frame_count: int | None = None,
                camera_detection_count: int | None = None,
                camera_reprojection_error_px: float | None = None,
                camera_calibration_source: str | None = None,
                camera_read_failures: int | None = None,
                camera_frame_size_px: Sequence[int] | None = None,
                camera_read_ms: float | None = None,
                camera_detection_ms: float | None = None,
                camera_dictionary_name: str | None = None,
                camera_target_marker_ids: Sequence[int] = (),
                camera_marker_size_m: float | None = None,
                camera_cube_size_m: float | None = None) -> dict[str, Any]:
    """Build one JSON-ready snapshot of the placement for the debug view.

    Args:
        elapsed_s: Seconds since the pipeline started.
        aligned: Whether the pointer and head world frames are tied together.
        muted: Whether the renderer is currently silent.
        head_euler_deg: Head roll, pitch and yaw in degrees, or ``None`` when
            there is no fresh head sample.
        head_fresh: Whether the head sample was usable.
        pointer_matrix: Pointer body-to-head-frame rotation, or ``None`` when
            either IMU is missing.
        range_m: ToF range along the beam in metres, or ``None`` when the row
            carried no usable measurement.
        button: Pointer button state (0 or 1), or ``None`` without a row.
        placement: The head-frame placement, or ``None`` when it could not be
            computed because the link was unaligned, stale or headless.
        audio_gain: Gain actually handed to the renderer, ``0..1``.
        audio_pan: Pan actually handed to the renderer, ``-1..1``.
        camera_distance_m: Distance from the camera to the marker in metres, or
            ``None`` without a fix.
        camera_age_s: Age of the camera fix in seconds, or ``None``.
        max_range_m: Distance at which the gain reaches zero, metres.
        full_scale_deg: Bearing at which the pan reaches a full side, degrees.
        pointer_schema: Decoded pointer row format, such as "p1" or "legacy",
            or None when no pointer row is available.
        pointer_source: Pointer parser/source label, such as "usb-table", or
            None when the source is unknown.
        pointer_imu_fresh: Whether the latest pointer orientation flags are fresh.
        pointer_tof_fresh: Whether the latest pointer range flags are fresh.
        pointer_age_s: Age of the latest pointer row in seconds on the Pi clock.
        head_source: Configured head input, such as "none" or "serial".
        head_age_s: Age of the latest head row in seconds on the Pi clock.
        pointer_accel_g: Specific force in pointer body axes, g, or None.
        pointer_gyro_dps: Angular rate in pointer body axes, degrees per second,
            or None when the source omitted a complete gyro vector.
        pointer_temperature_c: Pointer IMU die temperature, degrees Celsius.
        pointer_range_status: ToF sensor status code, or None.
        pointer_range_age_ms: Age of the latest ToF measurement, milliseconds.
        pointer_calibrated: Whether stored pointer IMU calibration is valid.
        pointer_flags: Raw pointer firmware flag byte.
        pointer_inertial_matrix: Pointer body-to-own-inertial rotation, row-major
            when serialized, with yaw unregistered to the head frame.
        camera_dictionary_name: OpenCV marker dictionary used by the detector.
        camera_target_marker_ids: Marker IDs accepted as faces of one cube.
        camera_marker_size_m: Printed black-square edge length, metres.
        camera_cube_size_m: Pointer cube outer edge length, metres.
        tracked: The inertially tracked pointer displacement relative to the
            head, or ``None`` when the head source is disabled or no sample
            has been integrated yet.

    Returns:
        A nested dictionary of finite numbers, strings, booleans and ``None``.
        It is safe for :func:`json.dumps` with ``allow_nan=False``.
    """
    pointer = None
    if (pointer_matrix is not None or pointer_inertial_matrix is not None
            or range_m is not None or button is not None):
        pointer = {
            "matrix_head": _matrix(pointer_matrix),
            "matrix_pointer_inertial": _matrix(pointer_inertial_matrix),
            "range_m": _finite(range_m),
            "button": int(button) if button is not None else None,
            "schema": pointer_schema,
            "source": pointer_source,
            "imu_fresh": pointer_imu_fresh,
            "tof_fresh": pointer_tof_fresh,
            "sample_age_s": _finite(pointer_age_s),
            "accel_g": _vector(pointer_accel_g),
            "gyro_dps": _vector(pointer_gyro_dps),
            "temperature_c": _finite(pointer_temperature_c),
            "range_status": (int(pointer_range_status)
                             if pointer_range_status is not None else None),
            "range_age_ms": (int(pointer_range_age_ms)
                             if pointer_range_age_ms is not None else None),
            "calibrated": pointer_calibrated,
            "flags": (int(pointer_flags) if pointer_flags is not None else None),
        }

    placement_state = None
    if placement is not None:
        placement_state = {
            "origin_m": _vector(placement.pointer_head_m),
            "beam": _vector(placement.direction_head),
            "hit_m": _vector(placement.hit_head_m),
            "range_m": _finite(placement.range_m),
            "distance_m": _finite(placement.distance_m),
            "azimuth_deg": _finite(placement.azimuth_deg),
            "elevation_deg": _finite(placement.elevation_deg),
            "gain": _finite(placement.gain),
            "pan": _finite(placement.pan),
            "baseline": placement.baseline,
            "usable": placement.hit_head_m is not None,
        }

    head_euler = _vector(head_euler_deg) if head_euler_deg is not None else None

    tracked_state = None
    if tracked is not None and tracked.position_head_m is not None:
        position = _vector(tracked.position_head_m)
        if position is not None:
            tracked_state = {
                "origin_m": position,
                "speed_mps": _finite(tracked.speed_mps),
                "holding": bool(tracked.holding),
                "pointer_stale": bool(tracked.pointer_stale),
                "clamped": bool(tracked.clamped),
            }

    return {
        "t": _finite(elapsed_s),
        "aligned": bool(aligned),
        "muted": bool(muted),
        "mock": bool(mock),
        "source": pointer_source,
        "serial_age_s": _finite(pointer_age_s),
        "config": {
            "max_range_m": _finite(max_range_m),
            "full_scale_deg": _finite(full_scale_deg),
        },
        "head": {
            "euler_deg": head_euler,
            "fresh": bool(head_fresh),
            "source": head_source,
            "age_s": _finite(head_age_s),
        },
        "pointer": pointer,
        "placement": placement_state,
        "tracked": tracked_state,
        "audio": {
            "gain": _finite(audio_gain),
            "pan": _finite(audio_pan),
        },
        "camera": {
            "distance_m": _finite(camera_distance_m),
            "age_s": _finite(camera_age_s),
            "position_head_m": _vector(camera_position_head_m),
            "position_fresh": bool(camera_position_fresh),
            "rotation_head": _matrix(camera_rotation_head),
            "marker_ids": [int(marker_id) for marker_id in camera_marker_ids],
            "frame_count": int(camera_frame_count) if camera_frame_count is not None else None,
            "detection_count": int(camera_detection_count) if camera_detection_count is not None else None,
            "reprojection_error_px": _finite(camera_reprojection_error_px),
            "calibration_source": camera_calibration_source,
            "read_failures": int(camera_read_failures) if camera_read_failures is not None else None,
            "frame_size_px": [int(value) for value in camera_frame_size_px] if camera_frame_size_px is not None else None,
            "read_ms": _finite(camera_read_ms),
            "detection_ms": _finite(camera_detection_ms),
            "dictionary_name": camera_dictionary_name,
            "target_marker_ids": [int(marker_id)
                                  for marker_id in camera_target_marker_ids],
            "marker_size_m": _finite(camera_marker_size_m),
            "cube_size_m": _finite(camera_cube_size_m),
        },
    }


class _VizHandler(BaseHTTPRequestHandler):
    """Serve the snapshot, a health probe and the optional debug page.

    The handler is deliberately stateless: everything it needs lives on the
    owning :class:`VizServer`, which the HTTP server carries as ``owner``.
    """

    protocol_version = "HTTP/1.1"
    server_version = "AurisViz/1"

    def log_message(self, format: str, *args: Any) -> None:
        """Suppress per-request logging; the pipeline already narrates itself."""
        return

    def do_GET(self) -> None:  # noqa: N802 - stdlib naming
        """Route ``/state`` and ``/health``, and serve the page for everything else."""
        path = self.path.split("?", 1)[0]
        owner: VizServer = self.server.owner  # type: ignore[attr-defined]
        if path == "/camera":
            self._serve_camera_stream()
            return
        if path in ("/state", "/state.json"):
            self._respond(200, "application/json", owner.snapshot())
            return
        if path == "/health":
            self._respond(200, "text/plain; charset=utf-8", b"ok\n")
            return
        self._serve_static(path)

    def do_HEAD(self) -> None:  # noqa: N802 - stdlib naming
        """Return GET response headers without transmitting the response body."""
        path = self.path.split("?", 1)[0]
        owner: VizServer = self.server.owner  # type: ignore[attr-defined]
        if path == "/camera":
            self._serve_camera_stream()
            return
        if path in ("/state", "/state.json"):
            self._respond(200, "application/json", owner.snapshot())
            return
        if path == "/health":
            self._respond(200, "text/plain; charset=utf-8", b"ok\n")
            return
        self._serve_static(path)

    def do_OPTIONS(self) -> None:  # noqa: N802 - stdlib naming
        """Answer the CORS preflight so a page opened elsewhere can poll."""
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS")
        self.send_header("Content-Length", "0")
        self.end_headers()

    def _serve_camera_stream(self) -> None:
        """Proxy the local annotated MJPEG feed through this dashboard port.

        Returns:
            None. The multipart stream is copied until the browser disconnects.

        Raises:
            URLError: If the camera preview server on port 8080 is unavailable.
        """
        response_started = False
        try:
            with urlopen("http://127.0.0.1:8080/stream", timeout=5.0) as stream:
                self.send_response(200)
                self.send_header("Content-Type", stream.headers.get(
                    "Content-Type", "multipart/x-mixed-replace; boundary=arucopreviewframe"
                ))
                self.send_header("Cache-Control", "no-store, no-cache, must-revalidate")
                self.send_header("Connection", "close")
                self.send_header("Access-Control-Allow-Origin", "*")
                self.end_headers()
                response_started = True
                if self.command == "HEAD":
                    return
                while True:
                    chunk = stream.read1(65536)
                    if not chunk:
                        return
                    self.wfile.write(chunk)
        except (BrokenPipeError, ConnectionResetError):
            return
        except (URLError, OSError) as exc:
            if response_started or self.wfile.closed:
                return
            try:
                self._respond(502, "text/plain; charset=utf-8",
                              f"camera preview unavailable: {exc}\n".encode())
            except (BrokenPipeError, ConnectionResetError):
                return

    def _serve_static(self, path: str) -> None:
        """Serve a file from the view directory, refusing paths outside it.

        Args:
            path: Request path with any query string already removed.
        """
        owner: VizServer = self.server.owner  # type: ignore[attr-defined]
        root = owner.root
        if root is None:
            self._respond(
                404, "text/plain; charset=utf-8",
                b"the debug page is not configured; /state is still available\n",
            )
            return

        relative = "index.html" if path in ("", "/") else path.lstrip("/")
        candidate = (root / relative).resolve()
        if candidate != root and root not in candidate.parents:
            self._respond(403, "text/plain; charset=utf-8", b"forbidden\n")
            return
        if candidate.is_dir():
            candidate = candidate / "index.html"
        if not candidate.is_file():
            self._respond(404, "text/plain; charset=utf-8", b"not found\n")
            return

        content_type = _CONTENT_TYPES.get(candidate.suffix.lower(),
                                          "application/octet-stream")
        self._respond(200, content_type, candidate.read_bytes())

    def _respond(self, status: int, content_type: str, body: bytes) -> None:
        """Write one response, tolerating a client that hung up.

        Args:
            status: HTTP status code.
            content_type: Value for ``Content-Type``.
            body: Response body in bytes; HEAD requests receive headers only.
        """
        try:
            self.send_response(status)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("Access-Control-Allow-Origin", "*")
            self.end_headers()
            if self.command != "HEAD":
                self.wfile.write(body)
        except (BrokenPipeError, ConnectionResetError):
            return


class _VizHttp(ThreadingHTTPServer):
    """Threaded HTTP server carrying the owning :class:`VizServer`."""

    daemon_threads = True
    allow_reuse_address = True

    owner: "VizServer"


class VizServer:
    """Publish placement snapshots and optionally serve the debug page.

    Args:
        port: TCP port to bind; 0 asks the operating system for a free one.
        root: Directory holding ``index.html`` and ``viz.js``. ``None`` serves
            only the data endpoint, for a page opened from somewhere else.
        host: Interface to bind. The default listens on every interface so the
            page can be opened from the laptop.

    The server owns one background thread. :meth:`publish` is safe to call from
    the render loop: it serialises outside the lock and swaps one bytes object
    inside it.
    """

    def __init__(self, port: int = DEFAULT_VIZ_PORT,
                 root: str | Path | None = None, host: str = "0.0.0.0") -> None:
        self._root = Path(root).resolve() if root is not None else None
        self._lock = threading.Lock()
        self._payload = b'{"ready":false}'
        self._http = _VizHttp((host, int(port)), _VizHandler)
        self._http.owner = self
        self._thread = threading.Thread(target=self._http.serve_forever,
                                        name="auris-viz", daemon=True)
        self._thread.start()

    @property
    def port(self) -> int:
        """Return the bound TCP port, resolved when 0 was requested."""
        return int(self._http.server_address[1])

    @property
    def root(self) -> Path | None:
        """Return the resolved directory the page is served from, if any."""
        return self._root

    def publish(self, state: dict[str, Any]) -> None:
        """Replace the snapshot the next request will receive.

        Args:
            state: Snapshot from :func:`build_state`.

        Raises:
            ValueError: If the snapshot contains a value JSON cannot encode.
                ``build_state`` sanitises its output, so this signals a bug
                rather than bad input.
        """
        payload = json.dumps(state, separators=(",", ":"),
                             allow_nan=False).encode("utf-8")
        with self._lock:
            self._payload = payload

    def snapshot(self) -> bytes:
        """Return the last published snapshot as UTF-8 JSON bytes."""
        with self._lock:
            return self._payload

    def close(self) -> None:
        """Stop the HTTP thread and release the port."""
        self._http.shutdown()
        self._http.server_close()
