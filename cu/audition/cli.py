"""Render the ToF hit as a head-relative tone.

This is the compute unit's audible stage, now with the head in the loop. It
combines three live inputs:

* the pointer's ``P1`` stream, relayed by the ESP-NOW bridge onto USB serial,
* the head-mounted MPU6050 on the Pi's I2C bus,
* optionally the head camera, which sees a marker on the pointer and supplies the
  pointer's position relative to the head. When no marker is available the
  pointer is placed at ``--default-baseline`` metres along its own beam instead
  of being assumed co-located with the head.

The geometry lives in :mod:`audition.placement`, the head fusion in
:mod:`audition.head`, and the camera tracking in :mod:`audition.camera`. This
module only wires them together, gates the sound, and prints what it used.

What is audible now
-------------------
Loudness follows the **head-to-hit distance**: full at 0 m, silent at
``--max-range`` (4 m by default), and silence when the ToF has no valid
measurement. Nearer is louder, farther is fainter. Left and right follow the
hit's bearing in the head frame, so turning the head moves a world-fixed target
across the stereo field. Elevation is computed and printed but not rendered by a
stereo pan; front/back is likewise not distinguishable yet. Those need the
binaural stage, and the placement carries the full 3-D vector for it.

Alignment
---------
Neither IMU has a magnetometer, so their yaw zeroes are independent. Point the
pointer along your gaze and press Enter once; the program measures the vertical
rotation between the two world frames. Re-run it if the pointer reboots. With
``--align offset`` a fixed angle can be supplied for scripted runs, and with
``--align none`` the pointer's world frame is used as the head frame.

Usage::

    python -m audition                         # hardware, prompt to align
    python -m audition --audio null            # geometry only, still reads hw
    python -m audition --pointer-source synthetic --head-source synthetic
    python -m audition --no-camera             # IMUs only, zero baseline
"""

from __future__ import annotations

import argparse
import math
import re
import socket
import sys
import threading
import time
from dataclasses import dataclass
from pathlib import Path

import numpy as np

from pointer_link.receiver import (
    H1Row,
    LINK_PORT,
    P1Row,
    PointerRow,
    parse_any,
)
from pointer_link.sources import (
    DEFAULT_BAUD,
    describe_missing_port,
    open_source,
    warn_udp_is_not_the_link,
)

from .camera import (
    CAMERA_FRESH_S,
    DEFAULT_ASSUMED_HFOV_DEG,
    DEFAULT_MARKER_IDS,
    DEFAULT_MARKER_SIZE_M,
    DEFAULT_CUBE_SIZE_M,
    CameraTracker,
)
from .head import (
    DEFAULT_RATE_HZ,
    MAX_GYRO_SPREAD_DPS,
    HeadImu,
    Mpu6050,
    SerialHead,
    parse_axis_map,
)
from .mahony import MahonyFilter, Quaternion, quat_to_euler_deg, quat_to_matrix
from .placement import (
    DEFAULT_BASELINE_M,
    camera_to_head_matrix,
    compute_yaw_offset,
    compute_camera_yaw_offset,
    marker_to_head,
    place,
)
from .renderer import (
    DEFAULT_AMPLITUDE,
    DEFAULT_BLOCK_SIZE,
    DEFAULT_FREQUENCY_HZ,
    DEFAULT_SAMPLE_RATE,
    available_backends,
    make_sink,
)
from .spatial import DEFAULT_MAX_RANGE_M, SpatialState
from .synthetic import SyntheticHead, SyntheticPointer
from .tracking import RelativeMotion
from .viz import DEFAULT_VIZ_PORT, VizServer, build_state, pointer_head_matrix

__all__ = ["main", "build_parser"]

#: Repository root, used to find the `3d/` debug page without a build step.
_REPO_ROOT = Path(__file__).resolve().parents[2]


def _default_viz_root() -> Path | None:
    """Return the repository's ``3d/`` directory when it is present.

    Returns:
        The directory holding ``index.html``, or ``None`` when the compute unit
        was deployed on its own, where only the ``/state`` endpoint is useful.
    """
    candidate = _REPO_ROOT / "3d"
    return candidate if (candidate / "index.html").is_file() else None


#: Silence is restored this long after the last usable pointer row, in seconds.
POINTER_STALE_S = 0.5

#: The head sample is considered usable for this long, in seconds.
HEAD_STALE_S = 0.5


#: A gap in the legacy pointer timestamps larger than this resets its filter.
LEGACY_GAP_MS = 2000

#: Identity orientation, used when the head source is disabled.
_IDENTITY: Quaternion = (1.0, 0.0, 0.0, 0.0)

#: Bridge status line, e.g. ``# espnow packets=12 rejected=0 rssi=-52 last=...``.
_BRIDGE_STATUS = re.compile(
    r"packets=(?P<packets>\d+)\s+rejected=(?P<rejected>\d+)\s+"
    r"rssi=(?P<rssi>-?\d+)"
)


@dataclass
class _PointerSample:
    """A pointer row normalised across the ``P1`` and legacy schemas.

    Attributes:
        quaternion: Body-to-world orientation ``(w, x, y, z)``.
        range_m: Usable ToF range in metres, or ``None``.
        btn: ``1`` while the button is held.
        boot: Pointer boot id, or 0 for the legacy schema which has none.
        imu_fresh: Whether the IMU sample behind the orientation is fresh.
        tof_fresh: Whether the range is fresh.
        schema: "p1" or "legacy", describing the decoded row format.
        source: Parser/source label such as "usb-table" or "p1".
        accel_g: The row's specific force in g, body frame, or ``None`` when
            the row carried no complete acceleration. Used by the relative
            tracker, which the debug view draws.
        gyro_dps: Angular rate in degrees per second, pointer body frame, or
            None when the source omitted a complete gyro vector.
        temperature_c: Pointer IMU die temperature in degrees Celsius, or
            None when the source omitted it.
        range_status: ToF status code, or None when the source omitted it.
        range_age_ms: Age of the last ToF reading in milliseconds, or
            None when the source omitted it.
        calibrated: Whether stored pointer IMU calibration is valid, or None.
        firmware_flags: Raw pointer firmware flag byte, or None.
    """

    quaternion: Quaternion
    range_m: float | None
    btn: int
    boot: int
    imu_fresh: bool
    tof_fresh: bool
    schema: str
    source: str
    accel_g: np.ndarray | None = None
    gyro_dps: np.ndarray | None = None
    temperature_c: float | None = None
    range_status: int | None = None
    range_age_ms: int | None = None
    calibrated: bool | None = None
    firmware_flags: int | None = None


