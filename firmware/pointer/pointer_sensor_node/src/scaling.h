#pragma once

#include <cstdint>

/**
 * Pure raw-to-physical scaling and burst decoding (no Arduino/ESP32 headers).
 *
 * All conversions are the raw sensor transfer functions with no calibration
 * offsets, no axis mounting correction, and no fusion.
 */

/** One decoded MPU6050 14-byte burst in register order. */
struct ImuRaw {
  int16_t accelX = 0;
  int16_t accelY = 0;
  int16_t accelZ = 0;
  int16_t temp = 0;
  int16_t gyroX = 0;
  int16_t gyroY = 0;
  int16_t gyroZ = 0;
};

/** Scaled MPU6050 sample in physical units (uncalibrated). */
struct ImuScaled {
  float axG = 0.0f;
  float ayG = 0.0f;
  float azG = 0.0f;
  float gxDps = 0.0f;
  float gyDps = 0.0f;
  float gzDps = 0.0f;
  float tempC = 0.0f;
};

/** Magnetometer raw components on the physical X, Y, Z axes. */
struct MagRaw {
  int16_t x = 0;
  int16_t y = 0;
  int16_t z = 0;
};

/** Magnetometer field components in gauss (uncalibrated). */
struct MagGauss {
  float x = 0.0f;
  float y = 0.0f;
  float z = 0.0f;
};

/**
 * Decode 14 burst bytes starting at ACCEL_XOUT_H (0x3B), big-endian pairs:
 * ax, ay, az, temp, gx, gy, gz.
 */
ImuRaw decodeMpu6050Burst(const uint8_t bytes[14]);

/** @return true when every raw field is zero (MPU6050 asleep/reset signature). */
bool imuRawAllZero(const ImuRaw &raw);

/** Scale a decoded MPU6050 burst with the ±4 g / ±500 deg/s settings. */
ImuScaled scaleMpu6050(const ImuRaw &raw);

/** Scale one MPU6050 accelerometer count to g (±4 g: 8192 LSB/g). */
float mpuAccelG(int16_t raw);

/** Scale one MPU6050 gyroscope count to deg/s (±500 deg/s: 65.5 LSB/dps). */
float mpuGyroDps(int16_t raw);

/** Convert one MPU6050 temperature count: raw / 340 + 36.53 degC. */
float mpuTempC(int16_t raw);

/**
 * Convert one 16-bit HMC5883L data word to its signed 12-bit value.
 *
 * The HMC5883L output is a 12-bit two's-complement value; only bits 11..0
 * are the magnitude/sign bits and bit 11 is the sign bit.
 */
int16_t hmcSigned12(uint16_t raw16);

/**
 * Decode 6 burst bytes starting at DATA_X_MSB (0x03) into physical X/Y/Z.
 *
 * Register order is X MSB, X LSB, Z MSB, Z LSB, Y MSB, Y LSB; the result is
 * remapped to x, y, z so callers never see register order as axis order.
 */
MagRaw decodeHmc5883lBurst(const uint8_t bytes[6]);

/** Scale one HMC5883L 12-bit count to gauss at ±1.3 Ga (1090 LSB/Gauss). */
float hmcGauss(int16_t raw);

/** Scale a decoded HMC5883L sample to gauss. */
MagGauss scaleHmc5883l(const MagRaw &raw);
