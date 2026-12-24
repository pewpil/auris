// Host-side tests for the pure headpiece firmware modules.
//
// No Arduino/ESP32 headers and no I2C hardware are needed: this exercises
// scaling, magnetometer register-order remapping, telemetry formatting/flags,
// the 32-bit micros wrap extension, deadline advance (no catch-up), and the
// build configuration constants.
//
// From firmware/headpiece/headpiece_sensor_node:
//   g++ -std=c++17 -Wall -Wextra -O2 test/test_headpiece.cpp src/scaling.cpp
//       src/packet.cpp src/clock.cpp -o /tmp/opencode/headpiece_host_test
//   /tmp/opencode/headpiece_host_test

#include "../src/clock.h"
#include "../src/config.h"
#include "../src/packet.h"
#include "../src/scaling.h"

#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstring>

// ---------------------------------------------------------------------------
// Config constant assertions.
// ---------------------------------------------------------------------------

static_assert(cfg::PIN_I2C_SDA == 21, "headpiece I2C SDA must be GPIO21");
static_assert(cfg::PIN_I2C_SCL == 22, "headpiece I2C SCL must be GPIO22");
static_assert(cfg::I2C_CLOCK_HZ == 400000, "I2C clock must be 400 kHz");
static_assert(cfg::SERIAL_BAUD == 460800, "serial baud must be 460800");
static_assert(cfg::ADDR_MPU6050 == 0x68, "MPU6050 address must be 0x68");
static_assert(cfg::ADDR_HMC5883L == 0x1E, "HMC5883L address must be 0x1E");
static_assert(cfg::ADDR_QMC5883L == 0x0D, "QMC5883L probe address must be 0x0D");
static_assert(cfg::IMU_PERIOD_US == 5000, "MPU6050 grid must be 5 ms");
static_assert(cfg::TELEMETRY_PERIOD_US == 10000,
              "telemetry grid must be 10 ms");
static_assert(cfg::HEADER_PERIOD_MS == 5000, "header repeat must be 5 s");
static_assert(cfg::SENSOR_RETRY_INTERVAL_MS == 1000,
              "sensor retry must be 1 s");
static_assert(cfg::IMU_FRESH_MAX_AGE_US == 20000,
              "IMU freshness must be 20 ms");
static_assert(cfg::MAG_FRESH_MAX_AGE_US == 100000,
              "mag freshness must be 100 ms");

static_assert(cfg::MPU_WHO_AM_I_EXPECTED == 0x68,
              "MPU6050 WHO_AM_I expected value");
static_assert(cfg::MPU_PWR_RESET == 0x80, "MPU6050 reset value");
static_assert(cfg::MPU_PWR_WAKE_PLLCLOCK == 0x01, "MPU6050 wake value");
static_assert(cfg::MPU_CONFIG_DLPF_94HZ == 0x02, "MPU6050 CONFIG value");
static_assert(cfg::MPU_SMPLRT_DIV_200HZ == 4, "MPU6050 SMPLRT_DIV value");
static_assert(cfg::MPU_GYRO_CONFIG_500DPS == 0x08,
              "MPU6050 GYRO_CONFIG value");
static_assert(cfg::MPU_ACCEL_CONFIG_4G == 0x08, "MPU6050 ACCEL_CONFIG value");
static_assert(cfg::MPU_ACCEL_LSB_PER_G == 8192.0f,
              "MPU6050 ±4 g LSB per g");
static_assert(cfg::MPU_GYRO_LSB_PER_DPS == 65.5f,
              "MPU6050 ±500 dps LSB per dps");
static_assert(cfg::MPU_TEMP_LSB_PER_C == 340.0f,
              "MPU6050 temperature LSB per degC");
static_assert(cfg::MPU_TEMP_OFFSET_C > 36.52f &&
                  cfg::MPU_TEMP_OFFSET_C < 36.54f,
              "MPU6050 temperature offset 36.53 C");
static_assert(cfg::MPU_ZERO_BURSTS_BEFORE_RECONFIG == 20,
              "MPU6050 zero-burst reconfig threshold");
static_assert(cfg::MPU_BURST_BYTES == 14, "MPU6050 burst length");

