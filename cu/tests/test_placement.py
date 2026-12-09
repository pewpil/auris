"""Tests for head-frame placement, the yaw alignment and the camera mapping."""

from __future__ import annotations

import math
import unittest

import numpy as np

from audition.mahony import quat_from_euler_deg
from audition.placement import (
    CAMERA_AXES_IN_HEAD,
    camera_to_head_matrix,
    compute_yaw_offset,
    marker_to_head,
    place,
)

AIM_X = np.array([1.0, 0.0, 0.0])
IDENTITY = (1.0, 0.0, 0.0, 0.0)


class PlacementTests(unittest.TestCase):
    """The sign conventions are the point; each one gets a test."""

    def test_forward_level(self) -> None:
        p = place(pointer_quat=IDENTITY, aim_axis=AIM_X, range_m=1.0,
                  head_quat=IDENTITY, yaw_offset_rad=0.0)
        np.testing.assert_allclose(p.hit_head_m, [1.0, 0.0, 0.0], atol=1e-9)
        self.assertAlmostEqual(p.azimuth_deg, 0.0)
        self.assertAlmostEqual(p.elevation_deg, 0.0)
        self.assertAlmostEqual(p.distance_m, 1.0)
        self.assertAlmostEqual(p.gain, 0.75)
        self.assertAlmostEqual(p.pan, 0.0)

    def test_left_is_positive_azimuth_and_negative_pan(self) -> None:
        # A positive quaternion yaw takes +X toward +Y, which is left in this
        # right-handed frame. The audio pan must therefore go negative.
        pointer = quat_from_euler_deg(0.0, 0.0, 90.0)
        p = place(pointer_quat=pointer, aim_axis=AIM_X, range_m=1.0,
                  head_quat=IDENTITY, yaw_offset_rad=0.0)
        self.assertAlmostEqual(p.azimuth_deg, 90.0, delta=1e-6)
        self.assertAlmostEqual(p.pan, -1.0, delta=1e-6)

    def test_head_turn_right_moves_world_target_left(self) -> None:
        # Turning the head right leaves a world-fixed target on the left of the
        # head frame, so the tone must move left.
        head = quat_from_euler_deg(0.0, 0.0, -30.0)
        p = place(pointer_quat=IDENTITY, aim_axis=AIM_X, range_m=1.0,
                  head_quat=head, yaw_offset_rad=0.0)
        self.assertAlmostEqual(p.azimuth_deg, 30.0, delta=1e-6)
        self.assertLess(p.pan, 0.0)

    def test_nearer_is_louder(self) -> None:
        gains = []
        for range_m in (0.5, 2.0, 3.9):
            p = place(pointer_quat=IDENTITY, aim_axis=AIM_X, range_m=range_m,
                      head_quat=IDENTITY, yaw_offset_rad=0.0)
            gains.append(p.gain)
        self.assertGreater(gains[0], gains[1])
        self.assertGreater(gains[1], gains[2])
        self.assertAlmostEqual(gains[0], 0.875)
        self.assertAlmostEqual(gains[2], 0.025)

    def test_no_range_is_silent(self) -> None:
        p = place(pointer_quat=IDENTITY, aim_axis=AIM_X, range_m=None,
                  head_quat=IDENTITY, yaw_offset_rad=0.0)
        self.assertIsNone(p.distance_m)
        self.assertEqual(p.gain, 0.0)
        self.assertEqual(p.pan, 0.0)

    def test_default_baseline_adds_along_the_beam(self) -> None:
        p = place(pointer_quat=IDENTITY, aim_axis=AIM_X, range_m=1.0,
                  head_quat=IDENTITY, yaw_offset_rad=0.0,
                  default_baseline_m=0.4, baseline="default")
        np.testing.assert_allclose(p.hit_head_m, [1.4, 0.0, 0.0], atol=1e-9)
        self.assertAlmostEqual(p.distance_m, 1.4)
        self.assertAlmostEqual(p.gain, 1.0 - 1.4 / 4.0)
        self.assertAlmostEqual(p.azimuth_deg, 0.0)
        self.assertEqual(p.baseline, "default")

    def test_zero_default_is_co_located(self) -> None:
        p = place(pointer_quat=IDENTITY, aim_axis=AIM_X, range_m=1.0,
                  head_quat=IDENTITY, yaw_offset_rad=0.0,
                  default_baseline_m=0.0, baseline="assumed")
        np.testing.assert_allclose(p.hit_head_m, [1.0, 0.0, 0.0], atol=1e-9)
        self.assertEqual(p.baseline, "assumed")

    def test_camera_position_overrides_default(self) -> None:
        p = place(pointer_quat=IDENTITY, aim_axis=AIM_X, range_m=1.0,
                  head_quat=IDENTITY, yaw_offset_rad=0.0,
                  pointer_position_head_m=np.array([0.0, -0.4, 0.0]),
                  default_baseline_m=0.4, baseline="camera")
        np.testing.assert_allclose(p.hit_head_m, [1.0, -0.4, 0.0], atol=1e-9)
        self.assertEqual(p.baseline, "camera")

    def test_camera_baseline_uses_head_to_hit(self) -> None:
        # Pointer 0.4 m to the right of the head, beam forward, 1 m range.
        p = place(pointer_quat=IDENTITY, aim_axis=AIM_X, range_m=1.0,
                  head_quat=IDENTITY, yaw_offset_rad=0.0,
                  pointer_position_head_m=np.array([0.0, -0.4, 0.0]),
                  baseline="camera")
        np.testing.assert_allclose(p.hit_head_m, [1.0, -0.4, 0.0], atol=1e-9)
        self.assertAlmostEqual(p.distance_m, math.hypot(1.0, 0.4))
        self.assertAlmostEqual(p.azimuth_deg, math.degrees(math.atan2(-0.4, 1.0)))
        self.assertAlmostEqual(p.gain, 1.0 - math.hypot(1.0, 0.4) / 4.0)
        self.assertGreater(p.pan, 0.0)
        self.assertEqual(p.baseline, "camera")

    def test_baseline_changes_close_gain(self) -> None:
        without = place(pointer_quat=IDENTITY, aim_axis=AIM_X, range_m=0.5,
                        head_quat=IDENTITY, yaw_offset_rad=0.0)
        with_camera = place(pointer_quat=IDENTITY, aim_axis=AIM_X, range_m=0.5,
                            head_quat=IDENTITY, yaw_offset_rad=0.0,
                            pointer_position_head_m=np.array([0.0, -0.4, 0.0]))
        self.assertGreater(with_camera.distance_m, without.distance_m)
        self.assertLess(with_camera.gain, without.gain)

    def test_elevation_follows_pitch(self) -> None:
        # Standard ZYX pitch is positive nose-down, so a beam pitched 30 degrees
        # up is Euler pitch -30. The placement reports elevation positive up.
        pointer = quat_from_euler_deg(0.0, -30.0, 0.0)
        p = place(pointer_quat=pointer, aim_axis=AIM_X, range_m=1.0,
                  head_quat=IDENTITY, yaw_offset_rad=0.0)
        self.assertAlmostEqual(p.elevation_deg, 30.0, delta=1e-6)