class _StdinCommands(threading.Thread):
    """Read alignment and quit commands from standard input.

    A background thread is used because the main loop must keep consuming the
    pointer stream while it waits for the researcher. An empty line, ``a`` or
    ``align`` requests alignment; ``q`` or ``quit`` stops the program.
    """

    def __init__(self) -> None:
        super().__init__(name="stdin-commands", daemon=True)
        self._align = threading.Event()
        self._quit = threading.Event()

    def run(self) -> None:
        """Read lines until end of input or a quit command.

        Returns:
            None.
        """
        for line in sys.stdin:
            command = line.strip().lower()
            if command in ("", "a", "align"):
                self._align.set()
            elif command in ("q", "quit"):
                self._quit.set()
                return

    @property
    def align_requested(self) -> bool:
        """Whether an alignment was requested and not yet consumed.

        Returns:
            True once, until :meth:`clear_align` is called.
        """
        return self._align.is_set()

    def clear_align(self) -> None:
        """Clear a pending alignment request.

        Returns:
            None.
        """
        self._align.clear()

    @property
    def quit_requested(self) -> bool:
        """Whether the user asked the program to stop.

        Returns:
            True after a quit command.
        """
        return self._quit.is_set()


def build_parser() -> argparse.ArgumentParser:
    """Construct the command-line argument parser.

    Returns:
        A parser covering the pointer source, head source, camera, geometry,
        alignment, and audio backend.
    """
    parser = argparse.ArgumentParser(
        prog="python -m audition",
        description=(
            "Place the pointer's ToF hit in the listener's head frame and render "
            "it as a soft stereo tone. Nearer is louder; farther is fainter."
        ),
    )

    link = parser.add_argument_group("pointer link")
    link.add_argument("--pointer-source", choices=("serial", "synthetic"),
                      default="serial",
                      help=(
                          "serial (default) reads the ESP-NOW bridge on USB; "
                          "synthetic generates P1 rows with no hardware."
                      ))
    link.add_argument("--transport", choices=("serial", "udp"), default="serial",
                      help=(
                          "serial (default) is the bridge's USB link. udp is the "
                          "legacy Wi-Fi broadcast and is kept only for comparison."
                      ))
    link.add_argument("--serial-port", default="/dev/ttyUSB0", metavar="DEV",
                      help="Serial device for the bridge (default: /dev/ttyUSB0).")
    link.add_argument("--baud", type=int, default=460800,
                      help=(
                          f"Bridge line rate (default: 460800, which carries P1 "
                          f"at 100 Hz; the old {DEFAULT_BAUD} cannot)."
                      ))
    link.add_argument("--port", type=int, default=LINK_PORT,
                      help=f"UDP port, udp transport only (default: {LINK_PORT}).")
    link.add_argument("--bind", default="0.0.0.0",
                      help="UDP bind address, udp transport only.")

    head = parser.add_argument_group("head IMU")
    head.add_argument("--head-source", choices=("i2c", "serial", "synthetic", "none"),
                      default="i2c",
                      help=(
                          "i2c (default) reads the MPU6050 on the Pi header; "
                          "serial reads H1 samples from the ESP-NOW bridge; "
                          "synthetic generates a turning head; none assumes the "
                          "head faces the pointer's world forward."
                      ))
    head.add_argument("--i2c-bus", type=int, default=1,
                      help="Linux I2C bus for the header (default: 1).")
    head.add_argument("--i2c-address", type=lambda text: int(text, 0), default=0x68,
                      help="MPU6050 address (default: 0x68).")
    head.add_argument("--head-axis-map", default="x,y,z", metavar="MAP",
                      help=(
                          "Signed sensor-to-head axis permutation, e.g. '-y,x,z' "
                          "(default: x,y,z). A reflection is rejected."
                      ))
    head.add_argument("--head-rate", type=float, default=DEFAULT_RATE_HZ,
                      help=f"Head sampling rate (default: {DEFAULT_RATE_HZ:g} Hz).")
    head.add_argument("--head-calibration", type=float, default=2.0, metavar="S",
                      help="Still-window for gyro bias (default: 2 s).")

    camera = parser.add_argument_group("camera baseline")
    camera.add_argument("--no-camera", action="store_true",
                        help=(
                            "Do not open the camera. The pointer is then assumed "
                            "co-located with the head and the baseline is 'assumed'."
                        ))
    camera.add_argument("--camera", default="0", metavar="DEV",
                        help="Camera index or path (default: 0).")
    camera.add_argument("--camera-width", type=int, default=640)
    camera.add_argument("--camera-height", type=int, default=480)
    camera.add_argument("--calibration", default="calibration.json",
                        help="Camera calibration JSON (default: calibration.json).")
    camera.add_argument("--assumed-hfov", type=float, default=DEFAULT_ASSUMED_HFOV_DEG,
                        metavar="DEG",
                        help=(
                            f"Horizontal FOV used when no calibration exists "
                            f"(default: {DEFAULT_ASSUMED_HFOV_DEG:g})."
                        ))
    camera.add_argument("--marker-size", type=float, default=DEFAULT_MARKER_SIZE_M, metavar="M",
                        help=(
                            "Printed black-square edge of the pointer marker in "
                            f"metres (default: {DEFAULT_MARKER_SIZE_M:.2f}). Measure it; depth scales with it."
                        ))
    camera.add_argument("--marker-ids", "--marker-id", nargs="+", type=int, default=DEFAULT_MARKER_IDS, metavar="ID",
                        help=f"Pointer cube face IDs (default: {','.join(map(str, DEFAULT_MARKER_IDS))}).")
    camera.add_argument("--cube-size", type=float, default=DEFAULT_CUBE_SIZE_M, metavar="M",
                        help=f"Outer pointer cube edge in metres (default: {DEFAULT_CUBE_SIZE_M:.2f}).")
    camera.add_argument("--dictionary", default="DICT_APRILTAG_36H11",
                        help="ArUco dictionary (default: DICT_APRILTAG_36H11).")
    camera.add_argument("--preview-port", type=int, default=8080,
                        help="MJPEG preview port (default: 8080; 0 disables).")
    camera.add_argument("--camera-mount", nargs=3, type=float,
                        metavar=("PITCH", "YAW", "ROLL"), default=(0.0, 0.0, 0.0),
                        help="Camera mount tilt in degrees (default: 0 0 0).")
    camera.add_argument("--camera-offset", nargs=3, type=float,
                        metavar=("X", "Y", "Z"), default=(0.0, 0.0, 0.0),
                        help="Camera origin in the head frame, metres (default: 0 0 0).")
    camera.add_argument("--baseline-hold", type=float, default=1.0, metavar="S",
                        help=(
                            "Hold the last camera fix this long when the marker is "
                            "lost, before falling back to the default baseline "
                            "(default: 1 s)."
                        ))
    camera.add_argument("--default-baseline", type=float,
                        default=DEFAULT_BASELINE_M, metavar="M",
                        help=(
                            f"Head-to-pointer distance used when no camera fix is "
                            f"available, metres (default: {DEFAULT_BASELINE_M:g}). "
                            f"It is applied along the pointer's own beam. Set 0 "
                            f"to restore the co-located assumption."
                        ))

    placement = parser.add_argument_group("sound placement")
    placement.add_argument("--max-range", type=float, default=DEFAULT_MAX_RANGE_M,
                           metavar="M",
                           help=(
                               f"Head-to-hit distance at which the tone is silent, "
                               f"metres (default: {DEFAULT_MAX_RANGE_M:g}). Full "
                               f"volume at 0 m, decreasing linearly."
                           ))
    placement.add_argument("--full-scale", type=float, default=90.0, metavar="DEG",
                           help="Bearing at which the pan reaches a full side (default: 90).")
    placement.add_argument("--aim-axis", choices=("+x", "-x", "+y", "-y", "+z", "-z"),
                           default="+x",
                           help=(
                               "ToF beam axis in the pointer's body frame "
                               "(default: +x). Check by aiming at a known bearing."
                           ))
    placement.add_argument("--gate-button", action=argparse.BooleanOptionalAction,
                           default=True,
                           help="Silence the tone when btn=0 (default: gated).")

    align = parser.add_argument_group("alignment")
    align.add_argument("--align", choices=("prompt", "offset", "none"),
                       default="prompt",
                       help=(
                           "prompt (default) waits for Enter while the pointer is "
                           "aimed ahead; offset uses --align-offset; none assumes "
                           "the two world frames already agree."
                       ))
    align.add_argument("--align-offset", type=float, default=0.0, metavar="DEG",
                       help="Fixed yaw offset for --align offset (default: 0).")

    audio = parser.add_argument_group("audio")
    audio.add_argument("--audio", choices=("auto", "paplay", "sounddevice", "aplay", "null", "wav"),
                       default="auto",
                       help=(
                           "Output backend (default: auto). 'auto' prefers paplay, "
                           "which is required on a Raspberry Pi 5. 'null' renders "
                           "silently and prints the geometry."
                       ))
    audio.add_argument("--sink", default=None, metavar="NAME",
                       help="PipeWire/PulseAudio sink (default: the server default).")
    audio.add_argument("--record", metavar="PATH", default=None,
                       help="With --audio wav, write the rendered audio here.")
    audio.add_argument("--frequency", type=float, default=DEFAULT_FREQUENCY_HZ,
                       metavar="HZ",
                       help=f"Tone frequency (default: {DEFAULT_FREQUENCY_HZ:g} Hz).")
    audio.add_argument("--volume", type=float, default=DEFAULT_AMPLITUDE,
                       metavar="GAIN",
                       help=f"Peak amplitude (default: {DEFAULT_AMPLITUDE}).")
    audio.add_argument("--pulse-hz", type=float, default=0.0, metavar="HZ",
                       help="Gate the tone at this rate (default: 0, continuous).")
    audio.add_argument("--sample-rate", type=int, default=DEFAULT_SAMPLE_RATE)
    audio.add_argument("--block-size", type=int, default=DEFAULT_BLOCK_SIZE)

    output = parser.add_argument_group("reporting")
    output.add_argument("--quiet", action="store_true",
                        help="Do not print per-sample geometry.")
    view = parser.add_argument_group("debug view")
    view.add_argument("--viz", type=int, nargs="?", const=DEFAULT_VIZ_PORT,
                      default=None, metavar="PORT",
                      help=(
                          "Publish head-frame placement snapshots for the "
                          f"three.js view, and serve the page from 3d/ (default "
                          f"port when given without a value: {DEFAULT_VIZ_PORT}). "
                          "Omit to disable."
                      ))
    view.add_argument("--viz-root", default=None, metavar="DIR",
                      help=(
                          "Directory holding the 3d/ page. Defaults to the "
                          "repository's 3d/ directory when it exists; without "
                          "it only /state is served."
                      ))

    output.add_argument("--head-monitor", action="store_true",
                        help=(
                            "Print the head orientation only; no pointer sample, "
                            "placement or sound is needed. Useful for checking the "
                            "IMU before the pointer link is flashed."
                        ))
    output.add_argument("--print-hz", type=float, default=10.0,
                        help="Geometry print rate (default: 10 Hz).")
    output.add_argument("--duration", type=float, default=0.0, metavar="S",
                        help="Stop after this many seconds (default: 0, run until interrupted).")
    output.add_argument("--backends", action="store_true",
                        help="List the available audio backends and exit.")
    return parser


