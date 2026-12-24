#pragma once

#include <cstdint>

/**
 * One step of the pure button-debounce and stream-gating state machine.
 *
 * `press` and `release` are pulses for a single update call. `emitHeld` is
 * true when a held-button telemetry row is due on this step; a `release` step
 * never emits a held row, because the sketch emits the single final btn=0 row
 * itself on that edge.
 */
struct GateStep {
  bool press = false;      ///< Debounced press edge (start ranging, reset live).
  bool release = false;    ///< Debounced release edge (stop ranging, final packet).
  bool emitHeld = false;   ///< Emit one btn=1 row now (telemetry grid due).
};

/**
 * Non-blocking button debounce and stream gating for the pointer.
 *
 * Raw input is `digitalRead(PIN_BUTTON) == LOW` (INPUT_PULLUP, pressed LOW).
 * A level change must remain stable for cfg::BUTTON_DEBOUNCE_MS before it is
 * accepted. Until then the debounced state stays unchanged. The gate starts
 * released; if the button is already held at boot, a press edge appears once
 * the level has been stable for the debounce interval.
 */
class PointerGate {
 public:
  /**
   * Seed the debouncer from the first raw reading.
   *
   * @param nowMs Current millisecond time.
   * @param rawPressed Current raw pressed level.
   */
  void init(uint32_t nowMs, bool rawPressed);

  /**
   * Advance the debounce and evaluate stream gating for one loop pass.
   *
   * @param nowMs Current millisecond time.
   * @param rawPressed Current raw pressed level.
   * @param telemetryDue True when the 10 ms telemetry grid is due.
   * @return Edge pulses and held-emission decision for this step.
   */
  GateStep step(uint32_t nowMs, bool rawPressed, bool telemetryDue);

  /** @return The debounced pressed state (true while streaming is gated on). */
  bool held() const { return stable_; }

  /** @return The last observed raw pressed level. */
  bool raw() const { return raw_; }

 private:
  bool raw_ = false;
  bool stable_ = false;
  uint32_t changedMs_ = 0;
};
