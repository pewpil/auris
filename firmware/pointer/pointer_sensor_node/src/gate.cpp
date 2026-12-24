#include "gate.h"

#include "config.h"

void PointerGate::init(uint32_t nowMs, bool rawPressed) {
  raw_ = rawPressed;
  stable_ = false;
  changedMs_ = nowMs;
}

GateStep PointerGate::step(uint32_t nowMs, bool rawPressed, bool telemetryDue) {
  GateStep out{};
  if (rawPressed != raw_) {
    raw_ = rawPressed;
    changedMs_ = nowMs;
  }

  if (raw_ != stable_ &&
      static_cast<uint32_t>(nowMs - changedMs_) >= cfg::BUTTON_DEBOUNCE_MS) {
    stable_ = raw_;
    if (stable_) {
      out.press = true;
    } else {
      out.release = true;
    }
  }

  out.emitHeld = stable_ && telemetryDue && !out.release;
  return out;
}
