#include "clock.h"

uint64_t MicrosClock::update(uint32_t microsNow) {
  if (!initialized_) {
    initialized_ = true;
    last32_ = microsNow;
    total_ = static_cast<uint64_t>(microsNow);
    return total_;
  }
  // Unsigned subtraction wraps mod 2^32, so the delta is correct when the
  // counter crosses 0xFFFFFFFF -> 0x00000000.
  const uint32_t delta = microsNow - last32_;
  total_ += static_cast<uint64_t>(delta);
  last32_ = microsNow;
  return total_;
}

uint32_t advanceDeadline(uint32_t deadline, uint32_t period, uint32_t now,
                         uint32_t &missed) {
  uint32_t next = deadline + period;
  if (reached(now, next)) {
    const uint32_t behind = now - next;
    const uint32_t skipped = behind / period + 1u;
    next += skipped * period;
    missed += skipped;
  }
  return next;
}
