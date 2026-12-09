#include "head_imu.h"

#include <algorithm>

namespace {

/** Register addresses used by this driver. */
constexpr uint8_t kRegSmplrtDiv = 0x19;
constexpr uint8_t kRegConfig = 0x1A;
constexpr uint8_t kRegGyroConfig = 0x1B;
constexpr uint8_t kRegAccelConfig = 0x1C;
constexpr uint8_t kRegAccelXoutH = 0x3B;
constexpr uint8_t kRegPwrMgmt1 = 0x6B;
constexpr uint8_t kRegWhoAmI = 0x75;

/** Configuration values: gyro PLL, 44 Hz DLPF, ±250 deg/s, ±2 g, 200 Hz. */
constexpr uint8_t kPwrWakePll = 0x01;
constexpr uint8_t kDlpf44Hz = 0x03;
constexpr uint8_t kGyro250Dps = 0x00;
constexpr uint8_t kAccel2G = 0x00;
constexpr uint8_t kSmplrtDiv200Hz = 0x04;

/** Full-scale conversion for the configured ranges. */
constexpr float kAccelLsbPerG = 16384.0f;
constexpr float kGyroLsbPerDps = 131.0f;

/** Spread limits above which a calibration window is reported as unsteady. */
constexpr float kMaxGyroSpreadDps = 8.0f;
constexpr float kMaxAccelSpreadG = 0.35f;

}  // namespace

bool HeadImu::begin(uint8_t sda, uint8_t scl, uint8_t address) {
  address_ = address;
  Wire.begin(sda, scl);
  Wire.setClock(400000);

  uint8_t value = 0;
  if (!readRegister(kRegWhoAmI, value)) {
    return false;
  }
  whoAmI_ = value;
  // Clones occasionally answer a different identity byte; an ACK is what
  // matters, and the observed byte is kept for the boot log.
  return true;
}

bool HeadImu::configure() {
  if (!writeRegister(kRegPwrMgmt1, clock_)) {
    return false;
  }
  // The oscillator needs a moment before the first sample is valid.
  delay(10);
  if (!writeRegister(kRegConfig, kDlpf44Hz) ||
      !writeRegister(kRegGyroConfig, kGyro250Dps) ||
      !writeRegister(kRegAccelConfig, kAccel2G) ||
      !writeRegister(kRegSmplrtDiv, kSmplrtDiv200Hz)) {
    return false;
  }

  const struct {
    uint8_t reg;
    uint8_t expected;
  } checks[] = {
      {kRegPwrMgmt1, clock_},
      {kRegConfig, kDlpf44Hz},
      {kRegGyroConfig, kGyro250Dps},
      {kRegAccelConfig, kAccel2G},
      {kRegSmplrtDiv, kSmplrtDiv200Hz},
  };
  for (const auto &check : checks) {
    uint8_t observed = 0;
    if (!readRegister(check.reg, observed) || observed != check.expected) {
      return false;
    }
  }

  HeadReading probe;
  if (!read(probe)) {
    return false;
  }
  if (!probe.allZero()) {
    return true;
  }

  // A clone whose gyro PLL never starts answers the registers but leaves the
  // measurement registers at zero. The internal 8 MHz oscillator is the
  // datasheet's fallback and is stable enough for a head once the gyro bias is
  // measured.
  if (clock_ != 0x00) {
    clock_ = 0x00;
    if (!writeRegister(kRegPwrMgmt1, clock_)) {
      return false;
    }
    delay(10);
    if (read(probe) && !probe.allZero()) {
      return true;
    }
  }
  return false;
}

