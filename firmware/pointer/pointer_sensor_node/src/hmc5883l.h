#pragma once

#include <Arduino.h>
#include <Wire.h>

#include <cstdint>

#include "scaling.h"

/**
 * Minimal register-level HMC5883L driver for the pointer.
 *
 * GY-271 at address 0x1E on the shared I2C bus. Verifies the 'H43' identity at
 * 0x0A..0x0C, configures 75 Hz continuous ±1.3 Ga operation with Config A/B
 * and Mode readback, polls RDY in status register 0x09, and reads the 6-byte
 * X/Z/Y register burst. A QMC5883L
 * at 0x0D is only probed for a diagnostic hint and is never read as an
 * HMC5883L.
 */
class Hmc5883l {
 public:
  /**
   * Read identification registers 0x0A..0x0C and verify 'H', '4', '3'.
   *
   * @return true when all three identity bytes match.
   */
  bool probeIdentity();

  /**
   * Write Config A/B/Mode and verify Config A/B/Mode readback.
   *
   * Config A = 0x18 (1 sample, 75 Hz, normal), Config B = 0x20 (±1.3 Ga,
   * gain 1), Mode = 0x00 (continuous). Mode register 0x02 is read back with
   * Config A/B in one 3-byte burst and must read 0x00, per the HMC5883L
   * register map; hardware readback behaviour is still to be confirmed on
   * the physical GY-271. Requires `probeIdentity()` success.
   *
   * @return true when identity is valid and configuration readback verified.
   */
  bool configure();

  /**
   * Read the status register (0x09).
   *
   * @param[out] status Receives the register byte; bit 0 is RDY.
   * @return true when the register was read.
   */
  bool readStatus(uint8_t &status);

  /**
   * Read and decode the 6-byte data burst at 0x03..0x08 into physical X/Y/Z.
   *
   * Caller must check RDY from `readStatus()` first.
   *
   * @param[out] out Receives the decoded raw sample; untouched on failure.
   * @return true when all 6 bytes were received.
   */
  bool readMeasurement(MagRaw &out);

  /**
   * Probe address 0x0D with a simple address-only I2C transaction.
   *
   * Only used to explain a missing HMC5883L (a QMC5883L clone answers at
   * 0x0D); it is never treated as an HMC5883L data source.
   *
   * @return true when a device ACKed at 0x0D.
   */
  bool probeQmc5883l() const;

  /** @return True when the identity bytes read as 'H43'. */
  bool identityOk() const { return identityOk_; }

  /** @return True when configuration was written and verified. */
  bool configured() const { return configured_; }

  /** @return Identity byte read from 0x0A, or 0 if unread. */
  uint8_t idA() const { return idA_; }
  /** @return Identity byte read from 0x0B, or 0 if unread. */
  uint8_t idB() const { return idB_; }
  /** @return Identity byte read from 0x0C, or 0 if unread. */
  uint8_t idC() const { return idC_; }

  /** @return Cumulative failed register/burst reads. */
  uint32_t readErrors() const { return readErrors_; }

  /** @return Cumulative failed register writes. */
  uint32_t writeErrors() const { return writeErrors_; }

  /** @return Cumulative failed configuration attempts. */
  uint32_t configErrors() const { return configErrors_; }

 private:
  bool writeRegister(uint8_t reg, uint8_t value);
  bool readRegisters(uint8_t reg, uint8_t *out, size_t len);

  uint8_t idA_ = 0;
  uint8_t idB_ = 0;
  uint8_t idC_ = 0;
  bool identityOk_ = false;
  bool configured_ = false;
  uint32_t readErrors_ = 0;
  uint32_t writeErrors_ = 0;
  uint32_t configErrors_ = 0;
};
