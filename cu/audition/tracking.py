"""Inertial tracking of the pointer's position relative to the head.

This exists for the three.js debug view. The audio placement gets the
pointer's position from the camera marker or the default baseline, which is a
calibrated distance but a coarse model of where the pointer actually is: a
baseline along the beam cannot show the pointer rising above the head or
sweeping around it. This module instead integrates both IMUs' accelerations
and reports the pointer's displacement from the head in metres, which the view
draws directly.

The model matches the situation it debugs. Both IMUs report specific force;
world acceleration removes gravity. The relative acceleration between the two
devices is integrated into relative velocity and then position. On
initialisation the pointer is assumed to sit **on top of the head IMU**, so the
integration starts from a small fixed offset along ``+Z`` and every later
change comes from the IMUs themselves.

The head is the anchor. The reported position is the pointer's displacement in
the **head body frame**, so a translation of the head appears inverted on the
pointer -- if the head moves down and the pointer rests, the pointer is drawn
rising away from the head sphere -- and a rotation of the head revolves the
pointer around it, which is exactly what a head-mounted listener would feel.

Drift is the nature of double integration, so the integration is guarded:

* A device whose specific force stays within a small magnitude and angle of
  its own **learned rest reading** for a quarter second is **stationary**;
  its world acceleration is then taken as exactly zero, and both stationary
  together zeroes the relative velocity too. Learning the reading rather
  than assuming one g means a tilted rest, or a pointer whose accel scale
  the firmware converts wrongly (the fitted unit reads about 1.33 g at
  rest), still counts as a pointer on the desk.
* Integration waits until both gates have been stationary once since the
  last reset, so start-up noise and pre-fusion samples cannot walk the
  position away before anything is known.
* While stationary, each device's gravity residual (the constant world
  acceleration left over at rest) is learned with a slow average and later
  subtracted, which removes the at-rest bias that otherwise integrates fastest.
* Velocity leaks toward zero with a slow time constant, a recognition gap
  between the streams freezes the integration, and the position is clamped to
  a sane radius so a never-moving simulation cannot walk off the screen.

This is a debugging instrument, not evidence. The rendered position is
dead-reckoned and drifts during sustained motion; the camera still owns the
distances the audio actually uses. See the repository's verification policy.
"""

from __future__ import annotations

import math
import time
from dataclasses import dataclass, field

import numpy as np

from .head import HeadSample
from .mahony import Quaternion, quat_to_matrix
from .placement import rotation_z

__all__ = ["RelativeMotion", "TrackedState"]

#: Normal gravity, m/s^2. The IMUs report specific force in g.
GRAVITY_MPS2 = 9.807

#: Pointer offset at initialisation, metres, in the head frame. "On top of the
#: head IMU": the integration is seeded here and only the IMUs move it after.
SEED_OFFSET_M = (0.0, 0.0, 0.15)

#: How far the specific force may wander from the device's learned rest
#: reading in one sample before the rest run breaks, in g. This is an
#: instantaneous tolerance against sensor noise, the gate learns the
#: reference itself, so a pointer whose firmware mis-scales its accel -- the
#: fitted unit reads about 1.33 g at rest -- is tolerated the same way a
#: correctly scaled one is.
STATIC_WINDOW_G = 0.03

#: The latched gate reopens past this angular departure from the learned rest
#: direction, degrees. A slow hand trace at 0.2 m/s tilts the reading by about
#: 1.2 degrees and stays inside; at 1 m/s it reaches 5.8 degrees and opens.
STATIC_ANGLE_DEG = 4.0

#: A reading outside this magnitude band, in g, cannot seed the learned rest
#: reference: at rest every IMU reads near one g upward whatever its tilt,
#: so a near-zero or wildly over-full reading is broken data, not rest.
STEADY_MAG_MIN_G = 0.5
STEADY_MAG_MAX_G = 4.0