bool HeadImu::read(HeadReading &out) {
  Wire.beginTransmission(address_);
  Wire.write(kRegAccelXoutH);
  if (Wire.endTransmission(false) != 0) {
    ++readErrors_;
    return false;
  }

  const uint8_t received = Wire.requestFrom(address_, static_cast<uint8_t>(14));
  if (received != 14) {
    while (Wire.available() > 0) {
      Wire.read();
    }
    ++readErrors_;
    return false;
  }

  uint8_t burst[14];
  for (uint8_t i = 0; i < 14; ++i) {
    burst[i] = static_cast<uint8_t>(Wire.read());
  }

  const int16_t ax = static_cast<int16_t>((burst[0] << 8) | burst[1]);
  const int16_t ay = static_cast<int16_t>((burst[2] << 8) | burst[3]);
  const int16_t az = static_cast<int16_t>((burst[4] << 8) | burst[5]);
  const int16_t temp = static_cast<int16_t>((burst[6] << 8) | burst[7]);
  const int16_t gx = static_cast<int16_t>((burst[8] << 8) | burst[9]);
  const int16_t gy = static_cast<int16_t>((burst[10] << 8) | burst[11]);
  const int16_t gz = static_cast<int16_t>((burst[12] << 8) | burst[13]);

  out.axG = static_cast<float>(ax) / kAccelLsbPerG;
  out.ayG = static_cast<float>(ay) / kAccelLsbPerG;
  out.azG = static_cast<float>(az) / kAccelLsbPerG;
  out.gxDps = static_cast<float>(gx) / kGyroLsbPerDps;
  out.gyDps = static_cast<float>(gy) / kGyroLsbPerDps;
  out.gzDps = static_cast<float>(gz) / kGyroLsbPerDps;
  out.tempC = static_cast<float>(temp) / 340.0f + 36.53f;
  return true;
}

bool HeadImu::calibrate(HeadCalibration &out, uint16_t samples,
                        uint16_t periodMs) {
  double sumAx = 0.0, sumAy = 0.0, sumAz = 0.0;
  double sumGx = 0.0, sumGy = 0.0, sumGz = 0.0;
  float minAx = 1.0e9f, maxAx = -1.0e9f;
  float minAy = 1.0e9f, maxAy = -1.0e9f;
  float minAz = 1.0e9f, maxAz = -1.0e9f;
  float minGx = 1.0e9f, maxGx = -1.0e9f;
  float minGy = 1.0e9f, maxGy = -1.0e9f;
  float minGz = 1.0e9f, maxGz = -1.0e9f;
  uint16_t accepted = 0;

  for (uint16_t i = 0; i < samples; ++i) {
    HeadReading r;
    if (read(r) && !r.allZero()) {
      sumAx += r.axG;
      sumAy += r.ayG;
      sumAz += r.azG;
      sumGx += r.gxDps;
      sumGy += r.gyDps;
      sumGz += r.gzDps;
      minAx = std::min(minAx, r.axG);
      maxAx = std::max(maxAx, r.axG);
      minAy = std::min(minAy, r.ayG);
      maxAy = std::max(maxAy, r.ayG);
      minAz = std::min(minAz, r.azG);
      maxAz = std::max(maxAz, r.azG);
      minGx = std::min(minGx, r.gxDps);
      maxGx = std::max(maxGx, r.gxDps);
      minGy = std::min(minGy, r.gyDps);
      maxGy = std::max(maxGy, r.gyDps);
      minGz = std::min(minGz, r.gzDps);
      maxGz = std::max(maxGz, r.gzDps);
      ++accepted;
    }
    delay(periodMs);
  }

  if (accepted == 0) {
    out.valid = false;
    return false;
  }

  const float n = static_cast<float>(accepted);
  out.axG = static_cast<float>(sumAx / n);
  out.ayG = static_cast<float>(sumAy / n);
  // The expected still reading is (0, 0, 1) g because the sensor is Z-up.
  out.azG = static_cast<float>(sumAz / n) - 1.0f;
  out.gxDps = static_cast<float>(sumGx / n);
  out.gyDps = static_cast<float>(sumGy / n);
  out.gzDps = static_cast<float>(sumGz / n);

  out.accelSpreadG = std::max(std::max(maxAx - minAx, maxAy - minAy),
                              maxAz - minAz);
  out.gyroSpreadDps = std::max(std::max(maxGx - minGx, maxGy - minGy),
                               maxGz - minGz);
  out.valid = out.gyroSpreadDps <= kMaxGyroSpreadDps &&
              out.accelSpreadG <= kMaxAccelSpreadG;
  return true;
}

bool HeadImu::writeRegister(uint8_t reg, uint8_t value) {
  Wire.beginTransmission(address_);
  Wire.write(reg);
  Wire.write(value);
  return Wire.endTransmission() == 0;
}

bool HeadImu::readRegister(uint8_t reg, uint8_t &value) {
  Wire.beginTransmission(address_);
  Wire.write(reg);
  if (Wire.endTransmission(false) != 0) {
    return false;
  }
  if (Wire.requestFrom(address_, static_cast<uint8_t>(1)) != 1) {
    return false;
  }
  value = static_cast<uint8_t>(Wire.read());
  return true;
}