class AlignmentTests(unittest.TestCase):
    """The one calibration the two IMUs cannot supply themselves."""

    def test_offset_maps_pointer_forward_to_head_forward(self) -> None:
        pointer = quat_from_euler_deg(0.0, 0.0, 30.0)
        offset = compute_yaw_offset(pointer, AIM_X, IDENTITY)
        self.assertAlmostEqual(math.degrees(offset), -30.0, delta=1e-6)
        p = place(pointer_quat=pointer, aim_axis=AIM_X, range_m=1.0,
                  head_quat=IDENTITY, yaw_offset_rad=offset)
        self.assertAlmostEqual(p.azimuth_deg, 0.0, delta=1e-6)

    def test_offset_none_is_zero(self) -> None:
        self.assertAlmostEqual(
            math.degrees(compute_yaw_offset(IDENTITY, AIM_X, IDENTITY)), 0.0
        )

    def test_vertical_aim_is_rejected(self) -> None:
        with self.assertRaises(ValueError):
            compute_yaw_offset(IDENTITY, np.array([0.0, 0.0, 1.0]), IDENTITY)


class CameraMappingTests(unittest.TestCase):
    """OpenCV's optical frame is not the head frame."""

    def test_optical_axes(self) -> None:
        np.testing.assert_allclose(CAMERA_AXES_IN_HEAD @ [0.0, 0.0, 1.0],
                                   [1.0, 0.0, 0.0])
        np.testing.assert_allclose(CAMERA_AXES_IN_HEAD @ [1.0, 0.0, 0.0],
                                   [0.0, -1.0, 0.0])
        np.testing.assert_allclose(CAMERA_AXES_IN_HEAD @ [0.0, 1.0, 0.0],
                                   [0.0, 0.0, -1.0])
        self.assertAlmostEqual(float(np.linalg.det(CAMERA_AXES_IN_HEAD)), 1.0)

    def test_marker_to_head(self) -> None:
        t_head = marker_to_head(np.array([0.1, 0.2, 2.0]), CAMERA_AXES_IN_HEAD)
        np.testing.assert_allclose(t_head, [2.0, -0.1, -0.2], atol=1e-12)

    def test_mount_offset_applies_before_axes(self) -> None:
        square = camera_to_head_matrix(0.0, 0.0, 0.0)
        np.testing.assert_allclose(square, CAMERA_AXES_IN_HEAD)
        turned = camera_to_head_matrix(0.0, 90.0, 0.0)
        self.assertFalse(np.allclose(turned, square))


if __name__ == "__main__":
    unittest.main()
