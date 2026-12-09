"""Tests for the inertial relative tracker behind the debug view.

Every motion test first **parks** both devices: the gate learns a rest
reading only from a device at rest, and real hardware boots at rest on the
desk, so a parked prefix is both required by the design and representative.
"""

from __future__ import annotations

import unittest

import numpy as np

from audition.head import HeadSample
from audition.mahony import Quaternion, quat_from_euler_deg, quat_to_euler_deg
from audition.tracking import (
    GRAVITY_MPS2,
    MAX_HEAD_GAP_S,
    STATIC_DWELL_S,
    RelativeMotion,
)

UP = np.array([0.0, 0.0, 1.0])
SEED = np.array([0.0, 0.0, 0.15])
IDENTITY: Quaternion = (1.0, 0.0, 0.0, 0.0)
STEP_S = 0.01
POINTER_REST_G = np.array([0.0, 0.0, 1.0])


def body_of_world(world_accel_mps2: np.ndarray) -> np.ndarray:
    """Convert a world linear acceleration into a level body accel in g.

    A level accelerometer at rest reads one g on its +Z; a linear acceleration
    is added before the gravity reaction. The attitude is taken as level.

    Args:
        world_accel_mps2: Linear acceleration in the world frame, m/s^2.

    Returns:
        The specific force in g the device's body axes would report.
    """
    return (np.asarray(world_accel_mps2, dtype=float)
            + UP * GRAVITY_MPS2) / GRAVITY_MPS2


def head_sample(quat: Quaternion, timestamp: float,
                body_accel_g: np.ndarray) -> HeadSample:
    """Build one head sample with a given attitude and specific force.

    Args:
        quat: Body-to-world quaternion to report.
        timestamp: Monotonic receive time in seconds.
        body_accel_g: Specific force in g, body frame.

    Returns:
        A :class:`HeadSample` shaped like the real fused output.
    """
    return HeadSample(
        quaternion=quat,
        euler_deg=quat_to_euler_deg(quat),
        accel_g=np.asarray(body_accel_g, dtype=float).reshape(3),
        gyro_dps=np.zeros(3),
        temperature_c=30.0,
        timestamp=timestamp,
        valid=True,
    )


def feed_pointer(tracker: RelativeMotion, quat: Quaternion,
                 body_accel_g: np.ndarray, start_s: float,
                 end_s: float,
                 step_s: float = STEP_S) -> None:
    """Stream a held pointer reading over a time span.

    Args:
        tracker: Tracker under test.
        quat: Body-to-world quaternion for the whole span.
        body_accel_g: Specific force in g, body frame.
        start_s: First sample time, seconds.
        end_s: Time past which nothing is sent, seconds.
        step_s: Interval between samples, seconds.
    """
    t = start_s
    while t < end_s:
        tracker.on_pointer(quat, np.asarray(body_accel_g, dtype=float), t)
        t += step_s


def feed_head(tracker: RelativeMotion, samples: list[HeadSample],
              yaw_offset_rad: float = 0.0) -> TrackedState | None:
    """Stream head samples and return the last state.

    Args:
        tracker: Tracker under test.
        samples: Samples in receive order.
        yaw_offset_rad: Pointer world-to-head-world yaw offset, radians.

    Returns:
        The final :class:`TrackedState`, or ``None`` without samples.
    """
    state = None
    for sample in samples:
        state = tracker.on_head(sample, yaw_offset_rad)
    return state


def static_range(start_s: float, end_s: float,
                 step_s: float = STEP_S) -> list[HeadSample]:
    """Head samples of a level, stationary device over a time span.

    Args:
        start_s: First sample time, seconds.
        end_s: Time past which nothing is produced, seconds.
        step_s: Interval, seconds.

    Returns:
        The sample list.
    """
    return [head_sample(IDENTITY, t, (0.0, 0.0, 1.0))
            for t in np.arange(start_s, end_s, step_s)]


def park(tracker: RelativeMotion, start_s: float, end_s: float,
         step_s: float = STEP_S,
         pointer_rest_g: np.ndarray = POINTER_REST_G) -> TrackedState | None:
    """Park both devices: stream their at-rest readings over a span.

    Args:
        tracker: Tracker under test.
        start_s: First sample time, seconds.
        end_s: Time past which nothing is sent, seconds.
        step_s: Interval, seconds.
        pointer_rest_g: The pointer's specific force at rest; defaults to a
            correctly scaled level device, and a mis-scaled build passes its
            own constant here.

    Returns:
        The final tracked state after the span.
    """
    feed_pointer(tracker, IDENTITY, np.asarray(pointer_rest_g, dtype=float),
                 start_s, end_s, step_s)
    return feed_head(tracker, static_range(start_s, end_s, step_s))


