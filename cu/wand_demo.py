"""Serve the Auris camera-frame wand demonstration from a Raspberry Pi."""

import argparse
import json
import math
import socket
import time
from collections import deque
from urllib.parse import parse_qs, urlsplit
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Lock, Thread

import cv2
import numpy as np
import serial
from serial.tools import list_ports

POSE_PREDICTION_SECONDS = 0.10


def predict_pose(previous, latest, now):
    """Extrapolate two recent camera-frame poses with bounded velocity and angular speed."""
    if previous is None or latest is None:
        return None
    interval = latest[0] - previous[0]
    elapsed = now - latest[0]
    if not 0.01 <= interval <= 0.15 or not 0 <= elapsed <= POSE_PREDICTION_SECONDS:
        return None
    location = np.asarray(latest[1], dtype=float)
    velocity = (location - previous[1]) / interval
    speed = np.linalg.norm(velocity)
    if speed > 3:
        velocity *= 3 / speed
    location += velocity * elapsed
    if location[0] <= 0:
        return None
    rotation = np.reshape(latest[2], (3, 3))
    earlier = np.reshape(previous[2], (3, 3))
    delta, _ = cv2.Rodrigues(rotation @ earlier.T)
    angular_speed = np.linalg.norm(delta) / interval
    scale = min(1.0, 8 / angular_speed) if angular_speed > 0 else 1.0
    advance, _ = cv2.Rodrigues(delta * (elapsed / interval * scale))
    return location.tolist(), (advance @ rotation).ravel().tolist()


class SignalHistory:
    """Keep 15 seconds of camera and IMU events under the owning telemetry lock."""

    def __init__(self):
        """Initialize a new event stream with a process-unique generation and an empty buffer."""
        self.generation = str(time.time_ns())
        self.cursor = 0
        self.events = deque(maxlen=8192)
        self.previous = {}

    def append(self, timestamp, kind, payload):
        """Record a camera or IMU event at a Pi monotonic timestamp in seconds."""
        self.cursor += 1
        self.events.append([self.cursor, round(timestamp * 1000), kind, payload])

    def record_imu(self, timestamp, kind, sample):
        """Record signed sensor-frame XYZ changes in g and °/s between consecutive fresh USB samples."""
        prior = self.previous.pop(kind, None)
        if not sample.get("fresh" if kind == "head" else "imu_fresh"):
            return
        self.previous[kind] = (timestamp, sample)
        if prior is None or not 0 < timestamp - prior[0] <= .25:
            return
        old = prior[1]
        if any(old.get(field) != sample.get(field) for field in ("device", "boot", "protocol")):
            return
        if old.get("sequence") is not None and old["sequence"] == sample.get("sequence"):
            return
        changes = []
        for field in ("accel_g", "gyro_dps"):
            if len(sample.get(field, [])) == len(old.get(field, [])) == 3:
                changes.append([round(current - previous, 5) for current, previous in zip(sample[field], old[field])])
            else:
                changes.append(None)
        if any(change is not None for change in changes):
            self.append(timestamp, kind, [*changes, sample.get("accel_g"), sample.get("euler_deg"),
                                          sample.get("boot"), sample.get("device")])

    def snapshot(self, now, after, generation):
        """Return recent events after a cursor and the current Pi monotonic time in milliseconds."""
        now_ms = round(now * 1000)
        cutoff = now_ms - 15000
        while self.events and self.events[0][1] < cutoff:
            self.events.popleft()
        if generation != self.generation or after > self.cursor:
            after = 0
        return {"generation": self.generation, "cursor": self.cursor, "now_ms": now_ms,
                "events": [event for event in self.events if event[0] > after and event[1] >= cutoff]}