def _make_head_source(args: argparse.Namespace):
    """Create, calibrate and start the requested head source.

    Args:
        args: Parsed arguments.

    Returns:
        A started :class:`HeadImu`, a started :class:`SyntheticHead`, or ``None``
        when the head source is disabled.

    Raises:
        OSError: If the I2C bus or the part cannot be opened.
        RuntimeError: If the part's identity is wrong.
        ValueError: If the axis map is malformed.
    """
    if args.head_source == "none":
        return None
    if args.head_source == "synthetic":
        source = SyntheticHead()
        source.start()
        return source
    if args.head_source == "serial":
        return SerialHead(axis_map=parse_axis_map(args.head_axis_map))

    axis_map = parse_axis_map(args.head_axis_map)
    mpu = Mpu6050(
        bus_number=args.i2c_bus,
        address=args.i2c_address,
        axis_map=axis_map,
    )
    mpu.open()
    mpu.configure()
    imu = HeadImu(mpu, rate_hz=args.head_rate)
    print(
        f"head: {mpu.device} up; hold still for {args.head_calibration:g} s "
        f"while the gyro bias is measured",
        file=sys.stderr,
    )
    spread, bias = imu.calibrate(args.head_calibration)
    print(
        f"head: gyro bias {bias[0]:+.2f} {bias[1]:+.2f} {bias[2]:+.2f} deg/s, "
        f"worst axis spread {spread:.2f} deg/s",
        file=sys.stderr,
    )
    if spread > MAX_GYRO_SPREAD_DPS:
        print(
            f"head: WARNING the calibration window moved (spread {spread:.1f} > "
            f"{MAX_GYRO_SPREAD_DPS:g} deg/s); yaw will drift faster than usual",
            file=sys.stderr,
        )
    imu.start()
    return imu


