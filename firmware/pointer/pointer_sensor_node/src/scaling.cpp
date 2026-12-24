#include "scaling.h"

#include "config.h"

namespace {

/** Decode one big-endian signed 16-bit pair. */
int16_t be16(const uint8_t *p) {
  const uint16_t word = static_cast<uint16_t>((static_cast<uint16_t>(p[0]) << 8) |
                                              static_cast<uint16_t>(p[1]));
  return static_cast<int16_t>(word);
}

}  // namespace

ImuRaw decodeMpu6050Burst(const uint8_t bytes[14]) {
  ImuRaw out{};
  out.accelX = be16(bytes + 0);
  out.accelY = be16(bytes + 2);
  out.accelZ = be16(bytes + 4);
  out.temp = be16(bytes + 6);
  out.gyroX = be16(bytes + 8);
  out.gyroY = be16(bytes + 10);
  out.gyroZ = be16(bytes + 12);
  return out;
}

bool imuRawAllZero(const ImuRaw &raw) {
  return raw.accelX == 0 && raw.accelY == 0 && raw.accelZ == 0 &&
         raw.temp == 0 && raw.gyroX == 0 && raw.gyroY == 0 &&
         raw.gyroZ == 0;
}

float mpuAccelG(int16_t raw) {
  return static_cast<float>(raw) / cfg::MPU_ACCEL_LSB_PER_G;
}

float mpuGyroDps(int16_t raw) {
  return static_cast<float>(raw) / cfg::MPU_GYRO_LSB_PER_DPS;
}

float mpuTempC(int16_t raw) {
  return static_cast<float>(raw) / cfg::MPU_TEMP_LSB_PER_C +
         cfg::MPU_TEMP_OFFSET_C;
}

ImuScaled scaleMpu6050(const ImuRaw &raw) {
  ImuScaled out{};
  out.axG = mpuAccelG(raw.accelX);
  out.ayG = mpuAccelG(raw.accelY);
  out.azG = mpuAccelG(raw.accelZ);
  out.gxDps = mpuGyroDps(raw.gyroX);
  out.gyDps = mpuGyroDps(raw.gyroY);
  out.gzDps = mpuGyroDps(raw.gyroZ);
  out.tempC = mpuTempC(raw.temp);
  return out;
}

int16_t hmcSigned12(uint16_t raw16) {
  const uint16_t value = static_cast<uint16_t>(raw16 & 0x0FFFu);
  if ((value & 0x0800u) != 0) {
    // Sign-extend bit 11 into bits 15..12.
    return static_cast<int16_t>(value | 0xF000u);
  }
  return static_cast<int16_t>(value);
}

MagRaw decodeHmc5883lBurst(const uint8_t bytes[6]) {
  // Register order: X MSB, X LSB, Z MSB, Z LSB, Y MSB, Y LSB.
  const uint16_t xWord = static_cast<uint16_t>(
      (static_cast<uint16_t>(bytes[0]) << 8) | static_cast<uint16_t>(bytes[1]));
  const uint16_t zWord = static_cast<uint16_t>(
      (static_cast<uint16_t>(bytes[2]) << 8) | static_cast<uint16_t>(bytes[3]));
  const uint16_t yWord = static_cast<uint16_t>(
      (static_cast<uint16_t>(bytes[4]) << 8) | static_cast<uint16_t>(bytes[5]));

  MagRaw out{};
  out.x = hmcSigned12(xWord);
  out.y = hmcSigned12(yWord);
  out.z = hmcSigned12(zWord);
  return out;
}

float hmcGauss(int16_t raw) {
  return static_cast<float>(raw) / cfg::HMC_LSB_PER_GAUSS;
}

MagGauss scaleHmc5883l(const MagRaw &raw) {
  MagGauss out{};
  out.x = hmcGauss(raw.x);
  out.y = hmcGauss(raw.y);
  out.z = hmcGauss(raw.z);
  return out;
}