class TrackingTests(unittest.TestCase):
    """The pointer's drawn position follows the IMUs with the head anchored."""

    def test_static_devices_hold_the_seed(self) -> None:
        tracker = RelativeMotion()
        state = park(tracker, 0.0, 3.0)
        assert state is not None
        np.testing.assert_allclose(state.position_head_m, SEED, atol=1e-9)
        self.assertTrue(state.holding)
        self.assertAlmostEqual(state.speed_mps, 0.0, places=9)

    def test_pointer_lifted_up_moves_up(self) -> None:
        tracker = RelativeMotion()
        park(tracker, 0.0, 0.5)

        feed_pointer(tracker, IDENTITY, body_of_world((0.0, 0.0, 1.2)),
                     0.5, 0.9)
        state = feed_head(tracker, static_range(0.5, 0.9))
        assert state is not None
        self.assertGreater(float(state.position_head_m[2]), SEED[2] + 0.03)

        feed_pointer(tracker, IDENTITY, POINTER_REST_G, 0.9, 1.5)
        state = feed_head(tracker, static_range(0.9, 1.5))
        assert state is not None
        self.assertTrue(state.holding)
        held = state.position_head_m[2]
        state = feed_head(tracker, static_range(1.5, 2.1))
        assert state is not None
        self.assertAlmostEqual(float(state.position_head_m[2]), held, places=6)
        self.assertAlmostEqual(state.speed_mps, 0.0, places=9)

    def test_head_moving_down_pushes_the_pointer_away(self) -> None:
        tracker = RelativeMotion()
        park(tracker, 0.0, 0.5)

        feed_pointer(tracker, IDENTITY, POINTER_REST_G, 0.5, 1.0)
        state = feed_head(tracker, [
            head_sample(IDENTITY, t, body_of_world((0.0, 0.0, -1.0)))
            for t in np.arange(0.5, 1.0, STEP_S)
        ])
        assert state is not None
        self.assertGreater(float(state.position_head_m[2]), SEED[2] + 0.04)

    def test_pointer_accel_rotates_by_the_yaw_offset(self) -> None:
        tracker = RelativeMotion()
        park(tracker, 0.0, 0.5)

        feed_pointer(tracker, IDENTITY, body_of_world((3.0, 0.0, 0.0)),
                     0.5, 0.8)
        state = feed_head(tracker, static_range(0.5, 0.8),
                          yaw_offset_rad=np.pi / 2)
        assert state is not None
        self.assertGreater(float(state.position_world_m[1]), 0.04)
        self.assertLess(abs(float(state.position_world_m[0])), 1e-6)

    def test_head_turn_revolve_the_pointer_around_the_head(self) -> None:
        tracker = RelativeMotion()
        park(tracker, 0.0, 0.5)

        feed_pointer(tracker, IDENTITY, body_of_world((3.0, 0.0, 0.0)),
                     0.5, 0.75)
        state = feed_head(tracker, static_range(0.5, 0.75))
        assert state is not None
        world = state.position_world_m.copy()
        self.assertGreater(world[0], 0.04)

        feed_pointer(tracker, IDENTITY, POINTER_REST_G, 0.75, 1.1)
        turned = quat_from_euler_deg(0.0, 0.0, 90.0)
        state = feed_head(tracker, [
            head_sample(turned, t, (0.0, 0.0, 1.0))
            for t in np.arange(0.75, 1.1, STEP_S)
        ])
        assert state is not None
        self.assertAlmostEqual(state.position_world_m[0], world[0], places=9)
        self.assertGreater(abs(float(state.position_head_m[1])),
                           abs(float(state.position_head_m[0])))

    def test_position_clamps_to_the_maximum_radius(self) -> None:
        tracker = RelativeMotion()
        park(tracker, 0.0, 0.5)

        feed_pointer(tracker, IDENTITY, body_of_world((3.0, 0.0, 0.0)),
                     0.5, 5.0)
        state = feed_head(tracker, [
            head_sample(IDENTITY, t, body_of_world((0.0, 0.0, 0.0)))
            for t in np.arange(0.5, 5.0, STEP_S)
        ])
        assert state is not None
        self.assertLessEqual(
            float(np.linalg.norm(state.position_head_m)), 2.0 + 1.0e-6)
        self.assertTrue(state.clamped)

    def test_pointer_staleness_freezes_the_tracking(self) -> None:
        tracker = RelativeMotion()
        park(tracker, 0.0, 0.5)

        feed_pointer(tracker, IDENTITY, body_of_world((3.0, 0.0, 0.0)),
                     0.5, 1.5)
        feed_head(tracker, [
            head_sample(IDENTITY, t, body_of_world((0.0, 0.0, 0.0)))
            for t in np.arange(0.5, 1.5, STEP_S)
        ])

        frozen = None
        for point in np.arange(1.5, 2.0, STEP_S):
            state = tracker.on_head(
                head_sample(IDENTITY, point, body_of_world((-3.0, 0.0, 0.0))))
            assert state is not None
            if state.pointer_stale:
                if frozen is None:
                    frozen = state.position_head_m.copy()
                else:
                    np.testing.assert_allclose(state.position_head_m, frozen,
                                               atol=1e-9)
        self.assertIsNotNone(frozen,
                             "the pointer record was never treated as stale")

    def test_head_gap_resets_velocity_but_keeps_the_position(self) -> None:
        tracker = RelativeMotion()
        park(tracker, 0.0, 0.5)

        feed_pointer(tracker, IDENTITY, body_of_world((3.0, 0.0, 0.0)),
                     0.5, 1.5)
        state = feed_head(tracker, [
            head_sample(IDENTITY, t, body_of_world((0.0, 0.0, 0.0)))
            for t in np.arange(0.5, 1.5, STEP_S)
        ])
        assert state is not None
        before = state.position_head_m.copy()

        state = feed_head(tracker, [
            head_sample(IDENTITY, 1.5 + MAX_HEAD_GAP_S + 0.2, (0, 0, 1)),
        ])
        assert state is not None
        self.assertAlmostEqual(float(state.position_head_m[0]), before[0],
                               places=9)
        feed_pointer(tracker, IDENTITY, POINTER_REST_G, 1.7, 2.1)
        state = feed_head(tracker, static_range(1.7, 2.1))
        assert state is not None
        self.assertAlmostEqual(float(state.position_head_m[0]), before[0],
                               places=3)
        self.assertAlmostEqual(state.speed_mps, 0.0, places=9)

    def test_gravity_residual_is_learned_while_static(self) -> None:
        tracker = RelativeMotion()
        residual_body = (0.0, 0.0, (GRAVITY_MPS2 + 0.05) / GRAVITY_MPS2)
        feed_pointer(tracker, IDENTITY, residual_body, 0.0, 10.0)
        feed_head(tracker, static_range(0.0, 10.0))
        learned = tracker._bias["pointer"]  # noqa: SLF001 - behaviour, not API
        self.assertGreater(float(learned[2]), 0.02)
        self.assertLess(float(learned[2]), 0.07)

    def test_mis_scaled_pointer_rest_is_tolerated(self) -> None:
        """A pointer applying the wrong full-scale factor still tracks."""
        tracker = RelativeMotion()
        scaled = POINTER_REST_G * (4.0 / 3.0)
        state = park(tracker, 0.0, 1.0, pointer_rest_g=scaled)
        assert state is not None
        self.assertTrue(tracker._pointer_static)
        np.testing.assert_allclose(state.position_head_m, SEED, atol=1e-9)
        self.assertTrue(state.holding)

        # A genuine vertical push reads a different magnitude than the
        # learned rest reading even through the wrong scale, so it counts as
        # motion and integrates, with the residual scale error absorbed
        # exactly as a correctly scaled device's is.
        push = (0.0, 0.0, (1.2 + GRAVITY_MPS2) / GRAVITY_MPS2 * 4.0 / 3.0)
        feed_pointer(tracker, IDENTITY, push, 1.0, 1.4)
        state = feed_head(tracker, static_range(1.0, 1.4))
        assert state is not None
        self.assertFalse(tracker._pointer_static)

    def test_reset_returns_to_the_seed(self) -> None:
        tracker = RelativeMotion()
        park(tracker, 0.0, 0.5)
        feed_pointer(tracker, IDENTITY, body_of_world((3.0, 0.0, 0.0)),
                     0.5, 0.8)
        feed_head(tracker, static_range(0.5, 0.8))
        tracker.reset()
        assert tracker.last is None

        park(tracker, 0.0, 0.4)
        state = tracker.last
        assert state is not None
        np.testing.assert_allclose(state.position_head_m, SEED, atol=1e-9)


