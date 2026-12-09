"""Turn the pointer's aim and range into audible, head-relative guidance.

This package is the compute unit's audible stage. It receives the pointer's
``P1`` stream from the ESP-NOW bridge, fuses the head-mounted MPU6050 into an
orientation (directly over I2C, or from the bridge's ``H1`` stream), optionally
uses the head camera to locate the pointer, places the ToF hit in the head frame,
and renders a soft stereo tone whose loudness follows the head-to-hit distance and
whose pan follows its bearing.

Frames and units are documented in :mod:`audition.placement` (geometry),
:mod:`audition.head` (head fusion and mounting), and :mod:`audition.camera`
(marker tracking). The audible mapping's loudness curve remains in
:mod:`audition.spatial`; :mod:`audition.mahony` shares the pointer firmware's
quaternion convention.

Typical use on the compute unit::

    python -m audition
"""

from .mahony import (
    MahonyFilter,
    Quaternion,
    quat_from_euler_deg,
    quat_to_euler_deg,
    quat_to_matrix,
)
from .placement import Placement, compute_yaw_offset, place
from .spatial import (
    DEFAULT_MAX_RANGE_M,
    SpatialState,
    azimuth_to_pan,
    equal_power_gains,
    range_to_gain,
)

# The previous pointer-only milestone remains importable so its documented
# behaviour and tests are not silently lost. It is superseded by the pipeline in
# ``audition.cli``.
from .attitude import Attitude, AttitudeFilter, aim_vector, azimuth_elevation_deg

__all__ = [
    "Attitude",
    "AttitudeFilter",
    "DEFAULT_MAX_RANGE_M",
    "MahonyFilter",
    "Placement",
    "Quaternion",
    "SpatialState",
    "aim_vector",
    "azimuth_elevation_deg",
    "azimuth_to_pan",
    "compute_yaw_offset",
    "equal_power_gains",
    "place",
    "quat_from_euler_deg",
    "quat_to_euler_deg",
    "quat_to_matrix",
    "range_to_gain",
]

__version__ = "0.2.0"