class Telemetry:
    """Keep the latest camera frame, marker pose, wand sample and head sample under one lock."""

    def __init__(self, marker_mm):
        """Initialize an empty snapshot for an ID 11 marker of the specified edge in mm."""
        self.lock = Lock()
        self.camera = {
            "frame_count": 0, "detection_count": 0, "read_failures": 0,
            "dictionary_name": "DICT_APRILTAG_36h11", "target_marker_ids": [11],
            "marker_size_m": marker_mm / 1000,
        }
        self.jpeg = None
        self.pose = None
        self.previous_pose = None
        self.latest_frame_tracked = False
        self.pointer = {}
        self.received = -math.inf
        self.head = {}
        self.head_received = -math.inf
        self.signals = SignalHistory()

    def snapshot(self):
        """Return JSON-ready pose and placement in metres, with +X forward, +Y left and +Z up."""
        now = time.monotonic()
        with self.lock:
            camera = self.camera.copy()
            pointer = self.pointer.copy()
            age = now - self.received
            head = self.head.copy()
            head_age = now - self.head_received
            pose = self.pose
            previous_pose = self.previous_pose
            latest_frame_tracked = self.latest_frame_tracked
        if pointer:
            pointer["sample_age_s"] = age
            pointer["imu_fresh"] &= age <= 0.25
            pointer["tof_fresh"] &= age + pointer["range_age_ms"] / 1000 <= 0.25
        if head:
            head["age_s"] = head_age
            head["fresh"] &= head_age <= 0.25
        pose_age = now - pose[0] if pose is not None else math.inf
        fresh = latest_frame_tracked and pose_age <= 0.25
        predicted = None if fresh else predict_pose(previous_pose, pose, now)
        camera.update(position_fresh=fresh, marker_ids=[11] if fresh else [])
        placement = {"usable": False}
        if fresh:
            captured, origin, rotation, distance, error = pose
            camera.update(age_s=now-captured, tag_distance_m=distance,
                          reprojection_error_px=error)
            placement.update(origin_m=origin, matrix_tag=rotation,
                             beam=[-rotation[index] for index in (2, 5, 8)])
            if pointer.get("tof_fresh"):
                placement.update(usable=True, range_m=pointer["range_m"],
                                 sounding=pointer["button"])
        elif predicted is not None:
            origin, rotation = predicted
            placement.update(origin_m=origin, matrix_tag=rotation,
                             beam=[-rotation[index] for index in (2, 5, 8)],
                             predicted=True, prediction_age_s=pose_age)
        return {"mock": False, "pointer": pointer, "camera": camera,
                "head": head, "placement": placement}


def parse_pointer(line):
    """Decode a direct USB P2 or legacy table row into wand acceleration in g, angles in degrees and range in metres."""
    fields = line.split(",") if line.startswith("P2,") else line.split()
    if len(fields) == 24 and fields[0] == "P2":
        btn, roll, pitch, yaw = fields[4], *fields[9:12]
        accel = fields[15:18]
        distance, status, age, flags = fields[19:23]
        source = "wand-usb"
    elif len(fields) == 12:
        _, btn, roll, pitch, yaw, *accel, distance, status, age, flags = fields
        source = "usb-table"
    else:
        return None
    try:
        values = [float(value) for value in (roll, pitch, yaw, *accel, distance, age)]
        if not all(map(math.isfinite, values)):
            return None
        range_status, bits, button = int(status), int(flags, 16), int(btn)
    except ValueError:
        return None
    roll, pitch, yaw, ax, ay, az, distance, age = values
    metadata = {}
    if source == "wand-usb":
        try:
            gyro = [float(value) for value in fields[12:15]]
            sequence, timestamp, boot = map(int, fields[1:4])
        except ValueError:
            return None
        if not all(map(math.isfinite, gyro)):
            return None
        metadata = {"protocol": "P2", "sequence": sequence, "timestamp_us": timestamp,
                    "boot": boot, "gyro_dps": gyro}
    return {"source": source, "button": button == 1, "euler_deg": [roll, pitch, yaw],
            "accel_g": [ax, ay, az], "imu_fresh": bool(bits & 2),
            "tof_fresh": bool(bits & 4) and range_status == 0 and distance > 0 and age >= 0,
            "range_m": distance / 1000, "range_status": range_status,
            "range_age_ms": age, **metadata}


def parse_head(line):
    """Decode direct USB head telemetry, retaining six raw values for legacy H1 rows."""
    fields = line.split(",")
    if len(fields) != 12 or fields[0] not in {"H1", "H2"}:
        return None
    try:
        seq, timestamp, boot = map(int, fields[1:4])
        values = [float(value) for value in fields[4:11]]
        flags = int(fields[11], 16)
    except ValueError:
        return None
    if not all(map(math.isfinite, values)):
        return None
    head = {"source": "head-usb", "protocol": fields[0], "sequence": seq,
            "timestamp_us": timestamp, "boot": boot, "values": values[:6],
            "temperature_c": values[6], "flags": flags, "fresh": bool(flags & 2)}
    if fields[0] == "H2":
        head.update(accel_g=values[:3], gyro_dps=values[3:6])
    return head


