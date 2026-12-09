"""Command-line receiver for the pointer's sample stream.

Run this on the compute unit to watch what the pointer sends. The default
transport is the USB serial link from the compute unit's ESP-NOW bridge: the
pointer and the bridge are the only two radios in the path, with no access point,
router or IP address involved.

The deployed pointer sends the versioned ``P1`` CSV over ESP-NOW; the bridge
forwards each payload verbatim onto USB. The older bring-up sketch's tab-separated
Wi-Fi UDP row is also accepted, and ``udp`` remains available for comparison only
— it routes through an access point, a third device, and does not satisfy the
project's design.

This program groups output by button state: pressing starts a burst, releasing
prints a summary of it. Rows that arrive between presses are still shown unless
``--quiet`` is given.

Examples:
    Watch the bridge::

        python -m pointer_link --baud 460800

    Print raw lines exactly as received, for protocol-level debugging::

        python -m pointer_link --raw

    Verify the link in a script: stop after 20 rows or 5 s of silence::

        python -m pointer_link --count 20 --idle-timeout 5

    Compare against the Wi-Fi broadcast (not the project's link)::

        python -m pointer_link --transport udp
"""

from __future__ import annotations

import argparse
import sys
import time

from .receiver import H1Row, LINK_PORT, P1Row, PointerRow, parse_any
from .sources import (
    DEFAULT_BAUD,
    describe_missing_port,
    open_source,
    warn_udp_is_not_the_link,
)

__all__ = ["main", "build_parser", "format_row", "format_summary"]


def build_parser() -> argparse.ArgumentParser:
    """Construct the command-line argument parser.

    Returns:
        A configured parser exposing the transport, output, and stopping options.
    """
    parser = argparse.ArgumentParser(
        prog="python -m pointer_link",
        description=(
            "Read the pointer's sensor stream and print what arrives. The default "
            "is the USB serial link from the compute unit's ESP-NOW bridge."
        ),
    )

    link = parser.add_argument_group("link")
    link.add_argument("--transport", choices=("serial", "udp"), default="serial",
                      help=(
                          "serial (default) is the wired link between the two "
                          "boards. udp is the Wi-Fi broadcast, which needs an "
                          "access point and is not the project's link."
                      ))
    link.add_argument("--serial-port", default="/dev/ttyUSB0", metavar="DEV",
                      help="Serial device for the pointer (default: /dev/ttyUSB0).")
    link.add_argument("--baud", type=int, default=DEFAULT_BAUD,
                      help=f"Serial line rate (default: {DEFAULT_BAUD}). Must match "
                           f"the firmware's Serial.begin value.")
    link.add_argument("--port", type=int, default=LINK_PORT,
                      help=f"UDP port, udp transport only (default: {LINK_PORT}).")
    link.add_argument("--bind", default="0.0.0.0",
                      help="UDP bind address, udp transport only (default: 0.0.0.0).")

    output = parser.add_argument_group("output")
    output.add_argument("--raw", action="store_true",
                        help="Print each record exactly as received, undecoded.")
    output.add_argument("--count", type=int, default=0,
                        help="Stop after this many rows (default: 0, run until interrupted).")
    output.add_argument("--idle-timeout", type=float, default=0.0, metavar="SEC",
                        help=(
                            "Exit after this many seconds with no data "
                            "(default: 0, wait forever). Useful for scripted checks."
                        ))
    output.add_argument("--quiet", action="store_true",
                        help="Print only the per-press summaries, not every row.")
    output.add_argument("--show-noise", action="store_true",
                        help="Also print the firmware's diagnostic lines, which are "
                             "skipped by default.")
    return parser


def _axes3(a: float | None, b: float | None, c: float | None) -> str:
    """Render three optional values as a fixed-width parenthesised triple.

    Args:
        a: First component, or ``None``.
        b: Second component, or ``None``.
        c: Third component, or ``None``.

    Returns:
        A string such as ``(+0.012, -0.003, +1.002)``, with ``nan`` substituted
        for any missing component so the column keeps its width and a gap stays
        visible.
    """
    def one(value: float | None) -> str:
        return "  nan " if value is None else f"{value:+.3f}"
    return f"({one(a)}, {one(b)}, {one(c)})"


