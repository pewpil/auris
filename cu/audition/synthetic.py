"""Deterministic stand-ins for the pointer and the head IMU.

These exist so the whole pipeline can be exercised without the physical pointer
or the head harness: unit tests use the pure geometry directly, and a developer
can run ``python -m audition --pointer-source synthetic --head-source synthetic``
on any machine with a sound device or with ``--audio null``.

The synthetic pointer emits real ``P1`` CSV lines, not a parallel data structure,
so the parser and the reporting path are the ones the hardware uses. The
synthetic head provides the same :class:`audition.head.HeadSample` shape as the
real thread.

Neither class is part of the deployed aid. They are development instruments, and
the startup banner says so.
"""

from __future__ import annotations

import math
import threading
import time

import numpy as np

from .head import HeadSample
from .mahony import Quaternion, quat_from_euler_deg, quat_to_euler_deg

__all__ = ["SyntheticPointer", "SyntheticHead"]


class SyntheticPointer:
    """Emit ``P1`` rows describing a slow, predictable aim sweep.

    The yaw sweeps left and right, the pitch nods gently, and the range crosses
    the full 0-4 m loudness span, so a run demonstrates the pan and the gain
    without any hardware. The button reads held.

    Args:
        rate_hz: Rows per second. The deployed pointer sends at 100 Hz.
        yaw_amplitude_deg: Half-range of the yaw sweep, degrees.
        yaw_period_s: Duration of one full yaw cycle, seconds.
        pitch_amplitude_deg: Half-range of the pitch nod, degrees.
        pitch_period_s: Duration of one full pitch cycle, seconds.
        range_min_m: Near end of the range sweep, metres.
        range_max_m: Far end of the range sweep, metres.
        range_period_s: Duration of one full range cycle, seconds.

    Raises:
        ValueError: If the rate or any period is not positive, or the range span
            is inverted.
    """

    def __init__(
        self,
        rate_hz: float = 100.0,
        yaw_amplitude_deg: float = 60.0,
        yaw_period_s: float = 14.0,
        pitch_amplitude_deg: float = 8.0,
        pitch_period_s: float = 9.0,
        range_min_m: float = 0.4,
        range_max_m: float = 4.4,
        range_period_s: float = 18.0,
    ) -> None:
        if rate_hz <= 0 or yaw_period_s <= 0 or pitch_period_s <= 0 or range_period_s <= 0:
            raise ValueError("rate and periods must be positive")
        if range_min_m < 0 or range_max_m <= range_min_m:
            raise ValueError("range_min_m must be non-negative and below range_max_m")
        self.rate_hz = float(rate_hz)
        self.yaw_amplitude_deg = float(yaw_amplitude_deg)
        self.yaw_period_s = float(yaw_period_s)
        self.pitch_amplitude_deg = float(pitch_amplitude_deg)
        self.pitch_period_s = float(pitch_period_s)
        self.range_min_m = float(range_min_m)
        self.range_max_m = float(range_max_m)
        self.range_period_s = float(range_period_s)

        self._started = time.monotonic()
        self._next = self._started
        self._seq = 0

    def describe(self) -> str:
        """Describe the source for the startup log.

        Returns:
            A line making clear that no hardware is involved.
        """
        return (
            f"synthetic pointer at {self.rate_hz:g} Hz "
            f"(yaw +/-{self.yaw_amplitude_deg:g} deg, range "
            f"{self.range_min_m:g}-{self.range_max_m:g} m); no hardware"
        )

    def close(self) -> None:
        """Release the source.

        Returns:
            None. There is nothing to release.
        """
        return

    def readline(self, timeout: float) -> tuple[str, str] | None:
        """Return the next due row, or ``None`` if none is due within the timeout.

        Args:
            timeout: Maximum seconds to wait for the next scheduled row.

        Returns:
            ``(line, "synthetic")`` or ``None``.
        """
        now = time.monotonic()
        if now < self._next:
            time.sleep(min(max(timeout, 0.0), self._next - now))
            now = time.monotonic()
            if now < self._next:
                return None

        elapsed = now - self._started
        yaw = self.yaw_amplitude_deg * math.sin(
            2.0 * math.pi * elapsed / self.yaw_period_s
        )
        pitch = self.pitch_amplitude_deg * math.sin(
            2.0 * math.pi * elapsed / self.pitch_period_s
        )
        phase = 0.5 - 0.5 * math.cos(2.0 * math.pi * elapsed / self.range_period_s)
        range_m = self.range_min_m + (self.range_max_m - self.range_min_m) * phase
        quaternion = quat_from_euler_deg(0.0, pitch, yaw)
        t_us = int(round(elapsed * 1_000_000.0))
        self._seq += 1
        self._next += 1.0 / self.rate_hz

        line = (
            f"P1,{self._seq},{t_us},1,1,"
            f"{quaternion[0]:.4f},{quaternion[1]:.4f},"
            f"{quaternion[2]:.4f},{quaternion[3]:.4f},"
            f"0.00,{pitch:.2f},{yaw:.2f},"
            f"0.00,0.00,0.00,0.00,0.00,1.00,30.00,"
            f"{int(round(range_m * 1000.0))},0,20,0x0F,1"
        )
        return line, "synthetic"


