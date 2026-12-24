#pragma once

#include <Arduino.h>
#include <Wire.h>

#include <cstdint>

#include "scaling.h"

/**
 * Minimal register-level MPU6050 driver for the pointer.
 *
 * GY-521 at address 0x68 with AD0 grounded. It verifies WHO_AM_I == 0x68,
 * applies the configuration registers, reads the 14-byte measurement burst,
 * and counts I2C/configuration errors. Calibration offsets and fusion live
 * outside the driver (scaling.cpp, fusion.cpp, sketch).
 */
class Mpu6050 {
 public:
  /**
   * Read WHO_AM_I and check identity == 0x68.
   *
   * @return true when the identity byte equals the expected 0x68.
   */
  bool probe();

  /**
   * Wake the part and write/verify its configuration registers.
   *
   * Writes PWR_MGMT_1 = 0x01, CONFIG = 0x02, SMPLRT_DIV = 4,
   * GYRO_CONFIG = 0x08 (±500 deg/s), ACCEL_CONFIG = 0x08 (±4 g), then reads
   * every register back and verifies it. When `resetDevice` is true (boot
   * only) it first writes PWR_MGMT_1 = 0x80 and waits the conservative
   * boot-only settling delays cfg::MPU_BOOT_RESET_DELAY_MS (100 ms after
   * device reset) and cfg::MPU_BOOT_WAKE_DELAY_MS (100 ms after wake/PLL
   * select). Retries pass false so the loop is never blocked by reset delays.
   *
   * @param resetDevice True only for the boot initialization.
   * @return true when identity is valid and all writes/readbacks verified.
   */
  bool configure(bool resetDevice);

  /**
   * Read and decode one 14-byte burst starting at ACCEL_XOUT_H (0x3B).
   *
   * @param[out] out Receives the decoded raw burst; untouched on failure.
   * @return true when all 14 bytes were received.
   */
  bool readBurst(ImuRaw &out);

  /** @return Last WHO_AM_I byte observed, 0 if the read failed. */
  uint8_t whoAmI() const { return whoAmI_; }

  /** @return True when WHO_AM_I was read as 0x68. */
  bool identityOk() const { return identityOk_; }

  /** @return True when configuration was written and verified. */
  bool configured() const { return configured_; }

  /** @return Cumulative failed register/burst reads. */
  uint32_t readErrors() const { return readErrors_; }

  /** @return Cumulative failed register writes. */
  uint32_t writeErrors() const { return writeErrors_; }

  /** @return Cumulative failed configure/probe-burst attempts. */
  uint32_t configErrors() const { return configErrors_; }

 private:
  bool writeRegister(uint8_t reg, uint8_t value);
  bool readRegister(uint8_t reg, uint8_t &value);
  bool readRegisters(uint8_t reg, uint8_t *out, size_t len);

  uint8_t whoAmI_ = 0;
  bool identityOk_ = false;
  bool configured_ = false;
  uint32_t readErrors_ = 0;
  uint32_t writeErrors_ = 0;
  uint32_t configErrors_ = 0;
};
