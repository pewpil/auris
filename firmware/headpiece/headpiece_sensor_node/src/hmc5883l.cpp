#include "hmc5883l.h"

#include "config.h"

bool Hmc5883l::probeIdentity() {
  uint8_t id[3] = {0, 0, 0};
  const bool readOk = readRegisters(cfg::HMC_REG_ID_A, id, sizeof(id));
  idA_ = readOk ? id[0] : 0;
  idB_ = readOk ? id[1] : 0;
  idC_ = readOk ? id[2] : 0;
  identityOk_ = readOk && idA_ == cfg::HMC_ID_EXPECTED_A &&
                idB_ == cfg::HMC_ID_EXPECTED_B &&
                idC_ == cfg::HMC_ID_EXPECTED_C;
  if (!identityOk_) {
    configured_ = false;
  }
  return identityOk_;
}

bool Hmc5883l::configure() {
  configured_ = false;
  if (!identityOk_) {
    ++configErrors_;
    return false;
  }

  if (!writeRegister(cfg::HMC_REG_CONFIG_A, cfg::HMC_CONFIG_A_75HZ) ||
      !writeRegister(cfg::HMC_REG_CONFIG_B, cfg::HMC_CONFIG_B_1_3GA) ||
      !writeRegister(cfg::HMC_REG_MODE, cfg::HMC_MODE_CONTINUOUS)) {
    ++configErrors_;
    return false;
  }

  uint8_t observedA = 0;
  uint8_t observedB = 0;
  if (!readRegisters(cfg::HMC_REG_CONFIG_A, &observedA, 1) ||
      !readRegisters(cfg::HMC_REG_CONFIG_B, &observedB, 1) ||
      observedA != cfg::HMC_CONFIG_A_75HZ ||
      observedB != cfg::HMC_CONFIG_B_1_3GA) {
    ++configErrors_;
    return false;
  }

  configured_ = true;
  return true;
}

bool Hmc5883l::readStatus(uint8_t &status) {
  return readRegisters(cfg::HMC_REG_STATUS, &status, 1);
}

bool Hmc5883l::readMeasurement(MagRaw &out) {
  uint8_t burst[cfg::HMC_BURST_BYTES];
  if (!readRegisters(cfg::HMC_REG_DATA_X_MSB, burst, sizeof(burst))) {
    return false;
  }
  out = decodeHmc5883lBurst(burst);
  return true;
}

bool Hmc5883l::probeQmc5883l() const {
  Wire.beginTransmission(cfg::ADDR_QMC5883L);
  return Wire.endTransmission() == 0;
}

bool Hmc5883l::writeRegister(uint8_t reg, uint8_t value) {
  Wire.beginTransmission(cfg::ADDR_HMC5883L);
  Wire.write(reg);
  Wire.write(value);
  if (Wire.endTransmission() != 0) {
    ++writeErrors_;
    return false;
  }
  return true;
}

bool Hmc5883l::readRegisters(uint8_t reg, uint8_t *out, size_t len) {
  Wire.beginTransmission(cfg::ADDR_HMC5883L);
  Wire.write(reg);
  if (Wire.endTransmission(false) != 0) {
    ++readErrors_;
    return false;
  }
  const size_t received = Wire.requestFrom(cfg::ADDR_HMC5883L, len);
  if (received != len) {
    while (Wire.available() > 0) {
      (void)Wire.read();
    }
    ++readErrors_;
    return false;
  }
  for (size_t i = 0; i < len; ++i) {
    out[i] = static_cast<uint8_t>(Wire.read());
  }
  return true;
}
