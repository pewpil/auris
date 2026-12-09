#pragma once

#include <Arduino.h>
#include <Wire.h>

#include <cstdint>

/**
 * One MPU6050 sample in the sensor's own axes.
 *
 * The values are not mapped to the head frame and not bias-corrected; the compute
 * unit applies its mounting map and the calibration below. Units are g for
 * acceleration, degrees per second for angular rate, and degrees Celsius for the
 * die temperature.
 */
struct HeadReading {
  float axG = 0.0f;   ///< Acceleration along the sensor X axis, g.
  float ayG = 0.0f;   ///< Acceleration along the sensor Y axis, g.
  float azG = 0.0f;   ///< Acceleration along the sensor Z axis, g.
  float gxDps = 0.0f; ///< Angular rate about the sensor X axis, deg/s.
  float gyDps = 0.0f; ///< Angular rate about the sensor Y axis, deg/s.
  float gzDps = 0.0f; ///< Angular rate about the sensor Z axis, deg/s.
  float tempC = 0.0f; ///< Die temperature, degrees Celsius.

  /**
   * @return true when every motion value is zero, the signature of an MPU6050
   *     that has reset into sleep rather than one that is genuinely still.
   */
  bool allZero() const {
    return axG == 0.0f && ayG == 0.0f && azG == 0.0f &&
           gxDps == 0.0f && gyDps == 0.0f && gzDps == 0.0f;
  }
};

/**
 * Offsets measured while the sensor is still.
 *
 * `axG`/`ayG`/`azG` are subtracted from every later acceleration reading, and the
 * three rate fields from every later gyro reading. The accelerometer offset
 * assumes the sensor was Z-up and still during calibration, so the expected
 * reading was `(0, 0, 1) g`; a head that was not level at boot biases the tilt
 * reference, not the yaw.
 */
struct HeadCalibration {
  bool valid = false;             ///< True when the measurement window was steady.
  float axG = 0.0f;               ///< X accelerometer offset, g.
  float ayG = 0.0f;               ///< Y accelerometer offset, g.
  float azG = 0.0f;               ///< Z accelerometer offset, g.
  float gxDps = 0.0f;             ///< X gyro bias, deg/s.
  float gyDps = 0.0f;             ///< Y gyro bias, deg/s.
  float gzDps = 0.0f;             ///< Z gyro bias, deg/s.
  float gyroSpreadDps = 0.0f;     ///< Worst per-axis peak-to-peak rate, deg/s.
  float accelSpreadG = 0.0f;      ///< Worst per-axis peak-to-peak acceleration, g.
};

/**
 * Minimal register-level MPU6050 driver for the head-mounted sensor.
 *
 * Responsibility: start the I2C bus on the bridge's free pins, wake the part,
 * apply the ranges and filter this project expects, read the 14-byte burst, and
 * measure the still offsets. It performs no fusion and no axis mapping; those
 * belong to the compute unit.
 *
 * The driver is bound to the Arduino `Wire` instance. It is deliberately
 * separate from the pointer's copy because the pointer uses ±500 deg/s and ±4 g
 * for a handheld device, while the head uses ±250 deg/s and ±2 g for gentler
 * motion. A read failure is counted and never becomes a fabricated sample.
 */
class HeadImu {
 public:
  /**
   * Start the bus and probe the part.
   *
   * @param sda GPIO number for I2C data.
   * @param scl GPIO number for I2C clock.
   * @param address 7-bit address; 0x68 with AD0 grounded.
   * @return true when the identity register acknowledged.
   */
  bool begin(uint8_t sda, uint8_t scl, uint8_t address = 0x68);

  /**
   * Wake the part, write the configuration registers, and verify them.
   *
   * Selects the gyro PLL clock, clears sleep, sets a 44 Hz DLPF, ±250 deg/s,
   * ±2 g, and a 200 Hz internal sample rate. A read-back mismatch or an
   * all-zero probe burst is a failure.
   *
   * @return true when every write and the probe burst are good.
   */
  bool configure();

  /**
   * Read and decode one 14-byte burst from `ACCEL_XOUT_H`.
   *
   * @param[out] out Receives the sample; untouched on failure.
   * @return true when all 14 bytes arrived.
   */
  bool read(HeadReading &out);

  /**
   * Average the sensor while it is still and return the offsets to subtract.
   *
   * The accelerometer offset assumes the sensor is Z-up, so the expected mean is
   * `(0, 0, 1) g`. The spread fields describe how still the window was; a large
   * spread means the offsets are poor, not that the sensor is broken.
   *
   * @param[out] out Receives the offsets and spreads.
   * @param samples Number of samples in the window.
   * @param periodMs Delay between samples, milliseconds.
   * @return true when at least one sample was read.
   */
  bool calibrate(HeadCalibration &out, uint16_t samples = 200,
                 uint16_t periodMs = 10);

  /** @return The `WHO_AM_I` byte observed at `begin()`, 0 if unread. */
  uint8_t whoAmI() const { return whoAmI_; }

  /** @return Cumulative failed reads since boot. */
  uint32_t readErrors() const { return readErrors_; }

  /** @return The `PWR_MGMT_1` clock source in use: 0x01 PLL or 0x00 internal. */
  uint8_t clockSource() const { return clock_; }

 private:
  /**
   * Write one register.
   *
   * @param reg Register address.
   * @param value Byte to write.
   * @return true when the transfer was acknowledged.
   */
  bool writeRegister(uint8_t reg, uint8_t value);

  /**
   * Read one register.
   *
   * @param reg Register address.
   * @param[out] value Receives the byte.
   * @return true when the transfer completed.
   */
  bool readRegister(uint8_t reg, uint8_t &value);

  uint8_t address_ = 0x68;
  uint8_t whoAmI_ = 0;
  uint8_t clock_ = 0x01;
  uint32_t readErrors_ = 0;
};
