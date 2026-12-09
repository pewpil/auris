"""Tests for the Mahony quaternion filter ported from the pointer firmware."""

from __future__ import annotations

import math
import unittest

import numpy as np

from audition.mahony import (
    MahonyFilter,
    quat_from_euler_deg,
    quat_normalize,
    quat_rotate_world_to_body,
    quat_to_euler_deg,
    quat_to_matrix,
)


class QuaternionMathTests(unittest.TestCase):
    """Round trips and the one rotation the firmware host test pins down."""

    def test_euler_round_trip(self) -> None:
        q = quat_from_euler_deg(10.0, -20.0, 30.0)
        roll, pitch, yaw = quat_to_euler_deg(q)
        self.assertAlmostEqual(roll, 10.0, places=6)
        self.assertAlmostEqual(pitch, -20.0, places=6)
        self.assertAlmostEqual(yaw, 30.0, places=6)

    def test_identity(self) -> None:
        roll, pitch, yaw = quat_to_euler_deg((1.0, 0.0, 0.0, 0.0))
        self.assertAlmostEqual(roll, 0.0)
        self.assertAlmostEqual(pitch, 0.0)
        self.assertAlmostEqual(yaw, 0.0)

    def test_normalize_degenerate(self) -> None:
        self.assertEqual(quat_normalize((0.0, 0.0, 0.0, 0.0)), (1.0, 0.0, 0.0, 0.0))

    def test_matrix_is_orthonormal(self) -> None:
        q = quat_from_euler_deg(12.0, 34.0, 56.0)
        r = quat_to_matrix(q)
        np.testing.assert_allclose(r @ r.T, np.eye(3), atol=1e-9)
        self.assertAlmostEqual(float(np.linalg.det(r)), 1.0, places=9)

    def test_pitch_90_world_z_to_body_minus_x(self) -> None:
        q = quat_from_euler_deg(0.0, 90.0, 0.0)
        v = quat_rotate_world_to_body(q, np.array([0.0, 0.0, 1.0]))
        self.assertAlmostEqual(float(v[0]), -1.0, places=6)
        self.assertAlmostEqual(float(v[1]), 0.0, places=6)
        self.assertAlmostEqual(float(v[2]), 0.0, places=6)


class MahonyFilterTests(unittest.TestCase):
    """The filter must seed from gravity and integrate yaw at the right rate."""

    def test_identity_seed(self) -> None:
        f = MahonyFilter()
        f.begin(np.array([0.0, 0.0, 1.0]))
        self.assertTrue(f.initialized)
        self.assertAlmostEqual(f.euler_deg[0], 0.0)
        self.assertAlmostEqual(f.euler_deg[1], 0.0)

    def test_static_roll_converges(self) -> None:
        f = MahonyFilter()
        f.begin(np.array([0.0, 0.0, 1.0]))
        accel = np.array([0.0, math.sin(math.radians(30.0)),
                          math.cos(math.radians(30.0))])
        gyro = np.zeros(3)
        for _ in range(2000):
            f.update(gyro, accel, 0.005)
        self.assertAlmostEqual(f.euler_deg[0], 30.0, delta=1.5)

    def test_gyro_yaw_integration(self) -> None:
        f = MahonyFilter()
        f.begin(np.array([0.0, 0.0, 1.0]))
        accel = np.array([0.0, 0.0, 1.0])
        gyro = np.array([0.0, 0.0, 90.0])
        for _ in range(100):
            f.update(gyro, accel, 0.01)
        self.assertAlmostEqual(f.euler_deg[2], 90.0, delta=2.0)

    def test_quaternion_stays_unit(self) -> None:
        f = MahonyFilter()
        f.begin(np.array([0.1, -0.2, 0.97]))
        for i in range(500):
            f.update(np.array([15.0, -10.0, 5.0]),
                     np.array([0.05, -0.05, 0.99]), 0.01)
            norm = math.sqrt(sum(component * component for component in f.quaternion))
            self.assertAlmostEqual(norm, 1.0, places=9)

    def test_gravity_estimate_matches_seed(self) -> None:
        f = MahonyFilter()
        accel = np.array([0.0, math.sin(math.radians(20.0)),
                          math.cos(math.radians(20.0))])
        f.begin(accel)
        np.testing.assert_allclose(f.gravity_estimate(), accel, atol=1e-6)


if __name__ == "__main__":
    unittest.main()