static_assert(cfg::HMC_CONFIG_A_75HZ == 0x18, "HMC5883L Config A value");
static_assert(cfg::HMC_CONFIG_B_1_3GA == 0x20, "HMC5883L Config B value");
static_assert(cfg::HMC_MODE_CONTINUOUS == 0x00, "HMC5883L Mode value");
static_assert(cfg::HMC_ID_EXPECTED_A == 0x48, "HMC5883L ID 'H'");
static_assert(cfg::HMC_ID_EXPECTED_B == 0x34, "HMC5883L ID '4'");
static_assert(cfg::HMC_ID_EXPECTED_C == 0x33, "HMC5883L ID '3'");
static_assert(cfg::HMC_LSB_PER_GAUSS == 1090.0f,
              "HMC5883L ±1.3 Ga LSB per gauss");
static_assert(cfg::HMC_BURST_BYTES == 6, "HMC5883L burst length");
static_assert(cfg::HMC_STATUS_RDY == 0x01, "HMC5883L RDY bit");

static_assert(cfg::FLAG_IMU_OK == 0x01, "flag imu_ok bit");
static_assert(cfg::FLAG_MAG_OK == 0x02, "flag mag_ok bit");
static_assert(cfg::FLAG_IMU_FRESH == 0x04, "flag imu_fresh bit");
static_assert(cfg::FLAG_MAG_FRESH == 0x08, "flag mag_fresh bit");
static_assert(kTelemetryLineMax >= 256,
              "telemetry line buffer must hold max formatted line");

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
  // First update is seeded with raw micros since boot.
  {
    MicrosClock clock;
    checkIntEq(static_cast<long long>(clock.now()), 0, "clock starts at 0");
    check(clock.update(1234u) == 1234ULL, "first update seeds microseconds");
    check(clock.update(1234u) == 1234ULL, "no elapsed time stays constant");
    check(clock.update(2234u) == 2234ULL, "normal delta accumulates");
  }

  // Extension across the 32-bit wrap and across a second wrap.
  {
    MicrosClock clock;
    const uint64_t first = clock.update(0xFFFFFFF0u);
    check(first == 0xFFFFFFF0ULL, "pre-wrap first update");
    const uint64_t second = clock.update(0x00000010u);
    check(second == 0x100000010ULL, "wrap adds 0x20 us");
    const uint64_t third = clock.update(0x00000100u);
    check(third == 0x100000100ULL, "post-wrap delta adds 0xF0 us");
    const uint64_t fourth = clock.update(0x00000010u);
    // Second wrap: from 0x100 to 0x10 is 0xFFFFFF10 us.
    check(fourth == 0x200000010ULL, "second wrap delta is correct");
  }

  // Wrap-safe deadline comparisons.
  check(!reached(0xFFFFFFFEu, 0x00000005u), "reached before wrap false");
  check(!reached(0x00000004u, 0x00000005u), "reached one before deadline");
  check(reached(0x00000005u, 0x00000005u), "reached at deadline true");
  check(reached(0x00000006u, 0x00000005u), "reached after deadline true");
  check(reached(0xFFFFFFFFu, 0xFFFFFFFFu), "reached equal at max true");

  // advanceDeadline: on time, slightly late, missed ticks, and wrap.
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
    const uint32_t deadline = 0xFFFFF000u;  // next = 0x388 after wrap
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
  putBe16(burst + 0, 8192u);                            // ax = +1.0 g
  putBe16(burst + 2, static_cast<uint16_t>(-4096));     // ay = -0.5 g
  putBe16(burst + 4, 1u);                               // az = 1 LSB
  putBe16(burst + 6, 340u);                             // temp = 37.53 C
  putBe16(burst + 8, 655u);                             // gx = +10 dps
  putBe16(burst + 10, static_cast<uint16_t>(-131));     // gy = -2 dps
  putBe16(burst + 12, 32767u);                          // gz = +32767 LSB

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

  // Negative and extreme scaling.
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

  // All-zero burst detection.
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

  // Register order is X MSB/LSB, Z MSB/LSB, Y MSB/LSB; output is x,y,z.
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

  // Negative values and remap with sign bits.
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
// Packet formatting and flags.
// ---------------------------------------------------------------------------

const char *const kExpectedHeader =
    "#H1,seq,t_us,ax_g,ay_g,az_g,gx_dps,gy_dps,gz_dps,temp_C,"
    "mx_g,my_g,mz_g,imu_t_us,mag_t_us,flags,reset";

