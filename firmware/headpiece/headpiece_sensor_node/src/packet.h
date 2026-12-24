#pragma once

#include <cstddef>
#include <cstdint>

/**
 * One headpiece telemetry sample as emitted on the `H1,` serial line.
 *
 * Values are raw scaled physical measurements (no calibration offsets, no
 * fusion, no axis mounting correction). When a sensor has never produced a
 * valid sample, its fields stay at zero and its timestamp formats as `-1`;
 * flags then report the sensor as not ok / not fresh.
 */
struct HeadpieceTelemetry {
  uint32_t seq = 0;              ///< Emission sequence, starting at 0.
  uint64_t tUs = 0;              ///< Emission time, monotonic us since boot.

  float axG = 0.0f;              ///< MPU6050 accel X, g (±4 g scale).
  float ayG = 0.0f;              ///< MPU6050 accel Y, g.
  float azG = 0.0f;              ///< MPU6050 accel Z, g.
  float gxDps = 0.0f;            ///< MPU6050 gyro X, deg/s (±500 deg/s scale).
  float gyDps = 0.0f;            ///< MPU6050 gyro Y, deg/s.
  float gzDps = 0.0f;            ///< MPU6050 gyro Z, deg/s.
  float tempC = 0.0f;            ///< MPU6050 die temperature, degC.

  float mxG = 0.0f;              ///< HMC5883L X, gauss (physical X axis).
  float myG = 0.0f;              ///< HMC5883L Y, gauss (physical Y axis).
  float mzG = 0.0f;              ///< HMC5883L Z, gauss (physical Z axis).

  bool hasImu = false;           ///< A valid IMU sample exists (else ts = -1).
  uint64_t imuTUs = 0;           ///< Last valid IMU sample capture time, us.
  bool imuOk = false;            ///< WHO_AM_I/configuration verified + last burst valid non-zero.
  bool imuFresh = false;         ///< IMU sample age <= 20 ms.

  bool hasMag = false;           ///< A valid mag sample exists (else ts = -1).
  uint64_t magTUs = 0;           ///< Last valid mag sample capture time, us.
  bool magOk = false;            ///< HMC5883L identity verified + last read valid.
  bool magFresh = false;         ///< Mag sample age <= 100 ms.

  uint8_t resetReason = 0;       ///< esp_reset_reason() captured once at boot.
};

/** Fixed buffer size that holds the worst-case formatted H1 line plus NUL. */
constexpr size_t kTelemetryLineMax = 256;

/**
 * Build the H1 flags byte (0..255) from the four condition flags.
 * Bits 4..7 are reserved and always 0.
 */
uint8_t telemetryFlags(bool imuOk, bool magOk, bool imuFresh, bool magFresh);

/**
 * Return the commented column header matching `formatTelemetry` field order.
 * Begins with `#` so it is a boot/log line, not telemetry.
 */
const char *telemetryHeader();

/**
 * Format one `H1,` telemetry line without a trailing newline.
 *
 * Field order:
 *   H1,seq,t_us,ax_g,ay_g,az_g,gx_dps,gy_dps,gz_dps,temp_C,
 *   mx_g,my_g,mz_g,imu_t_us,mag_t_us,flags,reset
 *
 * Accel/gyro use 4 decimals, temperature 2 decimals, magnetometer 6 decimals.
 * Missing sample timestamps format as `-1`.
 *
 * @param out Destination buffer; `kTelemetryLineMax` bytes is ample.
 * @param outSize Capacity of `out` in bytes.
 * @param t Telemetry record to format.
 * @return Characters written excluding the NUL terminator, or -1 if the
 *     buffer is too small or formatting fails. `out` is NUL-terminated on
 *     failure when `outSize > 0`.
 */
int formatTelemetry(char *out, size_t outSize, const HeadpieceTelemetry &t);
