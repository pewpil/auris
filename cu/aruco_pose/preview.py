"""Local-machine video preview for a headless compute unit.

The compute unit runs over SSH with no display attached, so ``cv2.imshow`` has
nowhere to draw. This module offers a preview that reaches the researcher's own
machine instead: the capture loop pushes annotated frames into a small HTTP
server running on the Pi, and the browser on the laptop renders them as a live
MJPEG stream. The stream is plain HTTP on the local network, which means it
needs no X forwarding, no VNC, and no extra client software.

An X11 preview is kept alongside this as the alternative, for cases where X
forwarding is already established and the lower-overhead local window is
preferred.

Both preview backends are optional and neither affects the printed measurements.
"""

from __future__ import annotations

import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import cv2
import numpy as np

__all__ = ["FrameBroadcaster", "MJPEGPreview", "PLACEHOLDER_PAGE"]

# Sent to the browser before the first real frame arrives, so the page shows a
# neutral image immediately rather than a blank or broken one.
_PLACEHOLDER_JPEG = cv2.imencode(
    ".jpg", np.full((240, 320, 3), 40, dtype=np.uint8)
)[1].tobytes()

PLACEHOLDER_PAGE = """<!doctype html>
<html>
<head>
<meta charset="utf-8">
<title>Auris aruco_pose</title>
<style>
  body {{ margin: 0; background: #111; color: #ddd;
         font: 13px/1.5 system-ui, sans-serif; }}
  header {{ padding: 8px 12px; background: #1c1c1c; }}
  img {{ display: block; margin: 0 auto; max-width: 100%; }}
  code {{ color: #8f8; }}
</style>
</head>
<body>
<header>aruco_pose live preview &mdash; <code>/stream</code></header>
<img src="/stream" alt="live preview">
</body>
</html>
"""


class FrameBroadcaster:
    """Thread-safe holder for the single most recent video frame.

    The capture loop produces frames far faster than a browser consumes them, so
    only the newest frame is retained. Holding a queue would build latency for no
    benefit: for this application a late frame is worse than a dropped one, since
    the preview exists to show what is happening now, not to replay history.

    Args:
        jpeg_quality: JPEG quality from 1 to 100 for encoded preview frames.
            Lower values reduce bandwidth on a weak WiFi link at the cost of
            preview sharpness; the annotated overlay text benefits from higher
            values. Does not affect the pose measurements printed alongside.

    Raises:
        ValueError: If ``jpeg_quality`` is outside 1-100.
    """

    def __init__(self, jpeg_quality: int = 80) -> None:
        if not 1 <= jpeg_quality <= 100:
            raise ValueError(f"jpeg_quality must be 1-100, got {jpeg_quality!r}")
        self._lock = threading.Lock()
        self._frame: bytes | None = None
        self._jpeg_quality = int(jpeg_quality)
        self._updated = threading.Event()

    def publish(self, frame: np.ndarray) -> None:
        """Encode and store a frame as the current preview image.

        Args:
            frame: BGR image, typically the annotated frame from the capture
                loop. Not retained; it is encoded immediately and the bytes
                replace whatever was stored before.
        """
        ok, encoded = cv2.imencode(
            ".jpg", frame, [int(cv2.IMWRITE_JPEG_QUALITY), self._jpeg_quality]
        )
        if not ok:
            return
        with self._lock:
            self._frame = encoded.tobytes()
        self._updated.set()

    def wait_for_frame(self, timeout: float = 0.5) -> bytes | None:
        """Block until a new frame is available, then return it.

        Args:
            timeout: Maximum seconds to wait. Returns ``None`` on timeout so a
                connected-but-idle browser is kept alive rather than dropped.

        Returns:
            The encoded JPEG bytes of the newest frame, or ``None`` if none
            arrived within ``timeout``.
        """
        if self._updated.wait(timeout):
            self._updated.clear()
        with self._lock:
            return self._frame

    def placeholder(self) -> bytes:
        """Return the neutral JPEG shown before any real frame arrives.

        Returns:
            JPEG bytes for a plain dark image.
        """
        return _PLACEHOLDER_JPEG


