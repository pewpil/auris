#pragma once

#include <cstdint>

/**
 * Pure C++ timing helpers (no Arduino/ESP32 headers) for host testing.
 *
 * The ESP32 `micros()` counter is 32-bit and wraps every 2^32 us (~71.6 min).
 * MicrosClock extends it to 64 monotonic microseconds, and the scheduling
 * helpers compare/advance 32-bit deadlines with wrap-safe signed differences.
 */
class MicrosClock {
 public:
  /**
   * Feed one 32-bit `micros()` reading and return the extended time.
   *
   * The first call seeds the extension with the raw reading (microseconds
   * since boot up to that point). Later calls add the unsigned 32-bit delta,
   * which is correct across a single wrap for any interval under 2^32 us.
   *
   * @param microsNow Current 32-bit microsecond counter value.
   * @return Monotonic microseconds since boot.
   */
  uint64_t update(uint32_t microsNow);

  /** @return Last extended microseconds value; 0 before the first update. */
  uint64_t now() const { return total_; }

 private:
  uint32_t last32_ = 0;
  uint64_t total_ = 0;
  bool initialized_ = false;
};

/**
 * Wrap-safe "deadline has been reached" check.
 *
 * @param now Current 32-bit counter value.
 * @param deadline Deadline on the same counter.
 * @return true when now == deadline or now is past deadline.
 */
inline bool reached(uint32_t now, uint32_t deadline) {
  return static_cast<int32_t>(now - deadline) >= 0;
}

/**
 * Advance a periodic deadline after its tick was serviced, skipping missed
 * ticks instead of catching up.
 *
 * The returned deadline is always strictly after `now` and stays on the
 * original deadline grid (whole multiples of `period` from `deadline`), so a
 * late loop does not cause a burst of catch-up ticks. The number of skipped
 * deadlines is added to `missed`.
 *
 * @param deadline Deadline that was just serviced.
 * @param period Period in counter units; must be > 0 and well under 2^31.
 * @param now Current counter value.
 * @param missed In/out count of skipped ticks.
 * @return Next deadline strictly after `now`.
 */
uint32_t advanceDeadline(uint32_t deadline, uint32_t period, uint32_t now,
                         uint32_t &missed);
