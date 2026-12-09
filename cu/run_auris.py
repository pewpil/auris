#!/usr/bin/env python3
"""Start the Auris sensor, fusion, and audio pipeline from one Pi entry point.

Purpose: Select the deployed pointer and head inputs, run the existing processing
pipeline, and optionally publish read-only telemetry for a separate dashboard.
Inputs: Optional serial device, baud rate, audio backend, alignment, and telemetry
port from command-line options; measurements use metres, degrees, and seconds.
Outputs: Headphone audio and terminal status; optional HTTP /state and /health.
"""

from __future__ import annotations

import argparse
import os
from pathlib import Path
from typing import Sequence

from audition.cli import main as run_pipeline


DEFAULT_SERIAL_PORT = (
    "/dev/serial/by-id/usb-Silicon_Labs_CP2102_USB_to_UART_Bridge_Controller_0001-if00-port0"
)
TELEMETRY_ONLY_ROOT = Path(__file__).resolve().parent / ".telemetry-only-root"


def build_parser() -> argparse.ArgumentParser:
    """Create the Pi launch options for the sensor-only Auris runtime.

    Returns:
        An argument parser for serial input, alignment, audio output, and
        optional telemetry settings.
    """
    parser = argparse.ArgumentParser(
        description="Run Auris pointer/head sensors, fusion, and headphone audio."
    )
    parser.add_argument(
        "--serial-port",
        default=os.environ.get("AURIS_SERIAL_PORT", DEFAULT_SERIAL_PORT),
        metavar="DEV",
        help="USB serial device carrying pointer and optional H1 rows.",
    )
    parser.add_argument(
        "--baud",
        type=int,
        default=int(os.environ.get("AURIS_BAUD", "115200")),
        help="Serial line rate in baud; the current pointer debug stream uses 115200.",
    )
    parser.add_argument(
        "--audio",
        choices=("auto", "paplay", "aplay", "null"),
        default=os.environ.get("AURIS_AUDIO", "auto"),
        help="Headphone output backend; auto selects an available Pi audio backend.",
    )
    parser.add_argument(
        "--align",
        choices=("prompt", "offset", "none"),
        default="prompt",
        help="Align pointer and head yaw interactively, use an offset, or assume shared yaw.",
    )
    parser.add_argument(
        "--align-offset",
        type=float,
        default=float(os.environ.get("AURIS_ALIGN_OFFSET_DEG", "0")),
        metavar="DEG",
        help="Pointer-to-head yaw offset in degrees when --align offset is selected.",
    )
    parser.add_argument(
        "--verbose",
        action="store_true",
        help="Print per-sample geometry to the terminal or service journal.",
    )
    parser.add_argument(
        "--telemetry-port",
        nargs="?",
        const=8081,
        default=None,
        type=int,
        metavar="PORT",
        help="Optionally publish read-only /state and /health on all interfaces (default port 8081).",
    )
    return parser


def main(argv: Sequence[str] | None = None) -> int:
    """Launch the real sensor pipeline with optional JSON telemetry.

    Args:
        argv: Optional command-line arguments; ``None`` reads the process
            arguments.

    Returns:
        The compute-unit pipeline's exit code.

    Raises:
        SystemExit: If options are invalid or the telemetry port is out of range.
    """
    parser = build_parser()
    arguments = parser.parse_args(argv)
    if arguments.baud <= 0:
        parser.error("--baud must be a positive integer")
    if arguments.telemetry_port is not None and not 1 <= arguments.telemetry_port <= 65535:
        parser.error("--telemetry-port must be between 1 and 65535")
    pipeline_arguments = [
        "--pointer-source", "serial",
        "--serial-port", arguments.serial_port,
        "--head-source", "serial",
        "--baud", str(arguments.baud),
        "--no-camera",
        "--audio", arguments.audio,
        "--align", arguments.align,
        "--align-offset", str(arguments.align_offset),
    ]
    if not arguments.verbose:
        pipeline_arguments.append("--quiet")
    if arguments.telemetry_port is not None:
        pipeline_arguments.extend([
            "--viz", str(arguments.telemetry_port),
            "--viz-root", str(TELEMETRY_ONLY_ROOT),
        ])
    return run_pipeline(pipeline_arguments)


if __name__ == "__main__":
    raise SystemExit(main())