#: Fraction of each accepted at-rest reading folded into the learned rest
#: reference, which is what rides out a slow zero-g drift with temperature.
REST_LEARN_PER_STEP = 0.02

#: The magnitude and angle must hold this long before the device counts as
#: stationary. It keeps taps and gait spikes out, seconds.
STATIC_DWELL_S = 0.25

#: A pointer sample older than this, measured at the head sample that uses it,
#: is stale: integration freezes rather than guess where the pointer went.
POINTER_ACCEL_STALE_S = 0.08

#: A gap between head samples longer than this zeroes the velocity and keeps
#: the position, in seconds.
MAX_HEAD_GAP_S = 0.25

#: Velocity decay time constant, seconds. A safety leak, not a sensor.
VELOCITY_LEAK_TAU_S = 2.5

#: The drawn pointer never leaves this radius from the head, metres. It bounds
#: the damage of an uncalibrated or failing accelerometer.
MAX_OFFSET_M = 2.0

#: Gravity-residual learning time constant, seconds.
BIAS_TAU_S = 3.0

#: Reciprocal of the same time constant.
_BIAS_RATE = 1.0 / BIAS_TAU_S


@dataclass(frozen=True)
class TrackedState:
    """One tracked-position sample for the debug view.

    Attributes:
        position_head_m: Pointer displacement from the head in the **head
            body frame**, metres. The view draws the pointer cube here.
        position_world_m: The same displacement in the shared world frame,
            metres, carried for tests and diagnostics.
        holding: Both devices read stationary, so the velocity was zeroed.
        pointer_stale: No recent pointer acceleration, so the last update
            froze the integration instead of guessing.
        clamped: The position hit the maximum radius on this update.
        speed_mps: Magnitude of the tracked relative velocity, m/s.
    """

    position_head_m: np.ndarray
    position_world_m: np.ndarray
    holding: bool
    pointer_stale: bool
    clamped: bool
    speed_mps: float


@dataclass
class _RestGate:
    """Detect a stationary device against its own learned rest reading.

    The gate closes once the specific force has stayed within a small
    magnitude window of the device's learned rest magnitude *and* within a
    small angle of its learned rest direction for a dwell time, and reopens
    the moment either fails. Both references are seeded from the first sane
    reading after a break and then drift slowly with the accepted ones, so a
    device that rests tilted, or one whose accel scale is misconverted --
    the pointer firmware reads about 1.33 g at rest -- closes its gate just
    as a correctly scaled one does, while real motion breaks the run through
    the magnitude or the angle. Acceleration in g is expected.

    Attributes:
        window_g: Sample-to-sample magnitude tolerance, in g, that holds the
            run together.
        dwell_s: How long the reading must hold before the gate closes.
        rest_body: Unit specific-force direction learned at rest, in body
            coordinates, or ``None`` while unsung.
        rest_mag_g: Magnitude learned at rest, in g, or ``None``.
        since: Monotonic time the current rest run began, or ``None``.
        static: Whether the gate is currently closed.
    """

    window_g: float
    dwell_s: float
    rest_body: np.ndarray | None = field(default=None)
    rest_mag_g: float | None = field(default=None)
    since: float | None = field(default=None)
    static: bool = field(default=False)

    def _learn(self, unit_body: np.ndarray, mag_g: float) -> None:
        """Fold one consistent reading into the learned rest reference.

        Args:
            unit_body: The normalised reading, body frame.
            mag_g: The reading's magnitude, in g.

        Returns:
            None.
        """
        if self.rest_body is None:
            self.rest_body = unit_body.copy()
            self.rest_mag_g = mag_g
            return
        blended = self.rest_body * (1.0 - REST_LEARN_PER_STEP) \
            + unit_body * REST_LEARN_PER_STEP
        self.rest_body = blended / float(np.linalg.norm(blended))
        self.rest_mag_g += (mag_g - self.rest_mag_g) * REST_LEARN_PER_STEP

    def update(self, accel_body_g: np.ndarray, timestamp: float) -> bool:
        """Fold one accel sample into the gate.

        Args:
            accel_body_g: Three-vector specific force in g, body frame.
            timestamp: Monotonic seconds for the sample.

        Returns:
            True while the device counts as stationary. A non-finite or
            out-of-band reading breaks the run and re-seeds from it.
        """
        vector = np.asarray(accel_body_g, dtype=float).reshape(3)
        magnitude = (float(np.linalg.norm(vector))
                     if np.all(np.isfinite(vector)) else math.nan)
        if (not np.all(np.isfinite(vector))
                or not STEADY_MAG_MIN_G <= magnitude <= STEADY_MAG_MAX_G):
            self.since = None
            self.static = False
            self.rest_body = None
            self.rest_mag_g = None
            return False

        unit = vector / magnitude
        if self.rest_body is None:
            self._learn(unit, magnitude)
            self.since = timestamp
            return False

        mag_ok = abs(magnitude - self.rest_mag_g) <= self.window_g
        angle_deg = math.degrees(math.acos(
            float(np.clip(np.dot(unit, self.rest_body), -1.0, 1.0))))
        if mag_ok and angle_deg <= STATIC_ANGLE_DEG:
            self._learn(unit, magnitude)
            if self.since is None:
                self.since = timestamp
            if not self.static and timestamp - self.since >= self.dwell_s:
                self.static = True
            return self.static

        # The rest run broke. The direction may genuinely have changed -- the
        # device was set down again in another tilt -- so it re-seeds fully;
        # the magnitude reference must NOT follow breaking samples, because a
        # sustained acceleration otherwise becomes the new rest reading and
        # the gate re-closes mid-motion. It moves only through readings that
        # already agreed.
        self.rest_body = unit.copy()
        self.since = timestamp
        self.static = False
        return False


