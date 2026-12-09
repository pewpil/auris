"""ArUco marker detection and 6-DoF pose estimation for the Auris compute unit.

This package is the head-mounted camera's front end. It detects ArUco markers in
a monocular video stream and recovers each marker's metric position and
orientation relative to the camera, which is the measurement the compute unit's
tracker fuses with IMU orientation data.

Typical use from a terminal on the compute unit::

    python -m aruco_pose --calibration calibration.json --marker-size 0.06

Coordinate frames, units, and the exact meaning of every returned quantity are
documented in :mod:`aruco_pose.pose`. Read that before interpreting output.
"""

from .calibration import CameraCalibration, calibrate_from_checkerboard, from_field_of_view
from .pose import ArucoPoseEstimator, MarkerObservation, marker_object_points

__all__ = [
    "ArucoPoseEstimator",
    "CameraCalibration",
    "MarkerObservation",
    "calibrate_from_checkerboard",
    "from_field_of_view",
    "marker_object_points",
]

__version__ = "0.1.0"