def _make_pointer_source(args: argparse.Namespace):
    """Create the requested pointer stream.

    Args:
        args: Parsed arguments.

    Returns:
        A source with the ``readline``/``describe``/``close`` interface.

    Raises:
        FileNotFoundError: If the serial device does not exist.
        PermissionError: If the user cannot open it.
        OSError: If the port or UDP socket cannot be opened.
    """
    if args.pointer_source == "synthetic":
        return SyntheticPointer()
    return open_source(
        args.transport,
        serial_port=args.serial_port,
        baud=args.baud,
        port=args.port,
        host=args.bind,
    )


def _make_camera(args: argparse.Namespace) -> CameraTracker | None:
    """Create and start the camera tracker unless it was disabled.

    Args:
        args: Parsed arguments.

    Returns:
        A started tracker, or ``None`` when ``--no-camera`` was given.
    """
    if args.no_camera:
        return None
    tracker = CameraTracker(
        device=args.camera,
        width=args.camera_width,
        height=args.camera_height,
        marker_size_m=args.marker_size,
        marker_ids=tuple(args.marker_ids),
        cube_size_m=args.cube_size,
        dictionary_name=args.dictionary,
        calibration_path=args.calibration,
        assumed_hfov_deg=args.assumed_hfov,
        preview_port=args.preview_port,
    )
    tracker.start()
    return tracker


def _sample_from_row(row: P1Row | PointerRow,
                     legacy_filter: MahonyFilter,
                     last_t_ms: int | None) -> tuple[_PointerSample, int | None]:
    """Normalise a parsed row into the pipeline's pointer sample.

    Args:
        row: A ``P1`` row or a legacy raw-IMU row.
        legacy_filter: Mahony filter used only for the legacy schema, which has
            no quaternion of its own.
        last_t_ms: Previous legacy timestamp, or ``None``.

    Returns:
        ``(sample, new_last_t_ms)``.
    """
    accel = None
    if None not in (row.ax_g, row.ay_g, row.az_g):
        accel = np.array([row.ax_g, row.ay_g, row.az_g], dtype=float)
    gyro = None
    if None not in (row.gx_dps, row.gy_dps, row.gz_dps):
        gyro = np.array([row.gx_dps, row.gy_dps, row.gz_dps], dtype=float)

    if isinstance(row, P1Row):
        return (
            _PointerSample(
                quaternion=row.quaternion,
                range_m=row.usable_range_m,
                btn=row.btn,
                boot=row.boot,
                imu_fresh=row.imu_fresh,
                tof_fresh=row.tof_fresh,
                schema="p1",
                source=row.source or "p1",
                accel_g=accel,
                gyro_dps=gyro,
                temperature_c=row.temp_c,
                range_status=row.range_status,
                range_age_ms=row.range_age_ms,
                calibrated=row.calibrated,
                firmware_flags=row.flags,
            ),
            last_t_ms,
        )

    dt_s = 0.0
    if last_t_ms is not None:
        delta = row.t_ms - last_t_ms
        if 0 <= delta <= LEGACY_GAP_MS:
            dt_s = delta / 1000.0
        else:
            legacy_filter.reset()
    if row.imu_ok and None not in (row.ax_g, row.ay_g, row.az_g,
                                   row.gx_dps, row.gy_dps, row.gz_dps):
        legacy_filter.update(
            np.array([row.gx_dps, row.gy_dps, row.gz_dps], dtype=float),
            np.array([row.ax_g, row.ay_g, row.az_g], dtype=float),
            dt_s,
        )
    range_m = (row.range_mm / 1000.0
               if row.tof_ok and row.range_mm is not None else None)
    return (
        _PointerSample(
            quaternion=legacy_filter.quaternion,
            range_m=range_m,
            btn=row.btn,
            boot=0,
            imu_fresh=row.imu_ok,
            tof_fresh=row.tof_ok,
            schema="legacy",
            source="legacy",
            accel_g=accel,
            gyro_dps=gyro,
            temperature_c=row.temp_c,
            range_status=row.status,
        ),
        row.t_ms,
    )


def format_state(index: int, head_euler: tuple[float, float, float] | None,
                 sample: _PointerSample | None, placement,
                 spatial: SpatialState, baseline: str, aligned: bool) -> str:
    """Render one line of the geometry that fed the sound.

    Args:
        index: Rendered sample index.
        head_euler: Head ``(roll, pitch, yaw)`` in degrees, or ``None``.
        sample: The pointer sample, or ``None`` before the first row.
        placement: The placement result, carrying the geometric bearing and
            distance.
        spatial: The parameters actually sent to the renderer, after button
            gating. Its gain and pan are the applied values, so a muted row
            prints zero rather than the geometry it would have had.
        baseline: Baseline provenance string.
        aligned: Whether the yaw alignment is valid.

    Returns:
        A single line naming the head, pointer, hit, gain, pan and provenance.
    """
    head_text = ("none" if head_euler is None
                 else f"r{head_euler[0]:+06.1f} p{head_euler[1]:+06.1f} "
                      f"y{head_euler[2]:+07.1f}")
    if sample is None:
        pointer_text = "waiting"
    else:
        pointer_text = (f"yaw={quat_to_euler_deg(sample.quaternion)[2]:+07.1f} "
                        f"rng={'nan' if sample.range_m is None else f'{sample.range_m:.2f}'}")
    distance = " nan" if placement.distance_m is None else f"{placement.distance_m:5.2f}"
    return (
        f"[{index:5d}] head({head_text}) ptr({pointer_text}) "
        f"hit(az={placement.azimuth_deg:+07.1f} el={placement.elevation_deg:+06.1f} "
        f"dist={distance}) gain={spatial.gain:5.3f} pan={spatial.pan:+5.2f} "
        f"L={spatial.left_gain:5.3f} R={spatial.right_gain:5.3f} "
        f"base={baseline} align={1 if aligned else 0} btn={sample.btn if sample else 0}"
    )