def _world_accel(quat: Quaternion, accel_body_g: np.ndarray,
                 yaw_offset_rad: float) -> np.ndarray:
    """Convert a specific force reading into linear acceleration.

    Args:
        quat: The device's body-to-world quaternion.
        accel_body_g: Three-vector specific force in g, body frame.
        yaw_offset_rad: Rotation about ``+Z`` that carries this device's world
            frame into the head's, from the yaw alignment; ``0.0`` when the
            frames already agree.

    Returns:
        Linear acceleration in the **head's world frame**, m/s^2. Gravity is
        removed, so a device at rest measures zeros.
    """
    specific = quat_to_matrix(quat) @ np.asarray(accel_body_g, dtype=float).reshape(3)
    world = rotation_z(yaw_offset_rad) @ specific * GRAVITY_MPS2
    world[2] -= GRAVITY_MPS2
    return world


class RelativeMotion:
    """Track the pointer's position relative to the head from both IMUs.

    The class is not thread-safe: call :meth:`on_pointer` for every pointer
    row and :meth:`on_head` for every acceptable head sample, both from the
    pipeline's main loop thread. The yaw offset may change between calls --
    after a re-alignment -- which reorients future samples; already-integrated
    displacement stays where it was, which is acceptable for a debug view.

    Args:
        seed_offset_m: Initial displacement in the head frame, metres. The
            default places the pointer just above the head.
        max_offset_m: Radius the tracked position never exceeds, metres.
    """

    def __init__(self, seed_offset_m: tuple[float, float, float] = SEED_OFFSET_M,
                 max_offset_m: float = MAX_OFFSET_M) -> None:
        self.seed_offset_m = np.asarray(seed_offset_m, dtype=float).reshape(3)
        self.max_offset_m = float(max_offset_m)
        self._position = self.seed_offset_m.copy()
        self._velocity = np.zeros(3)
        self._bias: dict[str, np.ndarray] = {
            "pointer": np.zeros(3), "head": np.zeros(3),
        }
        self._pointer_gate = _RestGate(STATIC_WINDOW_G, STATIC_DWELL_S)
        self._head_gate = _RestGate(STATIC_WINDOW_G, STATIC_DWELL_S)
        self._pointer: tuple[float, Quaternion, np.ndarray] | None = None
        self._head_last: float | None = None
        self._pointer_static = False
        self._head_static = False
        self._pointer_ever = False
        self._head_ever = False
        self._clamped = False
        self.last: TrackedState | None = None

    def on_pointer(self, pointer_quat: Quaternion, accel_body_g: np.ndarray | None,
                   timestamp: float | None = None) -> None:
        """Record one pointer sample for the tracker.

        Args:
            pointer_quat: Body-to-world quaternion from the same row.
            accel_body_g: Specific force in g from the same row, or ``None``
                when the row carried no acceleration.
            timestamp: Monotonic seconds the row was read; ``None`` reads the
                clock now.
        """
        if accel_body_g is None:
            return
        vector = np.asarray(accel_body_g, dtype=float).reshape(3)
        if not np.all(np.isfinite(vector)):
            return
        mark = time.monotonic() if timestamp is None else float(timestamp)
        self._pointer = (mark, pointer_quat, vector)
        self._pointer_static = self._pointer_gate.update(vector, mark)
        if self._pointer_static:
            self._pointer_ever = True

    def correct_position(self, position_head_m: np.ndarray,
                         head_quat: Quaternion,
                         pointer_stale: bool = False) -> TrackedState:
        """Reanchor inertial position to the camera-observed cube centre.

        Args:
            position_head_m: Camera-to-cube centre in the current head body
                frame, metres.
            head_quat: Head-body-to-shared-world orientation at the observation.
            pointer_stale: Whether the pointer IMU sample is stale.

        Returns:
            The corrected displacement in the head frame, metres, ready to use
            as the inertial fallback after the cube leaves camera view.

        Raises:
            ValueError: If the observed position is not a finite 3-vector.
        """
        position = np.asarray(position_head_m, dtype=float).reshape(3)
        if not np.all(np.isfinite(position)):
            raise ValueError("camera position must be a finite 3-vector")
        self._position = quat_to_matrix(head_quat) @ position
        self._clamped = False
        self.last = self._snapshot(pointer_stale, head_quat)
        return self.last

    def on_head(self, sample: HeadSample,
                yaw_offset_rad: float = 0.0) -> TrackedState | None:
        """Integrate one head sample and return the tracked state.

        Args:
            sample: A fresh, valid head sample; its quaternion, accel and
                receive timestamp are all used.
            yaw_offset_rad: Current pointer-to-head-world yaw offset, radians.

        Returns:
            The tracked state, or ``None`` before the first call. The
            acceleration is only meaningful once the fusion has seeded from
            gravity, which the caller guarantees by feeding fresh samples.
        """
        now = float(sample.timestamp)
        pointer_stale = self._pointer is None or now - self._pointer[0] \
            > POINTER_ACCEL_STALE_S
        dt = (0.0 if self._head_last is None else now - self._head_last)
        self._head_last = now

        pointer_stale = self._integrate(sample, yaw_offset_rad, dt, pointer_stale)
        state = self._snapshot(pointer_stale, sample.quaternion)
        self.last = state
        return state

    def _integrate(self, sample: HeadSample, yaw_offset_rad: float,
                   dt: float, pointer_stale: bool) -> bool:
        """Update the gates and the integrator for one head sample.

        Args:
            sample: The head sample being folded in.
            yaw_offset_rad: Pointer world-to-head-world yaw offset, radians.
            dt: Seconds since the previous head sample.
            pointer_stale: Whether the pointer record is too old to trust.

        Returns:
            The pointer_stale flag, unchanged, for the snapshot.
        """
        head_accel = np.asarray(sample.accel_g, dtype=float).reshape(3)
        head_static = self._head_static = \
            self._head_gate.update(head_accel, float(sample.timestamp))
        if head_static:
            self._head_ever = True
        primed = self._pointer_ever and self._head_ever

        if not primed or pointer_stale or dt <= 0.0 or dt > MAX_HEAD_GAP_S:
            if dt > MAX_HEAD_GAP_S:
                self._velocity[:] = 0.0
            return pointer_stale

        accel_head = self._device_accel(sample.quaternion, head_accel,
                                        0.0, "head", head_static)
        mark, pointer_quat, pointer_accel = self._pointer
        accel_pointer = self._device_accel(pointer_quat, pointer_accel,
                                           yaw_offset_rad, "pointer",
                                           self._pointer_static)

        self._velocity += (accel_pointer - accel_head) * dt
        self._velocity *= math.exp(-dt / VELOCITY_LEAK_TAU_S)
        if self._pointer_static and head_static:
            self._velocity[:] = 0.0

        self._position += self._velocity * dt
        radius = float(np.linalg.norm(self._position))
        self._clamped = False
        if radius > self.max_offset_m:
            self._position *= self.max_offset_m / radius
            outward = self._position / self.max_offset_m
            radial_out = float(np.dot(self._velocity, outward))
            if radial_out > 0.0:
                self._velocity -= outward * radial_out
            self._clamped = True
        return pointer_stale

    def _device_accel(self, quat: Quaternion, accel_body_g: np.ndarray,
                      yaw_offset_rad: float, device: str,
                      static: bool) -> np.ndarray:
        """One device's world acceleration with the static gate and bias.

        Args:
            quat: Body-to-world quaternion for the device.
            accel_body_g: Specific force in g, body frame.
            yaw_offset_rad: World-frame yaw correction, radians.
            device: Which device, ``"head"`` or ``"pointer"``, naming the
                bias slot the residual is learned into.
            static: Whether the gate currently reads the device stationary.

        Returns:
            World linear acceleration in the head's world frame, m/s^2;
            exactly zeros for a stationary device.
        """
        if static:
            residual = _world_accel(quat, accel_body_g, yaw_offset_rad)
            bias = self._bias[device]
            bias += (residual - bias) * _BIAS_RATE
            return np.zeros(3)
        return _world_accel(quat, accel_body_g, yaw_offset_rad) - self._bias[device]

    def _snapshot(self, pointer_stale: bool,
                  head_quat: Quaternion) -> TrackedState:
        """Build the published state from the current integration state.

        Args:
            pointer_stale: Whether the pointer record is too old.
            head_quat: The head's body-to-world quaternion; pulling the world
                displacement through its inverse is what anchors the head and
                moves the pointer instead.

        Returns:
            The :class:`TrackedState` with the pointer displacement expressed
            in the head body frame.
        """
        position = quat_to_matrix(head_quat).T @ self._position
        speed = float(np.linalg.norm(self._velocity))
        return TrackedState(
            position_head_m=position,
            position_world_m=self._position.copy(),
            holding=bool(self._pointer_static and self._head_static),
            pointer_stale=bool(pointer_stale),
            clamped=bool(self._clamped),
            speed_mps=speed,
        )

    def reset(self) -> None:
        """Return the integration to its seed exactly as at start-up.

        Returns:
            None. Position, velocity, biases and both gates are cleared; the
            pointer and head records are dropped so nothing stale survives a
            reset intended for a fresh start.
        """
        self._position = self.seed_offset_m.copy()
        self._velocity = np.zeros(3)
        self._bias = {"pointer": np.zeros(3), "head": np.zeros(3)}
        self._pointer_gate = _RestGate(STATIC_WINDOW_G, STATIC_DWELL_S)
        self._head_gate = _RestGate(STATIC_WINDOW_G, STATIC_DWELL_S)
        self._pointer = None
        self._head_last = None
        self._pointer_static = False
        self._head_static = False
        self._pointer_ever = False
        self._head_ever = False
        self._clamped = False
        self.last = None