def _as_pointer_row(row: P1Row | PointerRow) -> PointerRow:
    """Normalise either schema to the legacy row the formatter understands.

    The ``P1`` row is richer (quaternion, sequence, boot id, calibrated rates),
    but this diagnostic program only needs the sensor health, range and button.
    Mapping it onto :class:`PointerRow` keeps one formatting path and one press
    summary instead of duplicating both.

    Args:
        row: A decoded ``P1`` row or a legacy row.

    Returns:
        A :class:`PointerRow` carrying the same health and range fields. ``t_ms``
        is derived from the monotonic microsecond timestamp; sequence and boot
        id are not part of this view.
    """
    if isinstance(row, PointerRow):
        return row
    return PointerRow(
        t_ms=row.t_us // 1000,
        btn=row.btn,
        ax_g=row.ax_g,
        ay_g=row.ay_g,
        az_g=row.az_g,
        gx_dps=row.gx_dps,
        gy_dps=row.gy_dps,
        gz_dps=row.gz_dps,
        temp_c=row.temp_c,
        imu="ok" if row.imu_fresh else "stale",
        range_mm=row.range_mm,
        status=row.range_status,
        sig_mcps=None,
        amb_mcps=None,
        tof="ok" if row.tof_fresh else "stale",
    )


def format_row(row, index: int, elapsed: float) -> str:
    """Render one sample as a single readable line.

    Args:
        row: The decoded sample.
        index: Position of this row within the current burst, for orientation.
        elapsed: Seconds since the program started receiving, giving a local
            timeline independent of the pointer's ``t_ms``.

    Returns:
        A one-line summary of the sample, with units attached to every group.
    """
    gravity = row.gravity_magnitude_g
    gravity_text = "  nan" if gravity is None else f"{gravity:5.3f}"
    range_text = "   nan" if row.range_mm is None else f"{row.range_mm:5d}"
    status_text = "  -" if row.status is None else f"{row.status:3d}"
    temp_text = "  nan" if row.temp_c is None else f"{row.temp_c:5.2f}"
    return (
        f"{index:5d} t={elapsed:7.2f}s btn={row.btn} "
        f"accel={_axes3(row.ax_g, row.ay_g, row.az_g)} g |q|={gravity_text} "
        f"gyro={_axes3(row.gx_dps, row.gy_dps, row.gz_dps)} dps "
        f"temp={temp_text}C "
        f"range={range_text}mm st={status_text} "
        f"imu={row.imu:<5} tof={row.tof:<7}"
    )


def format_summary(rows: int, duration_s: float, presses: int | None,
                   rng: tuple[int, int] | None, imu_fail: int,
                   tof_fail: int) -> str:
    """Render the one-line summary printed when a press ends.

    Args:
        rows: Number of rows received while the button was held.
        duration_s: Seconds between the first and last of those rows.
        presses: The pointer's own press count, when observed, else ``None``.
        rng: ``(min, max)`` of valid ranges in millimetres, or ``None``.
        imu_fail: Rows whose IMU transfer was not ``ok``.
        tof_fail: Rows whose ToF read was not ``ok``.

    Returns:
        A one-line summary, ending with a rate when at least two rows arrived.
    """
    rate = f"{rows / duration_s:5.1f} Hz" if duration_s > 0.05 and rows > 1 else "    -  "
    range_text = f"{rng[0]}..{rng[1]} mm" if rng is not None else "no valid range"
    return (
        f"  -> press: {rows:4d} rows over {duration_s:6.2f}s ({rate})  "
        f"range {range_text}  imu-fail {imu_fail}  tof-fail {tof_fail}"
    )


