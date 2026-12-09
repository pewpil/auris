"""Tests for the debug-view snapshot: geometry, JSON safety and transport."""

from __future__ import annotations

import json
import math
import unittest
import urllib.request

import numpy as np

from audition.mahony import quat_from_euler_deg
from audition.placement import Placement, place
from audition.viz import VizServer, build_state, pointer_head_matrix

AIM_X = np.array([1.0, 0.0, 0.0])
IDENTITY = (1.0, 0.0, 0.0, 0.0)


class PointerMatrixTests(unittest.TestCase):
    """The pointer's drawn attitude must reproduce the placement's beam."""

    def test_matrix_maps_aim_axis_to_the_placement_beam(self) -> None:
        pointer = quat_from_euler_deg(10.0, -15.0, 35.0)
        head = quat_from_euler_deg(-5.0, 8.0, -50.0)
        yaw_offset = math.radians(12.0)

        placement = place(
            pointer_quat=pointer, aim_axis=AIM_X, range_m=1.4,
            head_quat=head, yaw_offset_rad=yaw_offset,
            default_baseline_m=0.4,
        )
        matrix = pointer_head_matrix(pointer, head, yaw_offset)
        beam = matrix @ AIM_X
        beam = beam / np.linalg.norm(beam)

        np.testing.assert_allclose(beam, placement.direction_head, atol=1e-9)

    def test_matrix_is_a_proper_rotation(self) -> None:
        matrix = pointer_head_matrix(
            quat_from_euler_deg(20.0, 30.0, 40.0),
            quat_from_euler_deg(-10.0, 5.0, 60.0),
            math.radians(-25.0),
        )
        np.testing.assert_allclose(matrix @ matrix.T, np.eye(3), atol=1e-9)
        self.assertAlmostEqual(float(np.linalg.det(matrix)), 1.0, places=9)


class StateTests(unittest.TestCase):
    """Snapshots must be JSON-clean and carry the placement the audio used."""

    def _state(self, **overrides: object) -> dict:
        placement = place(
            pointer_quat=IDENTITY, aim_axis=AIM_X, range_m=1.5,
            head_quat=IDENTITY, yaw_offset_rad=0.0, default_baseline_m=0.4,
            baseline="default",
        )
        values = {
            "elapsed_s": 12.5,
            "aligned": True,
            "muted": False,
            "head_euler_deg": (1.0, -2.0, 3.0),
            "head_fresh": True,
            "pointer_matrix": pointer_head_matrix(IDENTITY, IDENTITY, 0.0),
            "range_m": 1.5,
            "button": 0,
            "placement": placement,
            "audio_gain": 0.62,
            "audio_pan": 0.0,
            "camera_distance_m": None,
            "camera_age_s": None,
            "max_range_m": 4.0,
            "full_scale_deg": 90.0,
        }
        values.update(overrides)
        return build_state(**values)  # type: ignore[arg-type]

    def test_state_serialises_without_nan(self) -> None:
        state = self._state()
        parsed = json.loads(json.dumps(state, allow_nan=False))
        self.assertTrue(parsed["placement"]["usable"])
        self.assertAlmostEqual(parsed["placement"]["distance_m"], 1.9, places=6)
        self.assertEqual(parsed["pointer"]["matrix_head"][0], 1.0)
        self.assertEqual(parsed["placement"]["baseline"], "default")

    def test_non_finite_values_become_null(self) -> None:
        state = self._state(head_euler_deg=(math.nan, 0.0, 0.0))
        self.assertIsNone(state["head"]["euler_deg"])
        json.dumps(state, allow_nan=False)

    def test_missing_placement_is_explicit(self) -> None:
        state = self._state(placement=None, pointer_matrix=None, range_m=None,
                            button=None)
        self.assertIsNone(state["placement"])
        self.assertIsNone(state["pointer"])

    def test_tracked_state_is_serialised_when_present(self) -> None:
        from audition.tracking import TrackedState

        tracked = TrackedState(
            position_head_m=np.array([0.34, 0.15, 0.2]),
            position_world_m=np.array([0.34, 0.15, 0.2]),
            holding=False, pointer_stale=False, clamped=False, speed_mps=0.2,
        )
        state = self._state(tracked=tracked)
        parsed = json.loads(json.dumps(state, allow_nan=False))
        self.assertEqual(parsed["tracked"]["origin_m"], [0.34, 0.15, 0.2])
        self.assertAlmostEqual(parsed["tracked"]["speed_mps"], 0.2, places=6)
        self.assertFalse(parsed["tracked"]["holding"])

    def test_tracked_defaults_to_null(self) -> None:
        state = self._state()
        self.assertIsNone(state["tracked"])


class VizServerTests(unittest.TestCase):
    """The endpoint the page polls must answer with the last snapshot."""

    def test_state_and_health_are_served(self) -> None:
        server = VizServer(port=0)
        try:
            payload = {"t": 1.0, "placement": {"usable": False}}
            server.publish(payload)
            base = f"http://127.0.0.1:{server.port}"
            with urllib.request.urlopen(f"{base}/state", timeout=5) as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.loads(response.read()), payload)
            with urllib.request.urlopen(f"{base}/health", timeout=5) as response:
                self.assertEqual(response.read().strip(), b"ok")
        finally:
            server.close()

    def test_missing_page_is_reported(self) -> None:
        server = VizServer(port=0)
        try:
            with self.assertRaises(urllib.error.HTTPError) as caught:
                urllib.request.urlopen(f"http://127.0.0.1:{server.port}/", timeout=5)
            self.assertEqual(caught.exception.code, 404)
        finally:
            server.close()


if __name__ == "__main__":
    unittest.main()