void testPacket() {
  // Header and field count.
  const char *header = telemetryHeader();
  checkStrEq(header, kExpectedHeader, "header exact string");
  checkIntEq(static_cast<long long>(countFields(header)), 17,
             "header has 17 comma-separated fields");

  // Flags bit mapping and reserved bits.
  checkIntEq(telemetryFlags(false, false, false, false), 0, "flags none");
  checkIntEq(telemetryFlags(true, false, false, false), 0x01, "flags imu_ok");
  checkIntEq(telemetryFlags(false, true, false, false), 0x02, "flags mag_ok");
  checkIntEq(telemetryFlags(false, false, true, false), 0x04,
             "flags imu_fresh");
  checkIntEq(telemetryFlags(false, false, false, true), 0x08,
             "flags mag_fresh");
  checkIntEq(telemetryFlags(true, true, true, true), 0x0F, "flags all set");
  checkIntEq(telemetryFlags(false, false, false, true) & 0xF0, 0,
             "flags reserved nibble stays zero");

  // Full exact line with both sensors present and all flags set.
  {
    HeadpieceTelemetry t{};
    t.seq = 7;
    t.tUs = 1000000ULL;
    t.axG = 1.0f;
    t.ayG = -0.5f;
    t.azG = 0.25f;
    t.gxDps = 10.0f;
    t.gyDps = -20.5f;
    t.gzDps = 0.0f;
    t.tempC = 25.0f;
    t.mxG = 0.5f;
    t.myG = -0.25f;
    t.mzG = 1.0f;
    t.hasImu = true;
    t.imuTUs = 5000000ULL;
    t.imuOk = true;
    t.imuFresh = true;
    t.hasMag = true;
    t.magTUs = 9000000ULL;
    t.magOk = true;
    t.magFresh = true;
    t.resetReason = 3;

    char line[kTelemetryLineMax];
    const int n = formatTelemetry(line, sizeof(line), t);
    const char *expected =
        "H1,7,1000000,1.0000,-0.5000,0.2500,10.0000,-20.5000,0.0000,25.00,"
        "0.500000,-0.250000,1.000000,5000000,9000000,15,3";
    checkIntEq(static_cast<long long>(n),
               static_cast<long long>(std::strlen(expected)),
               "full line length matches");
    checkStrEq(line, expected, "full telemetry line exact");
    checkIntEq(static_cast<long long>(countFields(line)), 17,
               "full telemetry line has 17 fields");
    check(std::strncmp(line, "H1,", 3) == 0, "telemetry prefix is H1,");
  }

  // Missing sensors: zero values, sentinel timestamps, zero flags.
  {
    HeadpieceTelemetry t{};
    t.seq = 0;
    t.tUs = 0;
    t.resetReason = 1;
    char line[kTelemetryLineMax];
    const int n = formatTelemetry(line, sizeof(line), t);
    const char *expected =
        "H1,0,0,0.0000,0.0000,0.0000,0.0000,0.0000,0.0000,0.00,0.000000,"
        "0.000000,0.000000,-1,-1,0,1";
    checkIntEq(static_cast<long long>(n),
               static_cast<long long>(std::strlen(expected)),
               "sentinel line length matches");
    checkStrEq(line, expected, "missing sensors use zeros and -1 timestamps");
    checkIntEq(static_cast<long long>(countFields(line)), 17,
               "sentinel line has 17 fields");
  }

  // Partial validity: IMU timestamp present, mag missing, flags mixed.
  {
    HeadpieceTelemetry t{};
    t.seq = 42;
    t.tUs = 2000000ULL;
    t.hasImu = true;
    t.imuTUs = 1995000ULL;
    t.imuOk = true;
    t.imuFresh = false;
    t.hasMag = false;
    t.magOk = false;
    t.magFresh = false;
    t.resetReason = 9;
    char line[kTelemetryLineMax];
    const int n = formatTelemetry(line, sizeof(line), t);
    check(n > 0, "mixed validity line formats");
    const char *expectedSuffix = ",1995000,-1,1,9";
    const size_t lineLen = std::strlen(line);
    const size_t suffixLen = std::strlen(expectedSuffix);
    check(lineLen >= suffixLen &&
              std::strcmp(line + lineLen - suffixLen, expectedSuffix) == 0,
          "mixed validity timestamps and flags");
  }

  // Same path but with a sentinel timestamp even when raw timestamp is set.
  {
    HeadpieceTelemetry t{};
    t.hasImu = false;
    t.imuTUs = 123456ULL;
    t.hasMag = true;
    t.magTUs = 0ULL;
    char line[kTelemetryLineMax];
    const int n = formatTelemetry(line, sizeof(line), t);
    check(n > 0, "sentinel mask line formats");
    check(std::strstr(line, ",123456,") == nullptr,
          "absent IMU timestamp masks raw value");
    check(std::strstr(line, ",-1,0,") != nullptr,
          "absent IMU timestamp emits -1, present zero mag timestamp emits 0");
  }

  // Truncation reporting and NUL termination.
  {
    HeadpieceTelemetry t{};
    char small[10];
    std::memset(small, 'X', sizeof(small));
    const int n = formatTelemetry(small, sizeof(small), t);
    checkIntEq(n, -1, "truncated line returns -1");
    check(small[sizeof(small) - 1] == '\0',
          "truncated output is NUL-terminated");
    check(formatTelemetry(nullptr, 0, t) == -1, "null buffer returns -1");
  }

  // Line length / throughput sanity at 460800 8N1 (10 bits/byte).
  {
    HeadpieceTelemetry worst{};
    worst.seq = 0xFFFFFFFFu;
    worst.tUs = 0xFFFFFFFFFFFFFFFFULL;
    worst.axG = -4.0f;
    worst.ayG = -4.0f;
    worst.azG = -4.0f;
    worst.gxDps = -500.275f;
    worst.gyDps = -500.275f;
    worst.gzDps = -500.275f;
    worst.tempC = 132.91f;
    worst.mxG = -1.879f;
    worst.myG = -1.879f;
    worst.mzG = -1.879f;
    worst.hasImu = true;
    worst.imuTUs = 0xFFFFFFFFFFFFFFFFULL;
    worst.imuOk = true;
    worst.imuFresh = true;
    worst.hasMag = true;
    worst.magTUs = 0xFFFFFFFFFFFFFFFFULL;
    worst.magOk = true;
    worst.magFresh = true;
    worst.resetReason = 255;

    char line[kTelemetryLineMax];
    const int n = formatTelemetry(line, sizeof(line), worst);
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
      check(lineBytes <= 200, "worst-case line stays within ~200 bytes");
      check(utilization < 0.50,
            "100 Hz telemetry uses under half of 460800 8N1 bandwidth");
      checkIntEq(static_cast<long long>(countFields(line)), 17,
                 "worst-case line has 17 fields");
    }
  }

  // Typical-case line size for the report.
  {
    HeadpieceTelemetry typical{};
    typical.seq = 12345;
    typical.tUs = 1234567890ULL;
    typical.axG = 0.0123f;
    typical.ayG = -0.4567f;
    typical.azG = 0.9876f;
    typical.gxDps = -12.3456f;
    typical.gyDps = 0.1234f;
    typical.gzDps = 45.6789f;
    typical.tempC = 31.25f;
    typical.mxG = 0.245678f;
    typical.myG = -0.123456f;
    typical.mzG = 0.456789f;
    typical.hasImu = true;
    typical.imuTUs = 1234560000ULL;
    typical.imuOk = true;
    typical.imuFresh = true;
    typical.hasMag = true;
    typical.magTUs = 1234550000ULL;
    typical.magOk = true;
    typical.magFresh = true;
    typical.resetReason = 3;
    char line[kTelemetryLineMax];
    const int n = formatTelemetry(line, sizeof(line), typical);
    check(n > 0, "typical line formats");
    if (n > 0) {
      std::printf("info: typical line %d chars (%.1f%% of 460800 8N1 at 100 Hz)\n",
                  n, static_cast<double>(n + 1) * 100.0 * 10.0 * 100.0 /
                         460800.0);
    }
  }
}

}  // namespace

int main() {
  testClock();
  testMpuScaling();
  testHmcScaling();
  testPacket();

  std::printf("headpiece host tests: %d checks, %d failures\n", g_checks,
              g_failures);
  return g_failures == 0 ? 0 : 1;
}
