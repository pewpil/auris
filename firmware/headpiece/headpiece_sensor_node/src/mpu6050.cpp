#include "mpu6050.h"

#include "config.h"

bool Mpu6050::probe() {
  uint8_t value = 0;
  const bool readOk = readRegister(cfg::MPU_REG_WHO_AM_I, value);
  whoAmI_ = readOk ? value : 0;
  identityOk_ = readOk && (value == cfg::MPU_WHO_AM_I_EXPECTED);
  if (!identityOk_) {
    configured_ = false;
  }
  return identityOk_;
}

bool Mpu6050::configure(bool resetDevice) {
  configured_ = false;
  if (!identityOk_) {
    ++configErrors_;
    return false;
  }

  if (resetDevice) {
    if (!writeRegister(cfg::MPU_REG_PWR_MGMT_1, cfg::MPU_PWR_RESET)) {
      ++configErrors_;
      return false;
    }
    delay(cfg::MPU_BOOT_RESET_DELAY_MS);
  }

  if (!writeRegister(cfg::MPU_REG_PWR_MGMT_1, cfg::MPU_PWR_WAKE_PLLCLOCK)) {
    ++configErrors_;
    return false;
  }
  if (resetDevice) {
    // The oscillator/gyro PLL needs a moment before configuration and samples.
    delay(cfg::MPU_BOOT_WAKE_DELAY_MS);
  }

  if (!writeRegister(cfg::MPU_REG_CONFIG, cfg::MPU_CONFIG_DLPF_94HZ) ||
      !writeRegister(cfg::MPU_REG_SMPLRT_DIV, cfg::MPU_SMPLRT_DIV_200HZ) ||
      !writeRegister(cfg::MPU_REG_GYRO_CONFIG, cfg::MPU_GYRO_CONFIG_500DPS) ||
      !writeRegister(cfg::MPU_REG_ACCEL_CONFIG, cfg::MPU_ACCEL_CONFIG_4G)) {
    ++configErrors_;
    return false;
  }

  const struct {
    uint8_t reg;
    uint8_t expected;
  } checks[] = {
      {cfg::MPU_REG_PWR_MGMT_1, cfg::MPU_PWR_WAKE_PLLCLOCK},
      {cfg::MPU_REG_CONFIG, cfg::MPU_CONFIG_DLPF_94HZ},
      {cfg::MPU_REG_SMPLRT_DIV, cfg::MPU_SMPLRT_DIV_200HZ},
      {cfg::MPU_REG_GYRO_CONFIG, cfg::MPU_GYRO_CONFIG_500DPS},
      {cfg::MPU_REG_ACCEL_CONFIG, cfg::MPU_ACCEL_CONFIG_4G},
  };
  for (const auto &check : checks) {
    uint8_t observed = 0;
    if (!readRegister(check.reg, observed) || observed != check.expected) {
      ++configErrors_;
      return false;
    }
  }

  configured_ = true;
  return true;
}

bool Mpu6050::readBurst(ImuRaw &out) {
  uint8_t burst[cfg::MPU_BURST_BYTES];
  if (!readRegisters(cfg::MPU_REG_BURST, burst, sizeof(burst))) {
    return false;
  }
  out = decodeMpu6050Burst(burst);
  return true;
}

bool Mpu6050::writeRegister(uint8_t reg, uint8_t value) {
  Wire.beginTransmission(cfg::ADDR_MPU6050);
  Wire.write(reg);
  Wire.write(value);
  if (Wire.endTransmission() != 0) {
    ++writeErrors_;
    return false;
  }
  return true;
}

bool Mpu6050::readRegister(uint8_t reg, uint8_t &value) {
  return readRegisters(reg, &value, 1);
}

bool Mpu6050::readRegisters(uint8_t reg, uint8_t *out, size_t len) {
  Wire.beginTransmission(cfg::ADDR_MPU6050);
  Wire.write(reg);
  if (Wire.endTransmission(false) != 0) {
    ++readErrors_;
    return false;
  }
  const size_t received = Wire.requestFrom(cfg::ADDR_MPU6050, len);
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