class HeadOrientation:
    """Track one USB head IMU's sensor-to-startup quaternion with gravity-corrected tilt."""

    def __init__(self):
        """Initialize an empty filter owned by a single USB reader."""
        self.quaternion = None
        self.timestamp_us = None
        self.boot = None

    def update(self, sample):
        """Return roll, pitch and relative yaw in degrees from H2 acceleration in g and gyro in °/s."""
        if sample["protocol"] != "H2" or not sample["fresh"]:
            return None
        timestamp = sample["timestamp_us"]
        boot = sample["boot"]
        interval = (timestamp - self.timestamp_us) / 1e6 if self.timestamp_us is not None else 0
        same_boot = boot == self.boot
        if self.quaternion is not None and same_boot and interval == 0:
            return self.angles()
        ax, ay, az = sample["accel_g"]
        magnitude = math.hypot(ax, ay, az)
        gravity_valid = .65 <= magnitude <= 1.4
        if self.quaternion is None or not same_boot or not 0 < interval <= .25:
            yaw = math.radians(self.angles()[2]) if self.quaternion is not None and same_boot and interval > 0 else 0
            self.quaternion = None
            self.timestamp_us, self.boot = timestamp, boot
            if not gravity_valid:
                return None
            roll = math.atan2(ay, az) / 2
            pitch = math.atan2(-ax, math.hypot(ay, az)) / 2
            yaw /= 2
            cr, sr, cp, sp, cy, sy = math.cos(roll), math.sin(roll), math.cos(pitch), math.sin(pitch), math.cos(yaw), math.sin(yaw)
            self.quaternion = (cr * cp * cy + sr * sp * sy, sr * cp * cy - cr * sp * sy,
                               cr * sp * cy + sr * cp * sy, cr * cp * sy - sr * sp * cy)
            return self.angles()

        self.timestamp_us = timestamp
        w, x, y, z = self.quaternion
        gx, gy, gz = map(math.radians, sample["gyro_dps"])
        if gravity_valid:
            ax, ay, az = ax / magnitude, ay / magnitude, az / magnitude
            vx, vy, vz = 2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)
            correction = 1.5  # Gravity feedback rate in inverse seconds.
            gx += correction * (ay * vz - az * vy)
            gy += correction * (az * vx - ax * vz)
            gz += correction * (ax * vy - ay * vx)
        speed = math.hypot(gx, gy, gz)
        if speed > 0:
            half_angle = speed * interval / 2
            scale = math.sin(half_angle) / speed
            dw, dx, dy, dz = math.cos(half_angle), gx * scale, gy * scale, gz * scale
            updated = (w * dw - x * dx - y * dy - z * dz, w * dx + x * dw + y * dz - z * dy,
                       w * dy - x * dz + y * dw + z * dx, w * dz + x * dy - y * dx + z * dw)
            norm = math.hypot(*updated)
            self.quaternion = tuple(value / norm for value in updated)
        return self.angles()

    def angles(self):
        """Convert the initialized sensor-to-startup quaternion to ZYX roll, pitch and yaw in degrees."""
        w, x, y, z = self.quaternion
        return [math.degrees(value) for value in (
            math.atan2(2 * (w * x + y * z), 1 - 2 * (x * x + y * y)),
            math.asin(max(-1, min(1, 2 * (w * y - z * x)))),
            math.atan2(2 * (w * z + x * y), 1 - 2 * (y * y + z * z)),
        )]


def read_serial(state, device, rates):
    """Read direct head or wand records, probing baud rates until a USB stream is identified."""
    rate_index = 0
    orientation = HeadOrientation()
    while Path(device).exists():
        baud = rates[rate_index]
        try:
            with serial.Serial(device, baud, timeout=0.25, exclusive=True) as port:
                deadline = time.monotonic() + 3
                while time.monotonic() < deadline:
                    raw = port.read_until(size=512)
                    if not raw.endswith(b"\n"):
                        continue
                    line = raw.decode("ascii", errors="replace").strip()
                    head = parse_head(line)
                    if head is not None:
                        angles = orientation.update(head)
                        if angles is not None:
                            head.update(euler_deg=angles, orientation_reference="startup-relative")
                    pointer = None if head else parse_pointer(line)
                    now = time.monotonic()
                    if head is not None or pointer is not None:
                        deadline = now + 8
                        with state.lock:
                            if head is not None:
                                state.head = {**head, "device": device, "baud": baud}
                                state.head_received = now
                                state.signals.record_imu(now, "head", state.head)
                            if pointer is not None:
                                prefer_new = state.pointer.get("source") != "wand-usb" or pointer["source"] == "wand-usb"
                                if prefer_new or now - state.received > 0.25:
                                    state.pointer = {**pointer, "device": device, "baud": baud}
                                    state.received = now
                                    state.signals.record_imu(now, "wand", state.pointer)
        except (OSError, serial.SerialException) as error:
            print(f"{device} at {baud}: {error}", flush=True)
            time.sleep(2)
        rate_index = (rate_index + 1) % len(rates)


