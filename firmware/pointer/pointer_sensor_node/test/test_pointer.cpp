// Host-side tests for the pure pointer firmware modules.
//
// No Arduino/ESP32 headers and no I2C hardware are needed: this exercises
// scaling, magnetometer register-order remapping, quaternion/Euler helpers,
// Mahony convergence and unit norm, calibration offset maths, the micros wrap
// extension and no-catch-up deadline advance, button debounce/stream gating,
// P1 formatting/header/flags/sentinels, and the worst-case line length and
// serial throughput.
//
// From firmware/pointer/pointer_sensor_node:
//   g++ -std=c++17 -Wall -Wextra -O2 test/test_pointer.cpp src/scaling.cpp
//       src/fusion.cpp src/packet.cpp src/clock.cpp src/gate.cpp
//       -o /tmp/opencode/pointer-fw/test_pointer
//   /tmp/opencode/pointer-fw/test_pointer

#include "../src/clock.h"
#include "../src/config.h"
#include "../src/fusion.h"
#include "../src/gate.h"
#include "../src/packet.h"
#include "../src/scaling.h"

#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstring>

// ---------------------------------------------------------------------------
// Config constant assertions.
// ---------------------------------------------------------------------------

static_assert(cfg::PIN_I2C_SDA == 21, "pointer I2C SDA must be GPIO21");
static_assert(cfg::PIN_I2C_SCL == 22, "pointer I2C SCL must be GPIO22");
static_assert(cfg::PIN_TOF_XSHUT == 27, "pointer ToF XSHUT must be GPIO27");
static_assert(cfg::PIN_BUTTON == 18, "pointer button must be GPIO18");
static_assert(cfg::PIN_LED == 2, "pointer onboard LED must be GPIO2");
static_assert(cfg::I2C_CLOCK_HZ == 400000u, "I2C clock must be 400 kHz");
static_assert(cfg::SERIAL_BAUD == 460800u, "serial baud must be 460800");
static_assert(cfg::ADDR_MPU6050 == 0x68, "MPU6050 address must be 0x68");
static_assert(cfg::ADDR_HMC5883L == 0x1E, "HMC5883L address must be 0x1E");
static_assert(cfg::ADDR_QMC5883L == 0x0D, "QMC5883L probe address must be 0x0D");
static_assert(cfg::ADDR_VL53L1X == 0x29, "VL53L1X address must be 0x29");

static_assert(cfg::SENSOR_PERIOD_US == 5000u, "sensor grid must be 5 ms");
static_assert(cfg::TELEMETRY_PERIOD_US == 10000u,
              "telemetry grid must be 10 ms");
static_assert(cfg::HEADER_PERIOD_MS == 5000u, "header repeat must be 5 s");
static_assert(cfg::SENSOR_RETRY_INTERVAL_MS == 1000u,
              "sensor retry must be 1 s");
static_assert(cfg::BUTTON_DEBOUNCE_MS == 15u, "button debounce must be 15 ms");

static_assert(cfg::MPU_WHO_AM_I_EXPECTED == 0x68, "MPU6050 WHO_AM_I");
static_assert(cfg::MPU_PWR_RESET == 0x80, "MPU6050 reset value");
static_assert(cfg::MPU_PWR_WAKE_PLLCLOCK == 0x01, "MPU6050 wake value");
static_assert(cfg::MPU_CONFIG_DLPF_94HZ == 0x02, "MPU6050 CONFIG value");
static_assert(cfg::MPU_SMPLRT_DIV_200HZ == 4, "MPU6050 SMPLRT_DIV value");
static_assert(cfg::MPU_GYRO_CONFIG_500DPS == 0x08, "MPU6050 GYRO_CONFIG value");
static_assert(cfg::MPU_ACCEL_CONFIG_4G == 0x08, "MPU6050 ACCEL_CONFIG value");
static_assert(cfg::MPU_ACCEL_LSB_PER_G == 8192.0f, "MPU6050 ±4 g LSB/g");
static_assert(cfg::MPU_GYRO_LSB_PER_DPS == 65.5f, "MPU6050 ±500 dps LSB/dps");
static_assert(cfg::MPU_TEMP_LSB_PER_C == 340.0f, "MPU6050 temp LSB/C");
static_assert(cfg::MPU_TEMP_OFFSET_C > 36.52f &&
                  cfg::MPU_TEMP_OFFSET_C < 36.54f,
              "MPU6050 temp offset 36.53 C");
static_assert(cfg::MPU_ZERO_BURSTS_BEFORE_RECONFIG == 20u,
              "MPU6050 zero-burst threshold");
static_assert(cfg::MPU_BURST_BYTES == 14u, "MPU6050 burst length");
static_assert(cfg::MPU_BOOT_RESET_DELAY_MS >= 100u,
              "MPU6050 boot reset delay conservative (>= 100 ms)");
static_assert(cfg::MPU_BOOT_WAKE_DELAY_MS >= 100u,
              "MPU6050 boot wake delay conservative (>= 100 ms)");

