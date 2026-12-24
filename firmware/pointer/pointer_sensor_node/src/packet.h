#pragma once

#include <cstddef>
#include <cstdint>

#include "fusion.h"

/**
 * One pointer sample as emitted on the USB `P1,` serial line.
 *
 * Values are calibrated sensor readings (calibration offsets subtracted), the
 * onboard Mahony attitude conclusion, calibrated gyro/accel, raw scaled
 * magnetometer in gauss, and the current button-press ToF range. Before the
 * first valid sample every numeric field is zero and the range fields carry
 * the no-measurement sentinel (-1, 255, -1). `rangeMm < 0`,
 * `rangeStatus == 255` and `rangeAgeMs < 0` mean no live range in the current
 * press window; they are never a plausible zero.
 */
struct PointerPacket {
  uint32_t seq = 0;                 ///< Emission sequence, starting at 0.
  uint64_t tUs = 0;                 ///< Emission time, monotonic us since boot.
  uint32_t bootId = 0;              ///< NVS boot counter, incremented at boot.
  uint8_t button = 0;               ///< 1 while held, 0 on release packet.

  Quat q{0.0f, 0.0f, 0.0f, 0.0f};   ///< Body-to-world quaternion (zeros before first sample).
  EulerDeg euler{0.0f, 0.0f, 0.0f}; ///< Intrinsic ZYX roll/pitch/yaw in degrees.

  Vec3 gyroDps{0.0f, 0.0f, 0.0f};   ///< Calibrated body rate in deg/s.
  Vec3 accelG{0.0f, 0.0f, 0.0f};    ///< Calibrated acceleration in g.
  float tempC = 0.0f;               ///< MPU6050 die temperature in degC.

  float mxG = 0.0f;                 ///< Raw scaled HMC5883L X, gauss.
  float myG = 0.0f;                 ///< Raw scaled HMC5883L Y, gauss.
  float mzG = 0.0f;                 ///< Raw scaled HMC5883L Z, gauss.

  int32_t rangeMm = -1;             ///< ToF range in millimetres, -1 if none.
  uint8_t rangeStatus = 255;        ///< Driver range status, 255 if none.
  int32_t rangeAgeMs = -1;          ///< Age of last live range in ms, -1 if none.

  uint8_t flags = 0;                ///< Bit field, see cfg::FLAG_* constants.
  uint8_t resetReason = 0;          ///< esp_reset_reason() captured at boot.
};

/** Fixed buffer size that holds the worst-case formatted `P1` line plus NUL. */
constexpr size_t kPointerLineMax = 320;

/**
 * Build the pointer flags byte (0..255) from the four condition flags.
 * Bits 4..7 are reserved and always 0.
 */
uint8_t pointerFlags(bool calibrated, bool imuOk, bool tofOk, bool magOk);

/**
 * Return the commented column header matching `formatPointerPacket` field
 * order. Begins with `#P1,` so it is a boot/log line, not telemetry.
 */
const char *packetHeader();

/**
 * Format one `P1,` telemetry line without a trailing newline.
 *
 * Field order:
 *   P1,seq,t_us,boot,btn,qw,qx,qy,qz,roll_deg,pitch_deg,yaw_deg,
 *   gx_dps,gy_dps,gz_dps,ax_g,ay_g,az_g,temp_C,mx_g,my_g,mz_g,
 *   range_mm,range_status,range_age_ms,flags,reset
 *
 * Quaternion 4 decimals; angles, gyro, accel and temperature 2 decimals;
 * magnetometer 6 decimals; flags `0x%02X`. Range sentinel stays
 * `-1,255,-1`.
 *
 * @param out Destination buffer; kPointerLineMax bytes is ample.
 * @param outSize Capacity of `out` in bytes.
 * @param p Packet to serialise.
 * @return Characters written excluding NUL, or -1 if the buffer is too small
 *     or formatting fails. `out` is NUL-terminated on failure when
 *     `outSize > 0`.
 */
int formatPointerPacket(char *out, size_t outSize, const PointerPacket &p);