class PrimingTests(unittest.TestCase):
    """Integration waits for both gates to have been stationary once."""

    def test_unprimed_motion_leaves_the_seed(self) -> None:
        tracker = RelativeMotion()
        # The pointer is in motion from the first sample, so its gate has
        # never closed; even with a parked head nothing may integrate.
        feed_pointer(tracker, IDENTITY, body_of_world((3.0, 0.0, 0.0)),
                     0.0, 1.0)
        state = feed_head(tracker, static_range(0.0, 1.0))
        assert state is not None
        np.testing.assert_allclose(state.position_head_m, SEED, atol=1e-9)
        self.assertFalse(state.pointer_stale)

        # After the pointer parks once, the same motion integrates.
        park(tracker, 1.0, 1.5)
        feed_pointer(tracker, IDENTITY, body_of_world((3.0, 0.0, 0.0)),
                     1.5, 1.7)
        state = feed_head(tracker, static_range(1.5, 1.7))
        assert state is not None
        self.assertGreater(abs(float(state.position_world_m[0])), 0.01)


class DwellTests(unittest.TestCase):
    """The static gate needs a stable reading to hold, not one sample."""

    def _gate(self):
        """Return a fresh gate with the production windows."""
        from audition.tracking import _RestGate

        return _RestGate(0.03, STATIC_DWELL_S)

    def test_dwelling_inside_the_window_is_required(self) -> None:
        gate = self._gate()
        self.assertFalse(gate.update((0.0, 0.0, 1.0), 0.0))
        self.assertFalse(gate.update((0.0, 0.0, 1.0), 0.2))
        self.assertTrue(gate.update((0.0, 0.0, 1.0), 0.3))

    def test_a_rest_axis_learned_tilted_stays_static(self) -> None:
        gate = self._gate()
        rest = np.array([0.25, 0.0, 1.0])
        rest = rest / np.linalg.norm(rest)
        for t in np.arange(0.0, 0.6, 0.05):
            gate.update(tuple(rest), t)
        self.assertTrue(gate.static)
        self.assertTrue(gate.update(tuple(rest), 1.0))

    def test_a_mis_scaled_rest_is_still_rest(self) -> None:
        gate = self._gate()
        scaled = np.array([0.0, 0.0, 4.0 / 3.0])
        for t in np.arange(0.0, 0.6, 0.05):
            gate.update(tuple(scaled), t)
        self.assertTrue(gate.static)
        self.assertAlmostEqual(gate.rest_mag_g, 4.0 / 3.0, places=2)

    def test_a_magnitude_jump_opens_the_gate(self) -> None:
        gate = self._gate()
        for t in np.arange(0.0, 0.5, 0.05):
            gate.update((0.0, 0.0, 1.0), t)
        self.assertTrue(gate.static)
        self.assertFalse(gate.update((0.0, 0.0, 1.1), 0.6))
        self.assertFalse(gate.update((0.0, 0.0, 1.0), 0.8))

    def test_horizontal_tilt_opens_the_gate(self) -> None:
        gate = self._gate()
        for t in np.arange(0.0, 0.5, 0.05):
            gate.update((0.0, 0.0, 1.0), t)
        self.assertTrue(gate.static)
        pushed = (1.0, 0.0, 1.0)
        pushed = np.asarray(pushed) / np.linalg.norm(pushed)
        self.assertFalse(gate.update(tuple(pushed), 0.6))
        self.assertFalse(gate.update((0.0, 0.0, 1.0), 0.8))

    def test_out_of_band_readings_cannot_seed_rest(self) -> None:
        gate = self._gate()
        self.assertFalse(gate.update((0.0, 0.0, 0.2), 0.0))
        self.assertFalse(gate.update((0.0, 0.0, 8.0), 0.1))
        self.assertFalse(gate.static)
        self.assertIsNone(gate.rest_body)


if __name__ == "__main__":
    unittest.main()