static_assert(cfg::HMC_CONFIG_A_75HZ == 0x18, "HMC5883L Config A value");
static_assert(cfg::HMC_CONFIG_B_1_3GA == 0x20, "HMC5883L Config B value");
static_assert(cfg::HMC_MODE_CONTINUOUS == 0x00, "HMC5883L Mode value");
static_assert(cfg::HMC_ID_EXPECTED_A == 0x48, "HMC5883L ID 'H'");
static_assert(cfg::HMC_ID_EXPECTED_B == 0x34, "HMC5883L ID '4'");
static_assert(cfg::HMC_ID_EXPECTED_C == 0x33, "HMC5883L ID '3'");
static_assert(cfg::HMC_LSB_PER_GAUSS == 1090.0f, "HMC5883L LSB/gauss");
static_assert(cfg::HMC_BURST_BYTES == 6u, "HMC5883L burst length");
static_assert(cfg::HMC_STATUS_RDY == 0x01, "HMC5883L RDY bit");

static_assert(cfg::TOF_MODEL_ID_MSB == 0xEA, "VL53L1X model id MSB");
static_assert(cfg::TOF_MODEL_ID_LSB == 0xCC, "VL53L1X model id LSB");
static_assert(cfg::TOF_BUDGET_US == 50000u, "VL53L1X 50 ms budget");
static_assert(cfg::TOF_PERIOD_MS == 50u, "VL53L1X 50 ms period");
static_assert(cfg::TOF_STALE_MS == 600u, "VL53L1X stale window 600 ms");
static_assert(cfg::TOF_XSHUT_LOW_MS == 10u, "ToF XSHUT low 10 ms");
static_assert(cfg::TOF_XSHUT_SETTLE_MS >= 100u, "ToF XSHUT settle >= 100 ms");

static_assert(cfg::CAL_SAMPLES == 400u, "calibration 400 samples");
static_assert(cfg::CAL_PERIOD_MS == 5u, "calibration 5 ms period");
static_assert(cfg::CAL_GYRO_MAX_SPREAD_DPS == 8.0f,
              "calibration gyro spread 8 deg/s");
static_assert(cfg::CAL_ACCEL_MAX_SPREAD_G == 0.35f,
              "calibration accel spread 0.35 g");

static_assert(cfg::FLAG_CALIBRATED == 0x01, "calibrated flag bit");
static_assert(cfg::FLAG_IMU_OK == 0x02, "imu_ok flag bit");
static_assert(cfg::FLAG_TOF_OK == 0x04, "tof_ok flag bit");
static_assert(cfg::FLAG_MAG_OK == 0x08, "mag_ok flag bit");
static_assert(std::strcmp(cfg::NVS_NAMESPACE, "auris") == 0,
              "NVS namespace must be auris");

static_assert(kPointerLineMax >= 256,
              "P1 line buffer must hold the worst-case line");
static_assert(cfg::LOG_LINE_MAX >= 256,
              "log line buffer must hold boot/status log lines");
static_assert(cfg::CONSOLE_DRAIN_MAX_BYTES == 64u,
              "console drain bound per loop pass is 64 bytes");

// ---------------------------------------------------------------------------
// Test harness.
// ---------------------------------------------------------------------------

