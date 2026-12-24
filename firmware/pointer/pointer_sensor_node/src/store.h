#pragma once

#include <Arduino.h>
#include <Preferences.h>

#include <cstdint>

#include "fusion.h"

/**
 * Per-device calibration in the sensor's own units.
 *
 * `accelOffsetG` is subtracted from every accelerometer reading, and
 * `gyroBiasDps` from every gyroscope reading, before fusion. The offsets are
 * measured once by `@CAL` with the pointer flat, sensor +Z up and still.
 */
struct Calibration {
  bool valid = false;                    ///< True once a CAL result has been stored.
  Vec3 accelOffsetG{0.0f, 0.0f, 0.0f};    ///< Per-axis accelerometer offset in g.
  Vec3 gyroBiasDps{0.0f, 0.0f, 0.0f};    ///< Per-axis gyro bias in deg/s.
};

/**
 * NVS-backed settings for the pointer in namespace `auris`.
 *
 * Responsibility: load and save the calibration and the boot counter. The
 * store owns the Preferences handle for the lifetime of the sketch; `begin()`
 * must be called once before any other method. Corrupt or absent values fall
 * back to safe defaults.
 */
class Store {
 public:
  /**
   * Open the NVS namespace and load the stored calibration.
   *
   * @return true when the namespace opened; false leaves the store with
   *     defaults and is reported at boot rather than treated as fatal.
   */
  bool begin();

  /** @return The calibration loaded from NVS, valid or not. */
  const Calibration &calibration() const { return cal_; }

  /**
   * Persist a calibration and make it current.
   *
   * Writes all offset keys first and reads them back; only after every offset
   * round-trips does it write and verify the `cal` valid flag. On any failure
   * the stored `cal` flag is cleared/invalidated and `calibration().valid`
   * stays false, so a partial save can never leave a persisted valid flag.
   *
   * @param calibration Offsets to store.
   * @return true when every offset and the valid flag were written and read
   *     back; false leaves in-RAM calibration invalid and best-effort clears
   *     the persisted flag.
   */
  bool saveCalibration(const Calibration &calibration);

  /**
   * Increment and persist the boot counter.
   *
   * Writes the boot key and verifies it by readback, retrying once on failure.
   * If NVS is unavailable or the write/readback still fails, the computed id
   * is returned for this boot but `bootIdPersisted()` is false, so the next
   * reset may repeat it.
   *
   * @return The new boot id, starting at 1 on a factory-fresh namespace.
   *     When NVS is unavailable it returns 1 without persistence.
   */
  uint32_t nextBootId();

  /**
   * @return True when the boot id returned by `nextBootId()` was written and
   *     read back from NVS and has not since been cleared by `clearAll()`.
   */
  bool bootIdPersisted() const { return bootIdPersisted_; }

  /** Erase every key in the namespace, including calibration and boot count. */
  void clearAll();

 private:
  Preferences prefs_{};
  Calibration cal_{};
  bool opened_ = false;
  bool bootIdPersisted_ = false;
};