class SyntheticHead:
    """Publish a smoothly turning head orientation without an IMU.

    The yaw sweeps slowly enough to watch the world-fixed pointer move across the
    head frame, which is the behaviour the head IMU exists to produce.

    Args:
        rate_hz: Update rate, hertz.
        yaw_amplitude_deg: Half-range of the yaw sweep, degrees.
        yaw_period_s: Duration of one full yaw cycle, seconds.
        pitch_amplitude_deg: Half-range of the pitch nod, degrees.
        pitch_period_s: Duration of one full pitch cycle, seconds.

    Raises:
        ValueError: If the rate or a period is not positive.
    """

    def __init__(
        self,
        rate_hz: float = 50.0,
        yaw_amplitude_deg: float = 30.0,
        yaw_period_s: float = 20.0,
        pitch_amplitude_deg: float = 5.0,
        pitch_period_s: float = 13.0,
    ) -> None:
        if rate_hz <= 0 or yaw_period_s <= 0 or pitch_period_s <= 0:
            raise ValueError("rate and periods must be positive")
        self.rate_hz = float(rate_hz)
        self.yaw_amplitude_deg = float(yaw_amplitude_deg)
        self.yaw_period_s = float(yaw_period_s)
        self.pitch_amplitude_deg = float(pitch_amplitude_deg)
        self.pitch_period_s = float(pitch_period_s)
        self._started = time.monotonic()
        self._latest: HeadSample | None = None
        self._lock = threading.Lock()
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None

    def describe(self) -> str:
        """Describe the source for the startup log.

        Returns:
            A line making clear that no hardware is involved.
        """
        return (
            f"synthetic head at {self.rate_hz:g} Hz "
            f"(yaw +/-{self.yaw_amplitude_deg:g} deg); no hardware"
        )

    def start(self) -> None:
        """Start the update thread.

        Returns:
            None.
        """
        if self._thread is not None:
            return
        self._stop.clear()
        self._thread = threading.Thread(target=self._run, name="synthetic-head",
                                        daemon=True)
        self._thread.start()

    def stop(self) -> None:
        """Stop the update thread.

        Returns:
            None.
        """
        self._stop.set()
        if self._thread is not None:
            self._thread.join(timeout=2.0)
            self._thread = None

    def close(self) -> None:
        """Stop the thread.

        Returns:
            None.
        """
        self.stop()

    def latest(self) -> HeadSample | None:
        """Return the newest synthetic sample.

        Returns:
            A :class:`HeadSample`, or ``None`` before the first update.
        """
        with self._lock:
            return self._latest

    def _run(self) -> None:
        """Generate samples until stopped.

        Returns:
            None.
        """
        period = 1.0 / self.rate_hz
        next_deadline = time.monotonic()
        while not self._stop.is_set():
            elapsed = time.monotonic() - self._started
            yaw = self.yaw_amplitude_deg * math.sin(
                2.0 * math.pi * elapsed / self.yaw_period_s
            )
            pitch = self.pitch_amplitude_deg * math.sin(
                2.0 * math.pi * elapsed / self.pitch_period_s
            )
            quaternion: Quaternion = quat_from_euler_deg(0.0, pitch, yaw)
            sample = HeadSample(
                quaternion=quaternion,
                euler_deg=quat_to_euler_deg(quaternion),
                accel_g=np.array([0.0, 0.0, 1.0], dtype=float),
                gyro_dps=np.zeros(3, dtype=float),
                temperature_c=30.0,
                timestamp=time.monotonic(),
                valid=True,
            )
            with self._lock:
                self._latest = sample
            next_deadline += period
            delay = next_deadline - time.monotonic()
            if delay > 0:
                time.sleep(delay)
            else:
                next_deadline = time.monotonic()