namespace {

int g_checks = 0;
int g_failures = 0;

void check(bool condition, const char *what) {
  ++g_checks;
  if (!condition) {
    std::printf("FAIL: %s\n", what);
    ++g_failures;
  }
}

void checkNear(float actual, float expected, float tolerance, const char *what) {
  ++g_checks;
  const double diff = std::fabs(static_cast<double>(actual) -
                                static_cast<double>(expected));
  if (!(diff <= static_cast<double>(tolerance))) {
    std::printf("FAIL: %s (got %.7f, expected %.7f +/- %.7f)\n", what,
                static_cast<double>(actual), static_cast<double>(expected),
                static_cast<double>(tolerance));
    ++g_failures;
  }
}

void checkStrEq(const char *actual, const char *expected, const char *what) {
  ++g_checks;
  if (std::strcmp(actual, expected) != 0) {
    std::printf("FAIL: %s\n  got:      \"%s\"\n  expected: \"%s\"\n", what,
                actual, expected);
    ++g_failures;
  }
}

void checkIntEq(long long actual, long long expected, const char *what) {
  ++g_checks;
  if (actual != expected) {
    std::printf("FAIL: %s (got %lld, expected %lld)\n", what, actual, expected);
    ++g_failures;
  }
}

size_t countFields(const char *line) {
  size_t fields = 1;
  for (const char *p = line; *p != '\0'; ++p) {
    if (*p == ',') {
      ++fields;
    }
  }
  return fields;
}

void putBe16(uint8_t *p, uint16_t value) {
  p[0] = static_cast<uint8_t>((value >> 8) & 0xFFu);
  p[1] = static_cast<uint8_t>(value & 0xFFu);
}

// ---------------------------------------------------------------------------
// Clock / timestamp extension / wrap-safe scheduling.
// ---------------------------------------------------------------------------

void testClock() {
  {
    MicrosClock clock;
    checkIntEq(static_cast<long long>(clock.now()), 0, "clock starts at 0");
    check(clock.update(1234u) == 1234ULL, "first update seeds microseconds");
    check(clock.update(1234u) == 1234ULL, "no elapsed time stays constant");
    check(clock.update(2234u) == 2234ULL, "normal delta accumulates");
  }

  {
    MicrosClock clock;
    const uint64_t first = clock.update(0xFFFFFFF0u);
    check(first == 0xFFFFFFF0ULL, "pre-wrap first update");
    const uint64_t second = clock.update(0x00000010u);
    check(second == 0x100000010ULL, "wrap adds 0x20 us");
    const uint64_t third = clock.update(0x00000100u);
    check(third == 0x100000100ULL, "post-wrap delta adds 0xF0 us");
    const uint64_t fourth = clock.update(0x00000010u);
    check(fourth == 0x200000010ULL, "second wrap delta is correct");
  }

  check(!reached(0xFFFFFFFEu, 0x00000005u), "reached before wrap false");
  check(!reached(0x00000004u, 0x00000005u), "reached one before deadline");
  check(reached(0x00000005u, 0x00000005u), "reached at deadline true");
  check(reached(0x00000006u, 0x00000005u), "reached after deadline true");
  check(reached(0xFFFFFFFFu, 0xFFFFFFFFu), "reached equal at max true");

  {
    uint32_t missed = 0;
    uint32_t next = advanceDeadline(10000u, 5000u, 10002u, missed);
    checkIntEq(next, 15000, "advance on-grid next deadline");
    checkIntEq(missed, 0, "advance on-grid no missed ticks");
  }
  {
    uint32_t missed = 0;
    uint32_t next = advanceDeadline(10000u, 5000u, 23000u, missed);
    checkIntEq(next, 25000, "advance skips missed ticks on grid");
    checkIntEq(missed, 2, "advance counts two missed ticks");
  }
  {
    uint32_t missed = 0;
    uint32_t next = advanceDeadline(10000u, 5000u, 15000u, missed);
    checkIntEq(next, 20000, "advance at next deadline skips it");
    checkIntEq(missed, 1, "advance counts skipped next tick");
  }
  {
    uint32_t missed = 0;
    const uint32_t deadline = 0xFFFFF000u;
    const uint32_t next = advanceDeadline(deadline, 5000u, 0x00000400u, missed);
    checkIntEq(next, 0x00001710, "advance deadline across wrap");
    checkIntEq(missed, 1, "advance crosses wrap and counts skipped tick");
  }
  {
    uint32_t missed = 3;
    uint32_t next = advanceDeadline(10000u, 5000u, 21000u, missed);
    checkIntEq(next, 25000, "advance accumulates on existing missed count");
    checkIntEq(missed, 5, "advance adds to caller missed count");
  }
}

// ---------------------------------------------------------------------------
// MPU6050 scaling.
// ---------------------------------------------------------------------------

void testMpuScaling() {
  uint8_t burst[14];
  putBe16(burst + 0, 8192u);
  putBe16(burst + 2, static_cast<uint16_t>(-4096));
  putBe16(burst + 4, 1u);
  putBe16(burst + 6, 340u);
  putBe16(burst + 8, 655u);
  putBe16(burst + 10, static_cast<uint16_t>(-131));
  putBe16(burst + 12, 32767u);

  const ImuRaw raw = decodeMpu6050Burst(burst);
  checkIntEq(raw.accelX, 8192, "MPU burst ax big-endian");
  checkIntEq(raw.accelY, -4096, "MPU burst ay negative big-endian");
  checkIntEq(raw.accelZ, 1, "MPU burst az");
  checkIntEq(raw.temp, 340, "MPU burst temp");
  checkIntEq(raw.gyroX, 655, "MPU burst gx");
  checkIntEq(raw.gyroY, -131, "MPU burst gy negative");
  checkIntEq(raw.gyroZ, 32767, "MPU burst gz");

  const ImuScaled s = scaleMpu6050(raw);
  checkNear(s.axG, 1.0f, 1.0e-6f, "accel +8192 = +1.0 g");
  checkNear(s.ayG, -0.5f, 1.0e-6f, "accel -4096 = -0.5 g");
  checkNear(s.azG, 1.0f / 8192.0f, 1.0e-7f, "accel 1 LSB in g");
  checkNear(s.tempC, 37.53f, 1.0e-5f, "temp raw 340 = 37.53 C");
  checkNear(s.gxDps, 10.0f, 1.0e-4f, "gyro +655 = +10 dps");
  checkNear(s.gyDps, -2.0f, 1.0e-4f, "gyro -131 = -2 dps");
  checkNear(s.gzDps, 32767.0f / 65.5f, 1.0e-3f, "gyro +32767 scaling");

  checkNear(mpuAccelG(static_cast<int16_t>(-8192)), -1.0f, 1.0e-6f,
            "accel -8192 = -1.0 g");
  checkNear(mpuAccelG(static_cast<int16_t>(-32768)), -4.0f, 1.0e-6f,
            "accel -32768 = -4.0 g");
  checkNear(mpuAccelG(static_cast<int16_t>(32767)), 32767.0f / 8192.0f,
            1.0e-6f, "accel +32767 full scale");
  checkNear(mpuGyroDps(static_cast<int16_t>(-655)), -10.0f, 1.0e-4f,
            "gyro -655 = -10 dps");
  checkNear(mpuGyroDps(static_cast<int16_t>(-32768)), -32768.0f / 65.5f,
            1.0e-3f, "gyro -32768 full scale");
  checkNear(mpuGyroDps(static_cast<int16_t>(655)), 10.0f, 1.0e-4f,
            "gyro +655 = +10 dps");

  checkNear(mpuTempC(0), 36.53f, 1.0e-5f, "temp raw 0 = 36.53 C");
  checkNear(mpuTempC(340), 37.53f, 1.0e-5f, "temp raw 340 = 37.53 C");
  checkNear(mpuTempC(static_cast<int16_t>(-340)), 35.53f, 1.0e-5f,
            "temp raw -340 = 35.53 C");
  checkNear(mpuTempC(static_cast<int16_t>(-13000)),
            -13000.0f / 340.0f + 36.53f, 1.0e-5f,
            "temp negative raw below 0 C");

  ImuRaw zero{};
  check(imuRawAllZero(zero), "all-zero MPU burst is detected");
  {
    ImuRaw nz = zero;
    nz.accelX = 1;
    check(!imuRawAllZero(nz), "nonzero accelX breaks all-zero");
  }
  {
    ImuRaw nz = zero;
    nz.accelY = 1;
    check(!imuRawAllZero(nz), "nonzero accelY breaks all-zero");
  }
  {
    ImuRaw nz = zero;
    nz.accelZ = 1;
    check(!imuRawAllZero(nz), "nonzero accelZ breaks all-zero");
  }
  {
    ImuRaw nz = zero;
    nz.temp = 1;
    check(!imuRawAllZero(nz), "nonzero temp breaks all-zero");
  }
  {
    ImuRaw nz = zero;
    nz.gyroX = 1;
    check(!imuRawAllZero(nz), "nonzero gyroX breaks all-zero");
  }
  {
    ImuRaw nz = zero;
    nz.gyroY = 1;
    check(!imuRawAllZero(nz), "nonzero gyroY breaks all-zero");
  }
  {
    ImuRaw nz = zero;
    nz.gyroZ = 1;
    check(!imuRawAllZero(nz), "nonzero gyroZ breaks all-zero");
  }
}

// ---------------------------------------------------------------------------
// HMC5883L 12-bit conversion and X/Z/Y register-order remapping.
// ---------------------------------------------------------------------------

void testHmcScaling() {
  checkIntEq(hmcSigned12(0x0000u), 0, "12-bit zero");
  checkIntEq(hmcSigned12(0x07FFu), 2047, "12-bit positive max");
  checkIntEq(hmcSigned12(0x0800u), -2048, "12-bit negative min");
  checkIntEq(hmcSigned12(0x0FFFu), -1, "12-bit all ones is -1");
  checkIntEq(hmcSigned12(0xFFFFu), -1, "sign-extended 16-bit -1");
  checkIntEq(hmcSigned12(0xF800u), -2048, "upper bits ignored, sign bit 11");
  checkIntEq(hmcSigned12(0x1000u), 0, "upper bits do not leak into 12-bit");
  checkIntEq(hmcSigned12(0x0ABC), -1348, "12-bit negative arbitrary");

  {
    const uint8_t burst[6] = {0x01, 0x23, 0x04, 0x56, 0x07, 0x89};
    const MagRaw raw = decodeHmc5883lBurst(burst);
    checkIntEq(raw.x, 291, "HMC X from bytes 0..1");
    checkIntEq(raw.z, 1110, "HMC Z from bytes 2..3");
    checkIntEq(raw.y, 1929, "HMC Y from bytes 4..5");
    check(raw.y != raw.z, "HMC Y and Z are not swapped");

    const MagGauss g = scaleHmc5883l(raw);
    checkNear(g.x, 291.0f / 1090.0f, 1.0e-6f, "HMC x gauss");
    checkNear(g.y, 1929.0f / 1090.0f, 1.0e-6f, "HMC y gauss");
    checkNear(g.z, 1110.0f / 1090.0f, 1.0e-6f, "HMC z gauss");
  }

  {
    const uint8_t burst[6] = {0x0F, 0xFF, 0x08, 0x00, 0x07, 0xFF};
    const MagRaw raw = decodeHmc5883lBurst(burst);
    checkIntEq(raw.x, -1, "HMC negative X 0x0FFF");
    checkIntEq(raw.z, -2048, "HMC negative Z 0x0800");
    checkIntEq(raw.y, 2047, "HMC positive Y 0x07FF");
    checkNear(hmcGauss(raw.x), -1.0f / 1090.0f, 1.0e-7f, "HMC x -1 count");
    checkNear(hmcGauss(raw.y), 2047.0f / 1090.0f, 1.0e-6f, "HMC y max count");
    checkNear(hmcGauss(raw.z), -2048.0f / 1090.0f, 1.0e-6f,
              "HMC z min count");
  }

  checkNear(hmcGauss(1090), 1.0f, 1.0e-6f, "HMC 1090 LSB = 1 gauss");
  checkNear(hmcGauss(-545), -0.5f, 1.0e-6f, "HMC -545 LSB = -0.5 gauss");
}

// ---------------------------------------------------------------------------
// Quaternion/Euler helpers, Mahony fusion, calibration offsets.
// ---------------------------------------------------------------------------

void testFusion() {
  {
    const EulerDeg in{30.0f, -20.0f, 45.0f};
    const EulerDeg out = eulerFromQuatDeg(quatFromEulerDeg(in));
    checkNear(out.roll, in.roll, 1.0e-3f, "euler roll round trip");
    checkNear(out.pitch, in.pitch, 1.0e-3f, "euler pitch round trip");
    checkNear(out.yaw, in.yaw, 1.0e-3f, "euler yaw round trip");
  }
  {
    const EulerDeg in{-135.0f, 35.0f, -70.0f};
    const EulerDeg out = eulerFromQuatDeg(quatFromEulerDeg(in));
    checkNear(out.roll, in.roll, 1.0e-3f, "negative euler roll round trip");
    checkNear(out.pitch, in.pitch, 1.0e-3f, "negative euler pitch round trip");
    checkNear(out.yaw, in.yaw, 1.0e-3f, "negative euler yaw round trip");
  }
  {
    const EulerDeg gimbal = eulerFromQuatDeg(quatFromEulerDeg(EulerDeg{0, 90, 0}));
    check(std::isfinite(gimbal.roll) && std::isfinite(gimbal.pitch) &&
              std::isfinite(gimbal.yaw),
          "gimbal-lock Euler conversion stays finite");
    checkNear(gimbal.pitch, 90.0f, 1.0e-3f, "gimbal pitch clamps to 90");
  }
  {
    const Quat n = quatNormalized(Quat{0.0f, 0.0f, 0.0f, 0.0f});
    checkNear(n.w, 1.0f, 1.0e-6f, "degenerate quaternion normalizes to identity");
    checkNear(n.x, 0.0f, 1.0e-6f, "degenerate identity x");
    const Quat scaled = quatNormalized(Quat{2.0f, 0.0f, 0.0f, 0.0f});
    checkNear(scaled.w, 1.0f, 1.0e-6f, "quaternion renormalized");
  }

  {
    MahonyFilter f;
    f.begin(Vec3{0.0f, 0.0f, 1.0f});
    checkNear(f.quaternion().w, 1.0f, 1.0e-5f, "identity seed w");
    checkNear(f.quaternion().x, 0.0f, 1.0e-5f, "identity seed x");
  }
  {
    MahonyFilter f;
    f.begin(Vec3{0.0f, 0.0f, 1.0f});
    for (int i = 0; i < 2000; ++i) {
      f.update(Vec3{0.0f, 0.0f, 0.0f}, Vec3{0.0f, 0.5f, 0.8660254f}, 0.005f);
    }
    const EulerDeg e = f.eulerDeg();
    checkNear(e.roll, 30.0f, 0.5f, "static roll convergence");
    checkNear(e.pitch, 0.0f, 0.5f, "static pitch stays level");
  }
  {
    MahonyFilter f;
    f.begin(Vec3{0.0f, 0.0f, 1.0f});
    for (int i = 0; i < 200; ++i) {
      f.update(Vec3{0.0f, 0.0f, 90.0f * 0.017453292519943295f},
               Vec3{0.0f, 0.0f, 1.0f}, 0.005f);
    }
    checkNear(f.eulerDeg().yaw, 90.0f, 2.0f, "gyro yaw integration");
  }
  {
    MahonyFilter f;
    f.begin(Vec3{0.0f, 0.0f, 1.0f});
    for (int i = 0; i < 1000; ++i) {
      f.update(Vec3{0.3f, -0.2f, 0.5f}, Vec3{0.1f, -0.2f, 0.97f}, 0.005f);
    }
    const Quat q = f.quaternion();
    const float norm =
        std::sqrt(q.w * q.w + q.x * q.x + q.y * q.y + q.z * q.z);
    checkNear(norm, 1.0f, 1.0e-4f, "quaternion remains unit length");
  }
  {
    MahonyFilter f;
    f.begin(Vec3{0.0f, 0.5f, 0.8660254f});
    const Vec3 v = f.gravityEstimate();
    checkNear(v.x, 0.0f, 1.0e-4f, "gravity estimate x");
    checkNear(v.y, 0.5f, 1.0e-4f, "gravity estimate y");
    checkNear(v.z, 0.8660254f, 1.0e-4f, "gravity estimate z");
  }
  {
    const Vec3 v = quatRotateWorldToBody(
        quatFromEulerDeg(EulerDeg{0.0f, 90.0f, 0.0f}), Vec3{0.0f, 0.0f, 1.0f});
    checkNear(v.x, -1.0f, 1.0e-4f, "pitch 90 world-to-body x");
    checkNear(v.y, 0.0f, 1.0e-4f, "pitch 90 world-to-body y");
    checkNear(v.z, 0.0f, 1.0e-4f, "pitch 90 world-to-body z");
  }
  {
    const Vec3 offset = accelOffsetFromFlatMean(Vec3{0.1f, -0.2f, 1.35f});
    checkNear(offset.x, 0.1f, 1.0e-6f, "accel offset x");
    checkNear(offset.y, -0.2f, 1.0e-6f, "accel offset y");
    checkNear(offset.z, 0.35f, 1.0e-6f, "accel offset z");
  }
  {
    // Calibration mean minus offset must leave flat +Z at 1 g, and fusion
    // seeded from the corrected mean starts level.
    const Vec3 mean{0.12f, -0.08f, 1.20f};
    const Vec3 offset = accelOffsetFromFlatMean(mean);
    const Vec3 corrected{mean.x - offset.x, mean.y - offset.y,
                         mean.z - offset.z};
    checkNear(corrected.x, 0.0f, 1.0e-6f, "corrected accel x is zero");
    checkNear(corrected.y, 0.0f, 1.0e-6f, "corrected accel y is zero");
    checkNear(corrected.z, 1.0f, 1.0e-6f, "corrected accel z is one g");
    MahonyFilter f;
    f.begin(corrected);
    checkNear(f.eulerDeg().roll, 0.0f, 1.0e-4f, "seeded roll level");
    checkNear(f.eulerDeg().pitch, 0.0f, 1.0e-4f, "seeded pitch level");
  }
}

// ---------------------------------------------------------------------------
// Button debounce and stream-gating state machine.
// ---------------------------------------------------------------------------

void testGate() {
  {
    PointerGate gate;
    gate.init(1000u, false);
    check(!gate.held(), "gate starts released");

    GateStep s = gate.step(1000u, true, false);
    check(!s.press && !s.release && !s.emitHeld && !gate.held(),
          "press is not immediate");

    s = gate.step(1014u, true, true);
    check(!s.press && !s.emitHeld && !gate.held(),
          "press debounced under 15 ms");

    s = gate.step(1015u, true, true);
    check(s.press && !s.release && gate.held() && s.emitHeld,
          "press accepted at 15 ms and emits held row");

    s = gate.step(1020u, true, false);
    check(!s.press && !s.release && !s.emitHeld && gate.held(),
          "held stays without telemetry due");

    s = gate.step(1030u, true, true);
    check(s.emitHeld && !s.press && !s.release, "held emits on telemetry grid");

    // A short release bounce is ignored and resets its own timer.
    s = gate.step(1035u, false, true);
    check(!s.release && s.emitHeld && gate.held(),
          "release bounce keeps held");

    s = gate.step(1040u, true, false);
    check(!s.release && !s.press && gate.held(), "bounce rejected");

    s = gate.step(1050u, false, true);
    check(!s.release && s.emitHeld && gate.held(), "release not immediate");

    s = gate.step(1064u, false, true);
    check(!s.release && s.emitHeld && gate.held(), "release still debouncing");

    s = gate.step(1065u, false, true);
    check(s.release && !s.press && !s.emitHeld && !gate.held(),
          "release accepted at 15 ms with no held emission");

    s = gate.step(1070u, false, true);
    check(!s.release && !s.emitHeld && !gate.held(), "released stays silent");

    // Next press/release cycle yields exactly one edge each.
    s = gate.step(2000u, true, true);
    check(!s.press, "second press not immediate");
    s = gate.step(2015u, true, true);
    check(s.press && s.emitHeld && gate.held(), "second press accepted");
    s = gate.step(2020u, false, false);
    s = gate.step(2035u, false, false);
    check(s.release && !gate.held(), "second release accepted");
    s = gate.step(2040u, false, true);
    check(!s.release && !s.emitHeld, "no duplicate release");
  }

  {
    // Already held at boot: press edge only after debounce elapses.
    PointerGate gate;
    gate.init(500u, true);
    check(!gate.held(), "raw-held boot starts released");
    GateStep s = gate.step(514u, true, false);
    check(!s.press, "boot press waits 15 ms");
    s = gate.step(515u, true, false);
    check(s.press && gate.held(), "boot press accepted at 15 ms");
  }

  {
    // Debounce timer is wrap-safe across millis() wrap.
    PointerGate gate;
    gate.init(0xFFFFFFF8u, false);
    GateStep s = gate.step(0xFFFFFFF8u, true, false);
    check(!s.press, "wrap press not immediate");
    s = gate.step(0x00000007u, true, false);
    check(s.press && gate.held(), "wrap press accepted after 15 ms");
  }
}

// ---------------------------------------------------------------------------
// Packet formatting, flags, sentinels, line length / throughput.
// ---------------------------------------------------------------------------

const char *const kExpectedHeader =
    "#P1,seq,t_us,boot,btn,qw,qx,qy,qz,roll_deg,pitch_deg,yaw_deg,"
    "gx_dps,gy_dps,gz_dps,ax_g,ay_g,az_g,temp_C,mx_g,my_g,mz_g,"
    "range_mm,range_status,range_age_ms,flags,reset";

void testPacket() {
  const char *header = packetHeader();
  checkStrEq(header, kExpectedHeader, "header exact string");
  checkIntEq(static_cast<long long>(countFields(header)), 27,
             "header has 27 comma-separated fields");
  check(std::strncmp(header, "#P1,", 4) == 0, "header begins #P1,");

  checkIntEq(pointerFlags(false, false, false, false), 0, "flags none");
  checkIntEq(pointerFlags(true, false, false, false), 0x01, "flags calibrated");
  checkIntEq(pointerFlags(false, true, false, false), 0x02, "flags imu_ok");
  checkIntEq(pointerFlags(false, false, true, false), 0x04, "flags tof_ok");
  checkIntEq(pointerFlags(false, false, false, true), 0x08, "flags mag_ok");
  checkIntEq(pointerFlags(true, true, true, true), 0x0F, "flags all set");
  checkIntEq(pointerFlags(true, true, true, true) & 0xF0, 0,
             "flags reserved nibble stays zero");

  {
    PointerPacket p{};
    p.seq = 7;
    p.tUs = 1000000ULL;
    p.bootId = 42;
    p.button = 1;
    p.q = Quat{0.5f, -0.25f, 0.125f, 0.75f};
    p.euler = EulerDeg{30.0f, -20.0f, 45.0f};
    p.gyroDps = Vec3{10.0f, -20.5f, 0.0f};
    p.accelG = Vec3{1.0f, -0.5f, 0.25f};
    p.tempC = 25.0f;
    p.mxG = 0.5f;
    p.myG = -0.25f;
    p.mzG = 1.0f;
    p.rangeMm = 1234;
    p.rangeStatus = 0;
    p.rangeAgeMs = 42;
    p.flags = 0x0F;
    p.resetReason = 3;

    char line[kPointerLineMax];
    const int n = formatPointerPacket(line, sizeof(line), p);
    const char *expected =
        "P1,7,1000000,42,1,0.5000,-0.2500,0.1250,0.7500,30.00,-20.00,45.00,"
        "10.00,-20.50,0.00,1.00,-0.50,0.25,25.00,0.500000,-0.250000,1.000000,"
        "1234,0,42,0x0F,3";
    checkIntEq(static_cast<long long>(n),
               static_cast<long long>(std::strlen(expected)),
               "full line length matches");
    checkStrEq(line, expected, "full telemetry line exact");
    checkIntEq(static_cast<long long>(countFields(line)), 27,
               "full telemetry line has 27 fields");
    check(std::strncmp(line, "P1,", 3) == 0, "telemetry prefix is P1,");
  }

  {
    PointerPacket p{};
    char line[kPointerLineMax];
    const int n = formatPointerPacket(line, sizeof(line), p);
    const char *expected =
        "P1,0,0,0,0,0.0000,0.0000,0.0000,0.0000,0.00,0.00,0.00,0.00,0.00,"
        "0.00,0.00,0.00,0.00,0.00,0.000000,0.000000,0.000000,-1,255,-1,"
        "0x00,0";
    checkIntEq(static_cast<long long>(n),
               static_cast<long long>(std::strlen(expected)),
               "default sentinel line length matches");
    checkStrEq(line, expected,
               "default packet uses zeros and -1/255/-1 sentinel");
    checkIntEq(static_cast<long long>(countFields(line)), 27,
               "default sentinel line has 27 fields");
  }

  {
    // Release packet with a retained live range and cleared imu/mag bits.
    PointerPacket p{};
    p.seq = 99;
    p.tUs = 123456789ULL;
    p.bootId = 4;
    p.button = 0;
    p.rangeMm = 876;
    p.rangeStatus = 2;
    p.rangeAgeMs = 17;
    p.flags = pointerFlags(false, false, true, false);
    p.resetReason = 9;
    char line[kPointerLineMax];
    const int n = formatPointerPacket(line, sizeof(line), p);
    check(n > 0, "release packet formats");
    check(std::strstr(line, ",0,0.0000,") != nullptr,
          "release button is 0 and orientation zero before samples");
    check(std::strstr(line, ",876,2,17,0x04,9") != nullptr,
          "release packet carries retained range, status, age and flags");
  }

  {
    // Reserved flag bits are masked out even if the caller sets them.
    PointerPacket p{};
    p.flags = 0xFF;
    char line[kPointerLineMax];
    const int n = formatPointerPacket(line, sizeof(line), p);
    check(n > 0, "reserved-flag packet formats");
    check(std::strstr(line, ",0x0F,") != nullptr,
          "reserved flag bits are masked to zero");
  }

  {
    PointerPacket t{};
    char small[10];
    std::memset(small, 'X', sizeof(small));
    const int n = formatPointerPacket(small, sizeof(small), t);
    checkIntEq(n, -1, "truncated line returns -1");
    check(small[sizeof(small) - 1] == '\0',
          "truncated output is NUL-terminated");
    check(formatPointerPacket(nullptr, 0, t) == -1, "null buffer returns -1");
  }

  {
    // Worst-case field widths (uint64 max, ±int32 extremes, ±quaternion
    // bounds, 6-decimal magnetometer) must fit the fixed buffer.
    PointerPacket worst{};
    worst.seq = 0xFFFFFFFFu;
    worst.tUs = 0xFFFFFFFFFFFFFFFFULL;
    worst.bootId = 0xFFFFFFFFu;
    worst.button = 1;
    worst.q = Quat{-1.0f, -1.0f, -1.0f, -1.0f};
    worst.euler = EulerDeg{-180.0f, -90.0f, -180.0f};
    worst.gyroDps = Vec3{-500.275f, -500.275f, -500.275f};
    worst.accelG = Vec3{-4.0f, -4.0f, -4.0f};
    worst.tempC = -40.0f;
    worst.mxG = -1.878899f;
    worst.myG = -1.878899f;
    worst.mzG = -1.878899f;
    worst.rangeMm = static_cast<int32_t>(-2147483647L - 1L);
    worst.rangeStatus = 255;
    worst.rangeAgeMs = 2147483647L;
    worst.flags = 0x0F;
    worst.resetReason = 255;

    char line[kPointerLineMax];
    const int n = formatPointerPacket(line, sizeof(line), worst);
    check(n > 0, "worst-case line formats within buffer");
    if (n > 0) {
      const size_t lineBytes = static_cast<size_t>(n) + 1;  // + LF
      const double bytesPerSecond = static_cast<double>(lineBytes) * 100.0;
      const double lineCapacity = 460800.0 / 10.0;  // 8N1: 10 bits/byte
      const double utilization = bytesPerSecond / lineCapacity;
      std::printf(
          "info: max line %zu chars + LF, 100 Hz = %.0f B/s, "
          "%.1f%% of 460800 8N1\n",
          static_cast<size_t>(n), bytesPerSecond, utilization * 100.0);
      check(lineBytes <= kPointerLineMax,
            "worst-case line plus NUL fits fixed buffer");
      check(utilization < 0.50,
            "100 Hz worst-case stream uses under half of 460800 8N1");
      checkIntEq(static_cast<long long>(countFields(line)), 27,
                 "worst-case line has 27 fields");
    }
  }

  {
    PointerPacket typical{};
    typical.seq = 12345;
    typical.tUs = 1234567890ULL;
    typical.bootId = 17;
    typical.button = 1;
    typical.q = Quat{0.9876f, 0.0123f, -0.0456f, 0.0987f};
    typical.euler = EulerDeg{-158.4f, 25.3f, 124.0f};
    typical.gyroDps = Vec3{-12.34f, 0.12f, 45.67f};
    typical.accelG = Vec3{0.01f, -0.45f, 0.98f};
    typical.tempC = 31.25f;
    typical.mxG = 0.245678f;
    typical.myG = -0.123456f;
    typical.mzG = 0.456789f;
    typical.rangeMm = 1234;
    typical.rangeStatus = 0;
    typical.rangeAgeMs = 42;
    typical.flags = 0x0F;
    typical.resetReason = 3;
    char line[kPointerLineMax];
    const int n = formatPointerPacket(line, sizeof(line), typical);
    check(n > 0, "typical line formats");
    if (n > 0) {
      const double bytesPerSecond = static_cast<double>(n + 1) * 100.0;
      std::printf(
          "info: typical line %d chars (%.1f%% of 460800 8N1 at 100 Hz)\n",
          n, bytesPerSecond / (460800.0 / 10.0) * 100.0);
    }
  }
}

}  // namespace

int main() {
  testClock();
  testMpuScaling();
  testHmcScaling();
  testFusion();
  testGate();
  testPacket();

  std::printf("pointer host tests: %d checks, %d failures\n", g_checks,
              g_failures);
  return g_failures == 0 ? 0 : 1;
}