def main(argv: list[str] | None = None) -> int:
    """Run the head-relative tone pipeline.

    Args:
        argv: Argument list, or ``None`` to read ``sys.argv``.

    Returns:
        ``0`` on a clean stop (including ``--duration``), ``2`` on a
        configuration or device failure, ``130`` on interrupt.
    """
    args = build_parser().parse_args(argv)

    if args.backends:
        for name, usable in available_backends().items():
            print(f"{name:12s} {'available' if usable else 'unusable'}")
        return 0

    try:
        from .renderer import ToneRenderer
        renderer = ToneRenderer(
            sample_rate=args.sample_rate,
            frequency_hz=args.frequency,
            amplitude=args.volume,
            pulse_hz=args.pulse_hz,
        )
    except ValueError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2

    if args.max_range <= 0 or args.full_scale <= 0:
        print("error: --max-range and --full-scale must be positive", file=sys.stderr)
        return 2
    if args.baseline_hold < 0:
        print("error: --baseline-hold must be non-negative", file=sys.stderr)
        return 2
    if args.default_baseline < 0:
        print("error: --default-baseline must be non-negative", file=sys.stderr)
        return 2
    if args.preview_port < 0 or args.preview_port > 65535:
        print("error: --preview-port must be in 0..65535", file=sys.stderr)
        return 2
    if args.viz is not None and not 1 <= args.viz <= 65535:
        print("error: --viz must be in 1..65535", file=sys.stderr)
        return 2
    if not 0.0 < args.assumed_hfov < 180.0:
        print("error: --assumed-hfov must be between 0 and 180 degrees",
              file=sys.stderr)
        return 2
    if args.marker_size <= 0:
        print("error: --marker-size must be positive", file=sys.stderr)
        return 2
    if args.camera_width <= 0 or args.camera_height <= 0:
        print("error: --camera-width and --camera-height must be positive",
              file=sys.stderr)
        return 2

    if args.head_source == "serial" and (
            args.pointer_source != "serial" or args.transport != "serial"):
        print(
            "error: --head-source serial reads H1 lines from the bridge on USB, "
            "so it needs --pointer-source serial and --transport serial",
            file=sys.stderr,
        )
        return 2

    try:
        head = _make_head_source(args)
    except (OSError, RuntimeError, ValueError, ImportError) as exc:
        print(f"error: head IMU: {exc}", file=sys.stderr)
        if isinstance(exc, ImportError):
            print(
                "  the head driver needs smbus2: pip install -r requirements.txt",
                file=sys.stderr,
            )
        print(
            "  enable I2C with: sudo raspi-config nonint do_i2c 0   (then reboot)\n"
            "  check with:       ls /dev/i2c-*   and   i2cdetect -y 1\n"
            "  no head yet?      --head-source synthetic   or   --head-source none",
            file=sys.stderr,
        )
        return 2

    try:
        source = _make_pointer_source(args)
    except FileNotFoundError:
        print(f"error: {describe_missing_port(args.serial_port)}", file=sys.stderr)
        if head is not None:
            head.close()
        return 2
    except PermissionError:
        print(
            f"error: permission denied opening {args.serial_port}. Add the user "
            f"to 'dialout' and log in again.",
            file=sys.stderr,
        )
        if head is not None:
            head.close()
        return 2
    except OSError as exc:
        print(f"error: {exc}", file=sys.stderr)
        if head is not None:
            head.close()
        return 2

    camera = _make_camera(args)
    if args.transport == "udp":
        warn_udp_is_not_the_link()

    viz = None
    if args.viz is not None:
        try:
            viz = VizServer(port=args.viz,
                            root=args.viz_root or _default_viz_root())
        except OSError as exc:
            print(f"error: debug view on port {args.viz}: {exc}", file=sys.stderr)
            source.close()
            if head is not None:
                head.close()
            if camera is not None:
                camera.stop()
            return 2

    try:
        sink = make_sink(args.audio, renderer, block_size=args.block_size,
                         wav_path=args.record, pulse_sink=args.sink)
    except (ValueError, RuntimeError, OSError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        source.close()
        if head is not None:
            head.close()
        if camera is not None:
            camera.stop()
        if viz is not None:
            viz.close()
        return 2

    aim_axis = {
        "+x": np.array([1.0, 0.0, 0.0]),
        "-x": np.array([-1.0, 0.0, 0.0]),
        "+y": np.array([0.0, 1.0, 0.0]),
        "-y": np.array([0.0, -1.0, 0.0]),
        "+z": np.array([0.0, 0.0, 1.0]),
        "-z": np.array([0.0, 0.0, -1.0]),
    }[args.aim_axis]
    camera_rotation = camera_to_head_matrix(*args.camera_mount)
    camera_offset = np.array(args.camera_offset, dtype=float)

    tracker = None
    if head is not None and not args.head_monitor:
        tracker = RelativeMotion()
        print(
            "tracking: IMUs provide relative pose through tag occlusion; fresh "
            "camera cube poses re-anchor position and directly set raygun aim",
            file=sys.stderr,
        )

    silence = SpatialState(0.0, 0.0, 0.0, 0.0, None)
    renderer.set_target(silence)

    print(f"pointer: {source.describe()}", file=sys.stderr)
    if head is None:
        print("head: disabled; the pointer's world frame is the head frame",
              file=sys.stderr)
    elif isinstance(head, (SyntheticHead, SerialHead)):
        print(f"head: {head.describe()}", file=sys.stderr)
    else:
        print(f"head: {head.mpu.device} at {head.rate_hz:g} Hz", file=sys.stderr)
    if camera is None:
        if args.default_baseline > 0:
            print(f"camera: disabled; baseline default "
                  f"{args.default_baseline:g} m along the beam", file=sys.stderr)
        else:
            print("camera: disabled; baseline assumed zero", file=sys.stderr)
    else:
        print(f"camera: {camera.describe()}", file=sys.stderr)
        if camera.preview is not None:
            print(f"preview: {camera.preview.url(socket.gethostname())}",
                  file=sys.stderr)
    print(
        f"placement: max range {args.max_range:g} m, aim axis {args.aim_axis}, "
        f"default baseline {args.default_baseline:g} m, "
        f"tone {args.frequency:g} Hz at {args.volume:g}",
        file=sys.stderr,
    )
    if viz is not None:
        print(f"debug view: http://<this host>:{viz.port}/  (state: /state)",
              file=sys.stderr)
        if viz.root is None:
            print("debug view: no 3d/ page beside the compute unit; open "
                  "3d/index.html from the repository and point it here",
                  file=sys.stderr)

    if args.head_monitor:
        yaw_offset = 0.0
        aligned = True
        print("alignment: not needed in --head-monitor mode", file=sys.stderr)
    elif args.align == "offset":
        yaw_offset = math.radians(args.align_offset)
        aligned = True
        print(f"alignment: fixed offset {args.align_offset:+.1f} deg", file=sys.stderr)
    elif args.align == "none":
        yaw_offset = 0.0
        aligned = True
        print("alignment: none; the world frames are assumed to agree", file=sys.stderr)
    else:
        yaw_offset = 0.0
        aligned = False
        if not sys.stdin.isatty():
            print(
                "alignment: no terminal is available; output remains muted until "
                "a calibrated offset is supplied with --align offset DEG.",
                file=sys.stderr,
            )
        else:
            print(
                "alignment: point the pointer straight ahead along your gaze, "
                "then press Enter. Type 'a' + Enter to re-align, 'q' to quit.",
                file=sys.stderr,
            )
    commands = (_StdinCommands()
                if sys.stdin.isatty() and not args.head_monitor else None)
    if commands is not None:
        commands.start()

    legacy_filter = MahonyFilter()
    last_legacy_t_ms: int | None = None
    sample: _PointerSample | None = None
    last_row_at: float | None = None
    rows = 0
    head_rows = 0
    skipped = 0
    rendered = 0
    bridge_packets: int | None = None
    bridge_rssi: int | None = None
    tracked_state = None
    last_tracked_head: float | None = None
    last_camera_fix_timestamp: float | None = None
    last_camera_alignment_timestamp: float | None = None
    print("---", file=sys.stderr)
    sink.start()

    started = time.monotonic()
    last_print = 0.0
    last_align_notice = time.monotonic()
    try:
        while True:
            now = time.monotonic()
            if args.duration > 0 and now - started >= args.duration:
                break
            if commands is not None and commands.quit_requested:
                break

            record = source.readline(0.02)
            if record is not None:
                line, _origin = record
                stripped = line.lstrip()
                if stripped.startswith("#"):
                    if "head" in stripped:
                        print(f"bridge: {stripped}", file=sys.stderr)
                    match = _BRIDGE_STATUS.search(line)
                    if match is not None:
                        bridge_packets = int(match.group("packets"))
                        bridge_rssi = int(match.group("rssi"))
                else:
                    try:
                        row = parse_any(line)
                    except ValueError:
                        skipped += 1
                    else:
                        if isinstance(row, H1Row):
                            head_rows += 1
                            if isinstance(head, SerialHead):
                                head.feed(row)
                        else:
                            rows += 1
                            previous_boot = (sample.boot
                                             if sample is not None else None)
                            sample, last_legacy_t_ms = _sample_from_row(
                                row, legacy_filter, last_legacy_t_ms
                            )
                            last_row_at = time.monotonic()
                            if tracker is not None and sample.accel_g is not None:
                                tracker.on_pointer(sample.quaternion,
                                                   sample.accel_g, last_row_at)
                            pointer_rebooted = (
                                sample.schema == "p1"
                                and previous_boot is not None
                                and sample.boot != previous_boot
                            )
                            if pointer_rebooted:
                                last_camera_alignment_timestamp = None
                            if (args.align == "prompt" and aligned
                                    and pointer_rebooted):
                                aligned = False
                                print(
                                    f"alignment: pointer rebooted (boot "
                                    f"{previous_boot} -> {sample.boot}); point "
                                    f"ahead and press Enter again",
                                    file=sys.stderr,
                                )

            head_sample = head.latest() if head is not None else None
            head_fresh = (head_sample is not None
                          and head_sample.age_s <= HEAD_STALE_S
                          and head_sample.valid)
            if head is None:
                head_quat = _IDENTITY
            elif head_fresh:
                head_quat = head_sample.quaternion
            else:
                head_quat = None

            # Not reset each pass: pointer rows and head rows interleave on one
            # stream, and publishing on a pointer row must carry the tracker's
            # last state rather than blanking it between head samples.
            if (tracker is not None and head_fresh and head_sample is not None
                    and head_sample.timestamp != last_tracked_head):
                last_tracked_head = head_sample.timestamp
                tracked_state = tracker.on_head(head_sample, yaw_offset)

            if args.head_monitor:
                if (head_fresh and now - last_print
                        >= 1.0 / max(args.print_hz, 0.1)):
                    last_print = now
                    roll, pitch, yaw = head_sample.euler_deg
                    print(
                        f"[{rendered:5d}] head(r{roll:+07.2f} "
                        f"p{pitch:+07.2f} y{yaw:+08.2f}) "
                        f"age={head_sample.age_s * 1000:5.1f}ms"
                    )
                    rendered += 1
                if viz is not None:
                    viz.publish(build_state(
                        elapsed_s=now - started,
                        aligned=True,
                        muted=True,
                        head_euler_deg=(head_sample.euler_deg
                                        if head_fresh else None),
                        head_fresh=head_fresh,
                        head_source=args.head_source,
                        head_age_s=(head_sample.age_s
                                    if head_sample is not None else None),
                        pointer_matrix=None,
                        range_m=None,
                        button=None,
                        placement=None,
                        audio_gain=0.0,
                        audio_pan=0.0,
                        camera_distance_m=None,
                        camera_age_s=None,
                        max_range_m=args.max_range,
                        full_scale_deg=args.full_scale,
                        tracked=None,
                        mock=(args.pointer_source == "synthetic" or args.head_source == "synthetic"),
                    ))
                continue

            if commands is not None and commands.align_requested:
                commands.clear_align()
                if sample is None or head_quat is None:
                    print("alignment: waiting for pointer and head data",
                          file=sys.stderr)
                else:
                    try:
                        yaw_offset = compute_yaw_offset(
                            sample.quaternion, aim_axis, head_quat
                        )
                    except ValueError as exc:
                        print(f"alignment: {exc}", file=sys.stderr)
                    else:
                        aligned = True
                        print(
                            f"alignment: yaw offset "
                            f"{math.degrees(yaw_offset):+.1f} deg",
                            file=sys.stderr,
                        )

            stale = (last_row_at is None
                     or time.monotonic() - last_row_at > POINTER_STALE_S)
            camera_fix, camera_age = (camera.latest()
                                      if camera is not None else (None, None))
            camera_orientation_fresh = (
                camera_fix is not None and camera_age is not None
                and camera_age <= CAMERA_FRESH_S
            )
            camera_rotation_head = (
                camera_rotation @ camera_fix.rotation
                if camera_fix is not None else None
            )
            if (camera_orientation_fresh and camera_fix is not None
                    and sample is not None and not stale):
                aligned = True
                if (sample.imu_fresh and head_quat is not None
                        and camera_fix.timestamp != last_camera_alignment_timestamp):
                    try:
                        yaw_offset = compute_camera_yaw_offset(
                            sample.quaternion, head_quat, camera_rotation_head
                        )
                    except ValueError:
                        pass
                    else:
                        last_camera_alignment_timestamp = camera_fix.timestamp
            visual_beam_head = (
                camera_rotation_head @ aim_axis
                if camera_orientation_fresh and camera_rotation_head is not None
                else None
            )
            usable = (aligned and not stale and sample is not None
                      and (head_quat is not None or camera_orientation_fresh))

            if not usable:
                renderer.set_target(silence)
                camera_fix, camera_age = (camera.latest()
                                          if camera is not None else (None, None))
                camera_position_head = (
                    marker_to_head(camera_fix.translation_m, camera_rotation, camera_offset)
                    if camera_fix is not None else None
                )
                if (camera_position_head is not None and camera_age is not None
                        and camera_age <= args.baseline_hold and tracker is not None
                        and head_quat is not None and camera_fix is not None
                        and camera_fix.timestamp != last_camera_fix_timestamp):
                    tracked_state = tracker.correct_position(
                        camera_position_head, head_quat,
                        pointer_stale=sample is None or stale,
                    )
                    last_camera_fix_timestamp = camera_fix.timestamp
                if viz is not None:
                    viz.publish(build_state(
                        elapsed_s=now - started,
                        aligned=aligned,
                        muted=True,
                        head_euler_deg=(head_sample.euler_deg
                                        if head_fresh and head_sample is not None
                                        else None),
                        head_fresh=head_fresh,
                        head_source=args.head_source,
                        head_age_s=(head_sample.age_s
                                    if head_sample is not None else None),
                        pointer_inertial_matrix=(quat_to_matrix(sample.quaternion)
                                                 if sample is not None else None),
                        pointer_matrix=(pointer_head_matrix(
                            sample.quaternion, head_quat, yaw_offset)
                            if sample is not None and head_quat is not None
                            else None),
                        range_m=sample.range_m if sample is not None else None,
                        button=sample.btn if sample is not None else None,
                        pointer_schema=(sample.schema if sample is not None else None),
                        pointer_source=(sample.source if sample is not None else None),
                        pointer_imu_fresh=(sample.imu_fresh if sample is not None else None),
                        pointer_tof_fresh=(sample.tof_fresh if sample is not None else None),
                        pointer_age_s=(max(0.0, now - last_row_at)
                                       if last_row_at is not None else None),
                        pointer_accel_g=(sample.accel_g if sample is not None else None),
                        pointer_gyro_dps=(sample.gyro_dps if sample is not None else None),
                        pointer_temperature_c=(sample.temperature_c if sample is not None else None),
                        pointer_range_status=(sample.range_status if sample is not None else None),
                        pointer_range_age_ms=(sample.range_age_ms if sample is not None else None),
                        pointer_calibrated=(sample.calibrated if sample is not None else None),
                        pointer_flags=(sample.firmware_flags if sample is not None else None),
                        placement=None,
                        audio_gain=0.0,
                        audio_pan=0.0,
                        camera_distance_m=(float(np.linalg.norm(camera_fix.translation_m))
                                           if camera_fix is not None else None),
                        camera_age_s=camera_age if camera_fix is not None else None,
                        camera_position_head_m=camera_position_head,
                        camera_marker_ids=(camera_fix.marker_ids if camera_fix is not None else ()),
                        camera_position_fresh=(camera_age is not None
                                               and camera_age <= CAMERA_FRESH_S),
                        camera_rotation_head=(camera_rotation @ camera_fix.rotation
                                              if camera_fix is not None else None),
                        camera_frame_count=(camera.frames if camera is not None else None),
                        camera_detection_count=(camera.detections if camera is not None else None),
                        camera_reprojection_error_px=(
                            camera_fix.reprojection_error_px if camera_fix is not None else None
                        ),
                        camera_calibration_source=(
                            camera.calibration_source if camera is not None else None
                        ),
                        camera_dictionary_name=(camera.dictionary_name
                                                if camera is not None else None),
                        camera_target_marker_ids=(camera.marker_ids
                                                  if camera is not None else ()),
                        camera_marker_size_m=(camera.marker_size_m
                                              if camera is not None else None),
                        camera_cube_size_m=(camera.cube_size_m
                                            if camera is not None else None),
                        camera_read_failures=(camera.read_failures if camera is not None else None),
                        camera_frame_size_px=(camera.frame_size_px if camera is not None else None),
                        camera_read_ms=(camera.last_read_ms if camera is not None else None),
                        camera_detection_ms=(camera.last_detection_ms if camera is not None else None),
                        max_range_m=args.max_range,
                        full_scale_deg=args.full_scale,
                        tracked=tracked_state,
                        mock=(args.pointer_source == "synthetic" or args.head_source == "synthetic"),
                    ))
                if now - last_align_notice > 2.0:
                    last_align_notice = now
                    if not aligned:
                        message = ("waiting for alignment: point the pointer "
                                   "straight ahead and press Enter")
                    elif head is not None and head_quat is None:
                        message = "head IMU has no fresh sample; sound muted"
                    elif stale:
                        message = "no pointer rows; sound muted"
                    else:
                        message = "sound muted"
                    print(message, file=sys.stderr)
            else:
                fix, age = camera_fix, camera_age
                baseline = "default" if args.default_baseline > 0 else "assumed"
                pointer_position = None
                if camera is not None:
                    if (fix is not None and age is not None
                            and age <= args.baseline_hold):
                        pointer_position = marker_to_head(
                            fix.translation_m, camera_rotation, camera_offset
                        )
                        baseline = "camera" if age <= CAMERA_FRESH_S else "hold"
                        if (tracker is not None and head_quat is not None
                                and fix.timestamp != last_camera_fix_timestamp):
                            tracked_state = tracker.correct_position(
                                pointer_position, head_quat, pointer_stale=stale,
                            )
                            last_camera_fix_timestamp = fix.timestamp

                placement = place(
                    pointer_quat=sample.quaternion,
                    aim_axis=aim_axis,
                    range_m=sample.range_m,
                    head_quat=head_quat if head_quat is not None else _IDENTITY,
                    yaw_offset_rad=yaw_offset,
                    beam_direction_head=visual_beam_head,
                    pointer_position_head_m=pointer_position,
                    default_baseline_m=args.default_baseline,
                    max_range_m=args.max_range,
                    full_scale_deg=args.full_scale,
                    baseline=baseline,
                )
                spatial = placement.to_spatial()
                if args.gate_button and sample.btn == 0:
                    spatial = SpatialState(
                        0.0, 0.0, placement.azimuth_deg,
                        placement.elevation_deg, placement.distance_m,
                    )
                renderer.set_target(spatial)

                if viz is not None:
                    viz.publish(build_state(
                        elapsed_s=now - started,
                        aligned=aligned,
                        muted=spatial.gain == 0.0,
                        head_euler_deg=(head_sample.euler_deg
                                        if head_sample is not None else None),
                        head_fresh=head_fresh,
                        head_source=args.head_source,
                        head_age_s=(head_sample.age_s
                                    if head_sample is not None else None),
                        pointer_inertial_matrix=quat_to_matrix(sample.quaternion),
                        pointer_matrix=(
                            camera_rotation_head if camera_orientation_fresh
                            else pointer_head_matrix(
                                sample.quaternion, head_quat, yaw_offset)
                            if head_quat is not None else None
                        ),
                        range_m=sample.range_m,
                        button=sample.btn,
                        pointer_schema=sample.schema,
                        pointer_source=sample.source,
                        pointer_imu_fresh=sample.imu_fresh,
                        pointer_tof_fresh=sample.tof_fresh,
                        pointer_age_s=(max(0.0, now - last_row_at)
                                       if last_row_at is not None else None),
                        pointer_accel_g=(sample.accel_g
                                         if sample is not None else None),
                        pointer_gyro_dps=(sample.gyro_dps
                                          if sample is not None else None),
                        pointer_temperature_c=(sample.temperature_c
                                               if sample is not None else None),
                        pointer_range_status=(sample.range_status
                                              if sample is not None else None),
                        pointer_range_age_ms=(sample.range_age_ms
                                              if sample is not None else None),
                        pointer_calibrated=sample.calibrated,
                        pointer_flags=sample.firmware_flags,
                        placement=placement,
                        audio_gain=spatial.gain,
                        audio_pan=spatial.pan,
                        camera_distance_m=(
                            float(np.linalg.norm(fix.translation_m))
                            if fix is not None else None),
                        camera_age_s=age if fix is not None else None,
                        camera_position_head_m=(
                            marker_to_head(fix.translation_m, camera_rotation, camera_offset)
                            if fix is not None else None),
                        camera_marker_ids=fix.marker_ids if fix is not None else (),
                        camera_position_fresh=(age is not None and age <= CAMERA_FRESH_S),
                        camera_rotation_head=(camera_rotation_head
                                              if fix is not None else None),
                        camera_frame_count=(camera.frames if camera is not None else None),
                        camera_detection_count=(camera.detections if camera is not None else None),
                        camera_reprojection_error_px=(
                            fix.reprojection_error_px if fix is not None else None
                        ),
                        camera_calibration_source=(
                            camera.calibration_source if camera is not None else None
                        ),
                        camera_dictionary_name=(camera.dictionary_name
                                                if camera is not None else None),
                        camera_target_marker_ids=(camera.marker_ids
                                                  if camera is not None else ()),
                        camera_marker_size_m=(camera.marker_size_m
                                              if camera is not None else None),
                        camera_cube_size_m=(camera.cube_size_m
                                            if camera is not None else None),
                        camera_read_failures=(camera.read_failures if camera is not None else None),
                        camera_frame_size_px=(camera.frame_size_px if camera is not None else None),
                        camera_read_ms=(camera.last_read_ms if camera is not None else None),
                        camera_detection_ms=(camera.last_detection_ms if camera is not None else None),
                        max_range_m=args.max_range,
                        full_scale_deg=args.full_scale,
                        tracked=tracked_state,
                        mock=(args.pointer_source == "synthetic" or args.head_source == "synthetic"),
                    ))

                if (not args.quiet
                        and now - last_print >= 1.0 / max(args.print_hz, 0.1)):
                    last_print = now
                    head_euler = (head_sample.euler_deg
                                  if head_sample is not None else None)
                    print(format_state(rendered, head_euler, sample, placement,
                                       spatial, baseline, aligned))
                    rendered += 1
    except KeyboardInterrupt:
        print("\ninterrupted", file=sys.stderr)
        return_code = 130
    else:
        return_code = 0
    finally:
        renderer.set_target(silence)
        time.sleep(0.05)
        sink.stop()
        sink.close()
        source.close()
        if head is not None:
            head.close()
        if camera is not None:
            camera.stop()
        if viz is not None:
            viz.close()

    elapsed = time.monotonic() - started
    print(f"--- {rows} pointer rows, {head_rows} head rows, {skipped} skipped, "
          f"{rendered} printed, {sink.frames_rendered / args.sample_rate:.1f}s "
          f"of audio in {elapsed:.1f}s")
    if bridge_packets is not None:
        print(f"--- bridge packets={bridge_packets} rssi={bridge_rssi} dBm")
    if camera is not None:
        print(f"--- camera frames={camera.frames} detections={camera.detections} "
              f"reopens={camera.reopen_count}")
    return return_code