def watch_serial(state, device, baud):
    """Discover USB UART devices after hotplug and assign one reader to each real Linux path."""
    readers = {}
    rates = tuple(dict.fromkeys((baud, 460800, 115200)))
    while True:
        devices = {entry.device for entry in list_ports.comports()
                   if entry.device.startswith(("/dev/ttyUSB", "/dev/ttyACM"))}
        if device != "auto" and Path(device).exists():
            devices.add(str(Path(device).resolve()))
        readers = {path: worker for path, worker in readers.items() if worker.is_alive()}
        for path in sorted(devices - readers.keys()):
            worker = Thread(target=read_serial, args=(state, path, rates), daemon=True)
            readers[path] = worker
            worker.start()
        time.sleep(1)


def solve_marker(corners, square, intrinsics, distortion):
    """Find a visible square pose in OpenCV camera axes and return its camera-frame pose in metres."""
    _, rotations, translations, _ = cv2.solvePnPGeneric(
        square, corners, intrinsics, distortion, flags=cv2.SOLVEPNP_IPPE_SQUARE)
    solved, iterative_rotation, iterative_translation = cv2.solvePnP(
        square, corners, intrinsics, distortion, flags=cv2.SOLVEPNP_ITERATIVE)
    candidates = list(zip(rotations, translations))
    if solved:
        candidates.append((iterative_rotation, iterative_translation))
    axes = np.array([[0, 0, 1], [-1, 0, 0], [0, -1, 0]])
    best = None
    for rvec, tvec in candidates:
        rotation, _ = cv2.Rodrigues(rvec)
        translation = tvec.reshape(3)
        if translation[2] <= 0 or rotation[:, 2] @ translation >= 0:
            continue
        projected, _ = cv2.projectPoints(square, rvec, tvec, intrinsics, distortion)
        error = float(np.sqrt(np.mean(np.sum((projected.reshape(4, 2) - corners) ** 2, axis=1))))
        if math.isfinite(error) and (best is None or error < best[3]):
            best = ((axes @ translation).tolist(), (axes @ rotation).ravel().tolist(),
                    float(np.linalg.norm(translation)), error)
    return best


def read_camera(state, args, calibration):
    """Capture frames, track AprilTag 36h11 ID 11 and update the timestamped camera-relative pose."""
    aruco = cv2.aruco
    dictionary = aruco.getPredefinedDictionary(aruco.DICT_APRILTAG_36h11)
    detector = aruco.ArucoDetector(dictionary) if hasattr(aruco, "ArucoDetector") else None
    half = args.marker_mm / 2000
    square = np.array([[-half, half, 0], [half, half, 0],
                       [half, -half, 0], [-half, -half, 0]], dtype=float)
    camera = cv2.VideoCapture()
    failed_reads = 0
    try:
        while True:
            if not camera.isOpened() and camera.open(args.camera, cv2.CAP_V4L2):
                camera.set(cv2.CAP_PROP_FRAME_WIDTH, args.width)
                camera.set(cv2.CAP_PROP_FRAME_HEIGHT, args.height)
            ok, frame = camera.read()
            captured = time.monotonic()
            if not ok:
                with state.lock:
                    state.camera["read_failures"] += 1
                    state.latest_frame_tracked = False
                failed_reads += 1
                if failed_reads >= 4:
                    camera.release()
                    failed_reads = 0
                time.sleep(1 if not camera.isOpened() else 0.25)
                continue
            failed_reads = 0
            height, width = frame.shape[:2]
            if calibration is None:
                focal = width / (2 * math.tan(math.radians(args.horizontal_fov) / 2))
                intrinsics = np.array([[focal, 0, width/2], [0, focal, height/2], [0, 0, 1]])
                distortion = np.zeros(5)
            else:
                intrinsics, distortion, calibrated_size = calibration
                if (width, height) != calibrated_size:
                    with state.lock:
                        state.camera["error"] = f"Calibration expects {calibrated_size}; camera supplied {(width, height)}"
                    return
            corners, ids, _ = detector.detectMarkers(frame) if detector else aruco.detectMarkers(frame, dictionary)
            pose = None
            if ids is not None:
                for index in np.flatnonzero(ids.ravel() == 11):
                    candidate = solve_marker(corners[index].reshape(4, 2), square, intrinsics, distortion)
                    if candidate is not None and (pose is None or candidate[3] < pose[3]):
                        pose = candidate
                aruco.drawDetectedMarkers(frame, corners, ids)
            encoded, jpeg = cv2.imencode(".jpg", frame)
            with state.lock:
                state.camera["frame_count"] += 1
                state.signals.append(captured, "camera", pose is not None)
                state.latest_frame_tracked = pose is not None
                state.camera["frame_size_px"] = [width, height]
                state.camera["calibration"] = "intrinsics" if calibration else "assumed-fov"
                if encoded:
                    state.jpeg = jpeg.tobytes()
                if pose is not None:
                    state.camera["detection_count"] += 1
                    state.previous_pose = state.pose
                    state.pose = (captured, *pose)
    finally:
        camera.release()


