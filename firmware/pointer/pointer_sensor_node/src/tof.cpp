#include "tof.h"

#include <Wire.h>

#include "config.h"

bool Tof::begin() {
  initialized_ = false;
  ranging_ = false;
  liveValid_ = false;
  identityOk_ = false;
  modelOk_ = false;

  // Active drive only: never leave XSHUT floating. Hold LOW for the reset
  // pulse, release HIGH, then wait >= 100 ms before any I2C traffic.
  pinMode(cfg::PIN_TOF_XSHUT, OUTPUT);
  digitalWrite(cfg::PIN_TOF_XSHUT, LOW);
  delay(cfg::TOF_XSHUT_LOW_MS);
  digitalWrite(cfg::PIN_TOF_XSHUT, HIGH);
  delay(cfg::TOF_XSHUT_SETTLE_MS);

  identityOk_ = probeIdentity(identity_);
  modelOk_ = identityOk_ && identity_[0] == cfg::TOF_MODEL_ID_MSB &&
             identity_[1] == cfg::TOF_MODEL_ID_LSB;
  if (!identityOk_ || !modelOk_) {
    ++initFailures_;
    return false;
  }

  sensor_.setBus(&Wire);
  bool ok = sensor_.init();
  if (ok) {
    ok = sensor_.setDistanceMode(VL53L1X::Long);
  }
  if (ok) {
    ok = sensor_.setMeasurementTimingBudget(cfg::TOF_BUDGET_US);
  }
  if (!ok) {
    ++initFailures_;
    initialized_ = false;
    return false;
  }

  sensor_.setTimeout(cfg::TOF_TIMEOUT_MS);
  initialized_ = true;
  return true;
}

void Tof::startPress(uint32_t nowMs) {
  pressed_ = true;
  liveValid_ = false;
  progressMs_ = nowMs;
  lastMeasMs_ = nowMs;

  if (initialized_ && !ranging_) {
    sensor_.startContinuous(cfg::TOF_PERIOD_MS);
    if (sensor_.last_status != 0) {
      ++writeErrors_;
      ranging_ = false;
    } else {
      ranging_ = true;
      // startContinuous() clears the range interrupt; if a ready flag is
      // still visible immediately, discard that result so a pre-press
      // measurement can never be presented as fresh in this press window.
      if (sensor_.dataReady()) {
        if (sensor_.last_status != 0) {
          ++readErrors_;
        } else {
          (void)sensor_.read(false);
          if (sensor_.last_status != 0) {
            ++readErrors_;
          }
        }
      }
    }
  }
}

void Tof::stopPress() {
  pressed_ = false;
  if (ranging_) {
    if (initialized_) {
      sensor_.stopContinuous();
      if (sensor_.last_status != 0) {
        ++writeErrors_;
      }
    }
    ranging_ = false;
  }
}

void Tof::poll(uint32_t nowMs) {
  if (!initialized_ || !ranging_) {
    return;
  }

  const bool ready = sensor_.dataReady();
  if (sensor_.last_status != 0) {
    ++readErrors_;
    return;
  }
  if (!ready) {
    return;
  }

  const uint16_t mm = sensor_.read(false);
  if (sensor_.last_status != 0) {
    ++readErrors_;
    return;
  }

  rangeMm_ = mm;
  rangeStatus_ = static_cast<uint8_t>(sensor_.ranging_data.range_status);
  liveValid_ = true;
  lastMeasMs_ = nowMs;
  progressMs_ = nowMs;
  ++samples_;
}

bool Tof::stale(uint32_t nowMs) const {
  return pressed_ && initialized_ &&
         static_cast<uint32_t>(nowMs - progressMs_) > cfg::TOF_STALE_MS;
}

int32_t Tof::rangeAgeMs(uint32_t nowMs) const {
  if (!liveValid_) {
    return -1;
  }
  return static_cast<int32_t>(static_cast<uint32_t>(nowMs - lastMeasMs_));
}

bool Tof::rangeOk(uint32_t nowMs) const {
  if (!liveValid_) {
    return false;
  }
  return static_cast<uint32_t>(nowMs - lastMeasMs_) <= cfg::TOF_STALE_MS;
}

bool Tof::probeIdentity(uint8_t out[4]) {
  out[0] = 0;
  out[1] = 0;
  out[2] = 0;
  out[3] = 0;

  Wire.beginTransmission(cfg::ADDR_VL53L1X);
  Wire.write(static_cast<uint8_t>(0x01));
  Wire.write(static_cast<uint8_t>(0x0F));
  if (Wire.endTransmission(false) != 0) {
    return false;
  }
  if (Wire.requestFrom(cfg::ADDR_VL53L1X, static_cast<size_t>(4)) != 4) {
    while (Wire.available() > 0) {
      (void)Wire.read();
    }
    return false;
  }
  for (uint8_t i = 0; i < 4; ++i) {
    out[i] = static_cast<uint8_t>(Wire.read());
  }
  return true;
}
