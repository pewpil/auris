#include "store.h"

#include "config.h"

bool Store::begin() {
  opened_ = prefs_.begin(cfg::NVS_NAMESPACE, false);
  cal_ = Calibration{};
  if (!opened_) {
    return false;
  }
  if (!prefs_.getBool("cal", false)) {
    // Offsets without the valid flag are not applied; keep defaults.
    return true;
  }
  cal_.accelOffsetG.x = prefs_.getFloat("ax", 0.0f);
  cal_.accelOffsetG.y = prefs_.getFloat("ay", 0.0f);
  cal_.accelOffsetG.z = prefs_.getFloat("az", 0.0f);
  cal_.gyroBiasDps.x = prefs_.getFloat("gx", 0.0f);
  cal_.gyroBiasDps.y = prefs_.getFloat("gy", 0.0f);
  cal_.gyroBiasDps.z = prefs_.getFloat("gz", 0.0f);
  cal_.valid = true;
  return true;
}

bool Store::saveCalibration(const Calibration &calibration) {
  cal_ = calibration;
  cal_.valid = false;
  if (!opened_) {
    return false;
  }

  // Write every offset before the valid flag, then verify each value by
  // readback. A partial write must never pair cal=true with missing offsets.
  const bool offsetsWritten =
      prefs_.putFloat("ax", calibration.accelOffsetG.x) > 0 &&
      prefs_.putFloat("ay", calibration.accelOffsetG.y) > 0 &&
      prefs_.putFloat("az", calibration.accelOffsetG.z) > 0 &&
      prefs_.putFloat("gx", calibration.gyroBiasDps.x) > 0 &&
      prefs_.putFloat("gy", calibration.gyroBiasDps.y) > 0 &&
      prefs_.putFloat("gz", calibration.gyroBiasDps.z) > 0;
  const bool offsetsVerified =
      offsetsWritten &&
      prefs_.getFloat("ax", 0.0f) == calibration.accelOffsetG.x &&
      prefs_.getFloat("ay", 0.0f) == calibration.accelOffsetG.y &&
      prefs_.getFloat("az", 0.0f) == calibration.accelOffsetG.z &&
      prefs_.getFloat("gx", 0.0f) == calibration.gyroBiasDps.x &&
      prefs_.getFloat("gy", 0.0f) == calibration.gyroBiasDps.y &&
      prefs_.getFloat("gz", 0.0f) == calibration.gyroBiasDps.z;

  bool ok = false;
  if (offsetsVerified) {
    ok = prefs_.putBool("cal", true) > 0 && prefs_.getBool("cal", false);
  }

  if (!ok) {
    // Invalidate any previously persisted flag so a failed save cannot leave
    // a valid flag over mismatched offsets. Prefer remove(); fall back to an
    // explicit false if removal fails.
    if (!prefs_.remove("cal")) {
      (void)prefs_.putBool("cal", false);
    }
    cal_.valid = false;
    return false;
  }

  cal_.valid = true;
  return true;
}

uint32_t Store::nextBootId() {
  bootIdPersisted_ = false;
  if (!opened_) {
    return 1;
  }
  const uint32_t id = prefs_.getUInt("boot", 0U) + 1U;
  bool stored = false;
  for (uint8_t attempt = 0; attempt < 2 && !stored; ++attempt) {
    stored = prefs_.putUInt("boot", id) > 0 &&
             prefs_.getUInt("boot", 0U) == id;
  }
  bootIdPersisted_ = stored;
  return id;
}

void Store::clearAll() {
  if (opened_) {
    prefs_.clear();
  }
  cal_ = Calibration{};
  bootIdPersisted_ = false;
}