class _StreamHandler(BaseHTTPRequestHandler):
    """Request handler serving the preview page and the MJPEG stream.

    Args:
        broadcaster: The shared frame source whose newest frame is streamed.
        boundary: Multipart boundary string for the MJPEG response.

    Note:
        This class is instantiated by :class:`MJPEGPreview` rather than built
        directly, since the handler needs a reference to the broadcaster.
    """

    protocol_version = "HTTP/1.1"

    def do_GET(self) -> None:
        """Serve either the preview page or the multipart image stream.

        Returns:
            None. The response is written to the client socket.

        Raises:
            ConnectionResetError: Propagated if the browser disconnects
                mid-stream, which is normal when the page is closed.
        """
        broadcaster = self.server.broadcaster  # type: ignore[attr-defined]
        if self.path.startswith("/stream"):
            self._serve_stream(broadcaster)
        else:
            self._serve_page()

    def _serve_page(self) -> None:
        """Send the HTML page embedding the stream in an image tag.

        Returns:
            None.
        """
        body = PLACEHOLDER_PAGE.encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _serve_stream(self, broadcaster: FrameBroadcaster) -> None:
        """Stream frames as ``multipart/x-mixed-replace`` until the client leaves.

        The ``replace`` directive is what makes a browser treat each part as a
        new frame of one continuously updated image, which is the mechanism that
        yields a live video rather than a page of separate images.

        Args:
            broadcaster: The shared frame source to pull newest frames from.

        Returns:
            None.

        Raises:
            ConnectionResetError: If the client disconnects, which is expected
                when the browser tab is closed.
        """
        boundary = self.server.boundary  # type: ignore[attr-defined]
        self.send_response(200)
        self.send_header(
            "Content-Type", f"multipart/x-mixed-replace; boundary={boundary}"
        )
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate")
        self.send_header("Pragma", "no-cache")
        self.send_header("Connection", "close")
        self.end_headers()

        payload = broadcaster.placeholder()
        while True:
            latest = broadcaster.wait_for_frame(timeout=1.0)
            if latest is not None:
                payload = latest
            self.wfile.write(
                b"--" + boundary.encode() + b"\r\n"
                b"Content-Type: image/jpeg\r\n"
                b"Content-Length: " + str(len(payload)).encode() + b"\r\n\r\n"
                + payload + b"\r\n"
            )

    def log_message(self, format: str, *args) -> None:
        """Suppress per-request logging.

        Args:
            format: Unused stdlib format string.
            *args: Unused stdlib format arguments.

        Returns:
            None. Logging is a no-op because the stream logs a line per frame,
            which would otherwise flood the terminal the measurements print to.
        """
        return


class MJPEGPreview:
    """Serve a live MJPEG preview over HTTP for viewing on another machine.

    Open the reported URL in a browser on the researcher's laptop. Both machines
    must be on the same network for the plain-HTTP default port to be reachable.

    Args:
        broadcaster: The shared frame source the capture loop publishes to.
        host: Interface to bind. The default ``0.0.0.0`` is deliberate: binding
            loopback would make the stream unreachable from the laptop, which is
            the entire point of this backend.
        port: TCP port to listen on. Must be free on the compute unit.
        boundary: Multipart boundary string for the MJPEG response.

    Raises:
        OSError: If the port cannot be bound, typically because it is already in
            use by a previous run of the program.
    """

    def __init__(
        self,
        broadcaster: FrameBroadcaster,
        host: str = "0.0.0.0",
        port: int = 8080,
        boundary: str = "arucopreviewframe",
    ) -> None:
        self.broadcaster = broadcaster
        self.boundary = boundary
        self._server = ThreadingHTTPServer((host, port), _StreamHandler)
        self._server.broadcaster = broadcaster  # type: ignore[attr-defined]
        self._server.boundary = boundary  # type: ignore[attr-defined]
        self._server.daemon_threads = True
        self._thread: threading.Thread | None = None

    @property
    def port(self) -> int:
        """The port actually bound, which differs from the request if 0 was asked for.

        Returns:
            The bound TCP port number.
        """
        return self._server.server_address[1]

    def url(self, address: str) -> str:
        """Build the URL to open on the viewing machine.

        Args:
            address: IP address or hostname of the compute unit, as reachable
                from the machine doing the viewing.

        Returns:
            The full URL of the preview page.
        """
        return f"http://{address}:{self.port}/"

    def start(self) -> None:
        """Begin serving in a background thread.

        Returns:
            None. The server runs until :meth:`stop` is called or the process
            exits; the thread is a daemon so it cannot hold up shutdown.
        """
        if self._thread is not None:
            return
        self._thread = threading.Thread(
            target=self._server.serve_forever, name="mjpeg-preview", daemon=True
        )
        self._thread.start()

    def stop(self) -> None:
        """Stop serving and release the port.

        Returns:
            None. Safe to call more than once and safe to call if the server
            never started.
        """
        self._server.shutdown()
        self._server.server_close()
        if self._thread is not None:
            self._thread.join(timeout=2.0)
            self._thread = None
