"""Map a pointer aim and range onto stereo gain and position.

This module holds the rules that turn geometry into something audible, kept
separate from both the attitude estimate and the synthesis so the mapping can be
read, changed, and checked on its own.

The project's intent ([`../../../AGENTS.md` §1.6](../../../AGENTS.md)) is that the
sound sits where the laser landed relative to the head: a shot far away is heard
faintly, a near one loudly, and the bearing places it left or right. What this
module implements is the reduced form of that, using the pointer's own IMU only —
the head is assumed to face straight ahead, so the bearing comes from the pointer
alone and the head frame is effectively the world frame.

Volume against range
--------------------
Loudness falls off with range and reaches silence at ``max_range_m``, which
defaults to 4 m as specified. Inside that radius the attenuation is linear in
range rather than inverse-square. Linear is deliberate: over a 4 m span a
physical falloff is so steep close in that almost the whole usable range ends up
inaudible, which is useless as a steering cue. The mapping here is a display
mapping, not a physical one, and is documented as such.

Lateral position
----------------
Azimuth drives a constant-power stereo pan. Constant-power rather than linear
cross-fade keeps total loudness steady as the pointer sweeps through centre,
which matters because the listener is steering by loudness and a dip at centre
would read as a phantom distance change.

Elevation is computed but not rendered. Stereo panning has no vertical dimension,
so conveying "the target is above you" needs a binaural filter, which is later
work. The value is carried through and printed so the geometry can be checked
before that exists.
"""

from __future__ import annotations

import math

__all__ = [
    "DEFAULT_MAX_RANGE_M",
    "AZIMUTH_FULL_SCALE_DEG",
    "range_to_gain",
    "azimuth_to_pan",
    "equal_power_gains",
    "SpatialState",
]

#: Range at which the tone falls silent, in metres.
DEFAULT_MAX_RANGE_M = 4.0

#: Azimuth at which the sound sits fully to one side, in degrees. Ninety degrees
#: is straight out to the side, so the full stereo width is used by the time the
#: pointer is perpendicular to the listener's facing direction.
AZIMUTH_FULL_SCALE_DEG = 90.0


def range_to_gain(range_m: float | None, max_range_m: float = DEFAULT_MAX_RANGE_M,
                  floor: float = 0.0) -> float:
    """Convert a measured range into a linear amplitude multiplier.

    Args:
        range_m: Distance along the pointer's beam, in metres. ``None`` means the
            range sensor had no reading, which is treated as silence rather than
            as a zero-distance target — a failed read must not become the loudest
            possible cue.
        max_range_m: Range at and beyond which the tone is silent, in metres.
            Must be positive.
        floor: Amplitude returned beyond ``max_range_m``. Defaults to silence, so
            an out-of-range target simply stops being audible.

    Returns:
        A multiplier in ``[floor, 1.0]``, where 1.0 is full amplitude at zero
        range.

    Raises:
        ValueError: If ``max_range_m`` is not positive, or ``floor`` is outside
            ``[0, 1]``.
    """
    if max_range_m <= 0:
        raise ValueError(f"max_range_m must be positive, got {max_range_m!r}")
    if not 0.0 <= floor <= 1.0:
        raise ValueError(f"floor must be in [0, 1], got {floor!r}")
    if range_m is None:
        return floor

    fraction = 1.0 - (float(range_m) / max_range_m)
    return max(floor, min(1.0, fraction))


def azimuth_to_pan(azimuth_deg: float, full_scale_deg: float = AZIMUTH_FULL_SCALE_DEG) -> float:
    """Convert a bearing into a stereo pan position.

    Args:
        azimuth_deg: Bearing in degrees, 0 straight ahead, positive to the right.
        full_scale_deg: Bearing at which the sound reaches a full side, in
            degrees. Must be positive.

    Returns:
        Pan in ``[-1.0, 1.0]``, where -1 is hard left, 0 is centre, and +1 is hard
        right. Bearings beyond the full scale are clamped rather than wrapped, so
        a target behind the listener stays hard to the corresponding side instead
        of jumping across.

    Raises:
        ValueError: If ``full_scale_deg`` is not positive.
    """
    if full_scale_deg <= 0:
        raise ValueError(f"full_scale_deg must be positive, got {full_scale_deg!r}")
    return max(-1.0, min(1.0, float(azimuth_deg) / full_scale_deg))


def equal_power_gains(pan: float) -> tuple[float, float]:
    """Convert a pan position into constant-power left and right amplitudes.

    A linear cross-fade would drop total power by 3 dB at centre, which the
    listener would hear as the target jumping away whenever the pointer crossed
    straight ahead. The sine/cosine pair keeps ``left^2 + right^2`` constant
    across the sweep.

    Args:
        pan: Position in ``[-1.0, 1.0]``; values outside are clamped.

    Returns:
        ``(left_gain, right_gain)``, each in ``[0, 1]`` and satisfying
        ``left^2 + right^2 == 1``.
    """
    clamped = max(-1.0, min(1.0, float(pan)))
    angle = (clamped + 1.0) * (math.pi / 4.0)
    return math.cos(angle), math.sin(angle)


class SpatialState:
    """The audible parameters derived from one pointer sample.

    This is a plain carrier: it holds what the renderer needs so the mapping can
    be inspected and printed without touching audio code.

    Args:
        gain: Overall amplitude in ``[0, 1]`` from :func:`range_to_gain`.
        pan: Stereo position in ``[-1, 1]`` from :func:`azimuth_to_pan`.
        azimuth_deg: The bearing the pan was derived from, degrees.
        elevation_deg: The elevation, degrees. Carried for reporting only; stereo
            cannot render it.
        range_m: The range the gain was derived from in metres, or ``None`` when
            no range was available.
    """

    __slots__ = ("gain", "pan", "azimuth_deg", "elevation_deg", "range_m")

    def __init__(self, gain: float, pan: float, azimuth_deg: float,
                 elevation_deg: float, range_m: float | None) -> None:
        self.gain = gain
        self.pan = pan
        self.azimuth_deg = azimuth_deg
        self.elevation_deg = elevation_deg
        self.range_m = range_m

    @property
    def left_gain(self) -> float:
        """Left-channel amplitude, combining overall gain and pan.

        Returns:
            Amplitude in ``[0, 1]``.
        """
        return equal_power_gains(self.pan)[0] * self.gain

    @property
    def right_gain(self) -> float:
        """Right-channel amplitude, combining overall gain and pan.

        Returns:
            Amplitude in ``[0, 1]``.
        """
        return equal_power_gains(self.pan)[1] * self.gain

    def __repr__(self) -> str:
        """Return a compact description for logging.

        Returns:
            A single line naming gain, pan, bearing, elevation, and range.
        """
        range_text = "nan" if self.range_m is None else f"{self.range_m:.2f}m"
        return (
            f"SpatialState(gain={self.gain:.3f}, pan={self.pan:+.2f}, "
            f"az={self.azimuth_deg:+.1f}deg, el={self.elevation_deg:+.1f}deg, "
            f"range={range_text})"
        )
