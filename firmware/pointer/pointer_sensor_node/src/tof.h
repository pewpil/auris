#pragma once

#include <Arduino.h>
#include <VL53L1X.h>

#include <cstdint>

/**
 * Button-gated wrapper around the Pololu VL53L1X driver (library 1.3.1).
 *
 * Responsibilities: own the XSHUT hardware reset (10 ms LOW, release HIGH,
 * wait >= 100 ms before I2C traffic), verify the model id 0xEACC at 16-bit
 * register index 0x010F, configure long mode with a 50 ms budget and 50 ms
 * period, and start/stop continuous ranging with the button press window.
 *
 * The wrapper does not start ranging at boot. `startPress()` resets the live
 * range to the no-measurement sentinel and starts continuous ranging when the
 * sensor is initialized; `stopPress()` aborts continuous ranging but keeps the
 * sensor configured/addressable, retaining the last live range for the final
 * release packet. `poll()` is called only on the 5 ms sensor grid while the
 * button is held; `dataReady()` is checked first and `read(false)` is used so
 * the loop never waits on a measurement.
 *
 * Library idioms used: `init()`, `setDistanceMode(Long)`,
 * `setMeasurementTimingBudget(50000)`, `startContinuous(50)`,
 * `stopContinuous()`, `dataReady()`, `read(false)`, and
 * `ranging_data.range_status`. Pololu's `startContinuous()` clears the range
 * interrupt (`SYSTEM__INTERRUPT_CLEAR = 0x01`) before starting, and
 * `stopContinuous()` aborts the range and restores the VHV/phasecal settings;
 * the wrapper relies on those documented library behaviours and tests them on
 * hardware during bring-up.
 */
class Tof {
 public:
  /**
   * Reset the sensor through XSHUT, verify model id 0xEACC, and configure
   * long mode, 50 ms timing budget and 50 ms inter-measurement period.
   *
   * Does not start ranging and does not call `Wire.begin()`. Blocks for the
   * 10 ms XSHUT low time, 100 ms settle time and the library's init/config
   * transactions (this is the one intentionally blocking sensor reset path,
   * used at boot and rate-limited recovery/retry only).
   *
   * @return true when identity, model id and all configuration calls succeed.
   */
  bool begin();

  /**
   * Start a new button press window: reset the live range to sentinel, record
   * the press time and start continuous ranging if initialized.
   *
   * @param nowMs Current `millis()` value.
   */
  void startPress(uint32_t nowMs);

  /**
   * Stop a button press window: abort continuous ranging, keep the sensor
   * configured, and retain the last live range/status for the final release
   * packet. The next `startPress()` resets it to sentinel.
   */
  void stopPress();

  /**
   * Poll the sensor once on the 5 ms grid: check `dataReady()` and, if ready,
   * call `read(false)` and record the result. Must only be called while
   * pressed/ranging.
   *
   * @param nowMs Current `millis()` value.
   */
  void poll(uint32_t nowMs);

  /**
   * @param nowMs Current `millis()` value.
   * @return true when pressed, initialized and no fresh measurement has
   *     arrived for more than cfg::TOF_STALE_MS (prolonged failure to range).
   */
  bool stale(uint32_t nowMs) const;

  /** Clear the live range (used when starting a recovery). */
  void invalidateLive() { liveValid_ = false; }

  /** @return True when the sensor is initialized and configured. */
  bool initialized() const { return initialized_; }

  /** @return True while continuous ranging has been started. */
  bool ranging() const { return ranging_; }

  /** @return True while a press window is active. */
  bool pressed() const { return pressed_; }

  /** @return True once at least one fresh measurement exists in this window. */
  bool hasLiveRange() const { return liveValid_; }

  /** @return Last live range in millimetres; meaningless unless hasLiveRange(). */
  uint16_t rangeMm() const { return rangeMm_; }

  /** @return Last driver range status, or 255 when no live range. */
  uint8_t rangeStatus() const { return liveValid_ ? rangeStatus_ : 255; }

  /**
   * @param nowMs Current `millis()` value.
   * @return Age of the live range in milliseconds, or -1 when none exists.
   */
  int32_t rangeAgeMs(uint32_t nowMs) const;

  /**
   * @param nowMs Current `millis()` value.
   * @return True when a live range exists in the current press window and its
   *     age is at most cfg::TOF_STALE_MS (fresh for flag bit 2).
   */
  bool rangeOk(uint32_t nowMs) const;

  /** @return Identity bytes read at 16-bit index 0x010F, [0]=0xEA [1]=0xCC. */
  const uint8_t *identity() const { return identity_; }

  /** @return True when the four identity bytes were read from the bus. */
  bool identityOk() const { return identityOk_; }

  /** @return True when identity bytes [0..1] equal 0xEA 0xCC (0xEACC). */
  bool modelOk() const { return modelOk_; }

  /** @return Cumulative failed begin() attempts (probe/model/init/config). */
  uint32_t initFailures() const { return initFailures_; }

  /** @return Cumulative failed I2C reads observed in poll(). */
  uint32_t readErrors() const { return readErrors_; }

  /** @return Cumulative failed I2C writes observed in start/stop. */
  uint32_t writeErrors() const { return writeErrors_; }

  /** @return Fresh measurements read since boot. */
  uint32_t samples() const { return samples_; }

 private:
  bool probeIdentity(uint8_t out[4]);

  VL53L1X sensor_{};
  uint8_t identity_[4] = {0, 0, 0, 0};
  bool identityOk_ = false;
  bool modelOk_ = false;
  bool initialized_ = false;
  bool ranging_ = false;
  bool pressed_ = false;
  bool liveValid_ = false;
  uint16_t rangeMm_ = 0;
  uint8_t rangeStatus_ = 255;
  uint32_t lastMeasMs_ = 0;
  uint32_t progressMs_ = 0;
  uint32_t initFailures_ = 0;
  uint32_t readErrors_ = 0;
  uint32_t writeErrors_ = 0;
  uint32_t samples_ = 0;
};