class Handler(SimpleHTTPRequestHandler):
    """Serve dashboard assets and share the latest telemetry and camera frames between clients."""

    def __init__(self, *args, state, **kwargs):
        """Bind the shared telemetry to one HTTP request handler."""
        self.state = state
        super().__init__(*args, **kwargs)

    def do_GET(self):
        """Return the status API, live MJPEG stream or a static dashboard asset."""

        parsed = urlsplit(self.path)
        if parsed.path == "/signal-history":
            query = parse_qs(parsed.query)
            try:
                after = max(0, int(query.get("after", ["0"])[0]))
            except ValueError:
                self.send_error(400, "Invalid signal cursor")
                return
            with self.state.lock:
                payload = self.state.signals.snapshot(time.monotonic(), after, query.get("generation", [None])[0])
            body = json.dumps(payload).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        if self.path == "/camera":
            self.stream_camera()
            return
        if self.path not in ("/health", "/state"):
            super().do_GET()
            return
        body = json.dumps(self.state.snapshot() if self.path == "/state" else {"ok": True}).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def stream_camera(self):
        """Stream new JPEG frames until the browser closes the HTTP connection."""
        self.send_response(200)
        self.send_header("Content-Type", "multipart/x-mixed-replace; boundary=frame")
        self.end_headers()
        sent = None
        try:
            while True:
                with self.state.lock:
                    frame = self.state.jpeg
                if frame is not None and frame is not sent:
                    self.wfile.write(b"--frame\r\nContent-Type: image/jpeg\r\nContent-Length: "
                                     + str(len(frame)).encode() + b"\r\n\r\n" + frame + b"\r\n")
                    sent = frame
                time.sleep(0.025)
        except (BrokenPipeError, ConnectionResetError):
            return

    def log_message(self, format_string, *args):
        """Keep successful telemetry polling out of the launcher log."""
        if self.path not in ("/state", "/health", "/camera"):
            super().log_message(format_string, *args)


class IPv6HTTPServer(ThreadingHTTPServer):
    """Serve IPv6 clients and accept IPv4 on the same wildcard listener."""

    address_family = socket.AF_INET6

    def server_bind(self):
        """Permit IPv4 on the IPv6 wildcard socket before binding the port."""
        if self.server_address[0] == "::":
            self.socket.setsockopt(socket.IPPROTO_IPV6, socket.IPV6_V6ONLY, 0)
        super().server_bind()


def main():
    """Read hardware settings, start camera and serial workers and serve the local dashboard."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--serial", default="auto")
    parser.add_argument("--baud", type=int, default=115200)
    parser.add_argument("--camera", type=int, default=0)
    parser.add_argument("--width", type=int, default=640)
    parser.add_argument("--height", type=int, default=480)
    parser.add_argument("--marker-mm", type=float, default=32)
    parser.add_argument("--horizontal-fov", type=float, default=60)
    parser.add_argument("--calibration", type=Path)
    parser.add_argument("--port", type=int, default=8082)
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--dashboard", type=Path, required=True)
    args = parser.parse_args()
    if not math.isfinite(args.marker_mm) or args.marker_mm <= 0 or not 0 < args.horizontal_fov < 180:
        parser.error("Specify a positive marker edge and horizontal FOV between 0 and 180 degrees.")
    calibration = None
    if args.calibration:
        with np.load(args.calibration) as data:
            calibration = (data["camera_matrix"], data["dist_coeffs"], tuple(data["image_size"]))
    state = Telemetry(args.marker_mm)
    handler = partial(Handler, state=state, directory=args.dashboard)
    server_class = IPv6HTTPServer if ":" in args.host else ThreadingHTTPServer
    with server_class((args.host, args.port), handler) as server:
        print(f"Auris dashboard listening on {args.host}:{args.port}", flush=True)
        Thread(target=watch_serial, args=(state, args.serial, args.baud), daemon=True).start()
        Thread(target=read_camera, args=(state, args, calibration), daemon=True).start()
        server.serve_forever()


if __name__ == "__main__":
    main()