def main(argv: list[str] | None = None) -> int:
    """Read the pointer's stream and print what arrives.

    Args:
        argv: Argument list, or ``None`` to read ``sys.argv``.

    Returns:
        ``0`` on a clean stop, ``1`` if no row ever arrived and an idle timeout
        was set, ``2`` if the source cannot be opened, ``130`` on interrupt.
    """
    args = build_parser().parse_args(argv)

    if args.transport == "udp":
        warn_udp_is_not_the_link()

    try:
        source = open_source(
            args.transport,
            serial_port=args.serial_port,
            baud=args.baud,
            port=args.port,
            host=args.bind,
        )
    except FileNotFoundError:
        print(f"error: {describe_missing_port(args.serial_port)}", file=sys.stderr)
        return 2
    except PermissionError:
        print(
            f"error: permission denied opening {args.serial_port}. "
            f"Add the user to the 'dialout' group and log in again:\n"
            f"       sudo usermod -aG dialout $USER",
            file=sys.stderr,
        )
        return 2
    except OSError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2

    print(f"reading from {source.describe()}")
    print("the pointer streams continuously; its btn column tracks the button")
    print("---")

    started = time.monotonic()
    last_rx: float | None = None
    rows_total = 0
    head_rows = 0
    noise = 0
    presses = 0
    malformed = 0

    press_rows = 0
    press_start: float | None = None
    press_last = 0.0
    press_imu_fail = 0
    press_tof_fail = 0
    press_min: int | None = None
    press_max: int | None = None
    in_press = False

    def flush_press() -> None:
        """Print the summary for a press that has ended, if it had any rows.

        Returns:
            None. Updates the enclosing counters.
        """
        nonlocal press_rows, press_start, press_imu_fail, press_tof_fail
        nonlocal press_min, press_max, presses, in_press
        if not in_press or press_rows == 0 or press_start is None:
            in_press = False
            return
        rng = (press_min, press_max) if press_min is not None and press_max is not None else None
        print(format_summary(press_rows, press_last - press_start, presses, rng,
                             press_imu_fail, press_tof_fail))
        presses += 1
        press_rows = 0
        press_start = None
        press_imu_fail = 0
        press_tof_fail = 0
        press_min = None
        press_max = None
        in_press = False

    try:
        while True:
            if args.count and rows_total >= args.count:
                break
            if args.idle_timeout and last_rx is not None \
                    and time.monotonic() - last_rx > args.idle_timeout:
                print(f"no data for {args.idle_timeout:g}s - exiting")
                break

            record = source.readline(0.2)
            if record is None:
                if in_press:
                    flush_press()
                continue

            line, origin = record
            last_rx = time.monotonic()

            if args.raw:
                print(line)
                continue

            try:
                parsed = parse_any(line)
            except ValueError:
                # Serial carries the firmware's bring-up banner, five-second
                # probes and column headers interleaved with the data. Those are
                # not errors, so they are separated from genuinely malformed
                # datagrams.
                if args.transport == "serial":
                    noise += 1
                    if args.show_noise:
                        print(f"  . {line}")
                else:
                    malformed += 1
                    print(f"  rejected datagram from {origin}: {line[:100]}",
                          file=sys.stderr)
                continue

            if isinstance(parsed, H1Row):
                head_rows += 1
                continue

            row = _as_pointer_row(parsed)
            rows_total += 1

            if row.btn and not in_press:
                in_press = True
                press_start = last_rx
                print(f"--- button DOWN ({origin})")

            if in_press:
                press_last = last_rx
                press_rows += 1
                if not row.imu_ok:
                    press_imu_fail += 1
                if not row.tof_ok:
                    press_tof_fail += 1
                if row.range_mm is not None and row.status == 0:
                    press_min = row.range_mm if press_min is None else min(press_min, row.range_mm)
                    press_max = row.range_mm if press_max is None else max(press_max, row.range_mm)

            if not args.quiet:
                print(format_row(row, press_rows if in_press else 0,
                                 last_rx - started))

            if in_press and not row.btn:
                flush_press()

            if args.count and rows_total >= args.count:
                break
    except KeyboardInterrupt:
        print("\ninterrupted")
    except OSError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2
    finally:
        flush_press()
        source.close()

    elapsed = time.monotonic() - started
    if rows_total == 0:
        print(f"no rows received in {elapsed:.1f}s. Check that the pointer is "
              f"plugged into this board and running, and that --serial-port names "
              f"the right device.")
        return 1

    summary = (f"--- {rows_total} rows in {elapsed:.1f}s, {presses} press(es)")
    if head_rows:
        summary += f", {head_rows} head row(s) skipped"
    if noise:
        summary += f", {noise} diagnostic line(s) skipped"
    if malformed:
        summary += f", {malformed} malformed"
    print(summary)
    return 0
