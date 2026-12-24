/*
 * Auris headpiece — sensor-node firmware.
 *
 * Runs on the headpiece ESP32 (30-pin ESP32 DevKit V1, same board as the
 * pointer) and only samples and timestamps its two I2C sensors:
 *   - GY-521 MPU6050 head IMU (same part as the pointer) at 0x68 (AD0 to GND);
 *   - GY-271 HMC5883L magnetometer (same module as the pointer) at 0x1E.
 * Both share I2C SDA GPIO21 / SCL GPIO22 at 400 kHz and are powered from 3V3.
 *
 * The OV9281 camera is mechanically mounted on the headpiece PCB but is a
 * direct USB UVC device to the Raspberry Pi host with no electrical connection
 * to the ESP32. This firmware contains no camera handling.
 *
 * Everything here is sensing and transport: no fusion, no calibration offsets,
 * no NVS, no audio, no networking. USB serial uses the DevKit's onboard
 * USB-to-UART bridge at 460800 8N1 (serial only, no native USB data).
 *
 * Serial contract:
 *   - Boot/log/header lines begin with `#`.
 *   - Telemetry lines begin with `H1,` at nominally 100 Hz:
 *     H1,seq,t_us,ax_g,ay_g,az_g,gx_dps,gy_dps,gz_dps,temp_C,
 *     mx_g,my_g,mz_g,imu_t_us,mag_t_us,flags,reset
 *   - The commented `#H1,...` header prints at boot and repeats every 5 s.
 *   - Console commands: `@STATUS` prints a `#status ...` line; `@REBOOT`
 *     restarts the board; unknown lines are ignored.
 *
 * Fixed-clock behavior:
 *   - Sensors are serviced on a 5 ms grid (200 Hz): MPU6050 14-byte burst at
 *     0x3B; HMC5883L status RDY poll and 6-byte burst at 0x03 when ready.
 *   - Telemetry is emitted on a 10 ms grid (100 Hz), phase-coherent with the
 *     sensor grid; a tick is sampled before the emission due at the same time.
 *   - `micros()` is 32-bit and wraps; deadlines use wrap-safe differences and
 *     timestamps extend it to monotonic 64-bit microseconds since boot.
 *   - A late loop skips missed deadlines (no catch-up flush loops); skipped
 *     counts are visible in `@STATUS`.
 *   - Missing sensors are retried at most once per 1000 ms; the MPU6050
 *     reset is applied only at boot, and 20 consecutive all-zero bursts
 *     trigger a rate-limited reconfiguration counted as recovery.
 */

#include <Arduino.h>
#include <Wire.h>
#include <esp_system.h>

#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <cstring>

#include "src/clock.h"
#include "src/config.h"
#include "src/hmc5883l.h"
#include "src/mpu6050.h"
#include "src/packet.h"
#include "src/scaling.h"

// ---------------------------------------------------------------------------
// Drivers and runtime state.
// ---------------------------------------------------------------------------

/** MPU6050 driver instance. */
static Mpu6050 g_mpu;
/** HMC5883L driver instance. */
static Hmc5883l g_mag;
/** 32-bit micros() -> 64-bit monotonic microseconds extender. */
static MicrosClock g_clock;

/** Telemetry sequence number, starts at 0 and increments per emitted line. */
static uint32_t g_seq = 0;
/** Numeric esp_reset_reason() captured once at boot. */
static uint8_t g_resetReason = 0;

// Latest valid IMU sample and status.
static ImuScaled g_imuValues{};
static bool g_hasImuSample = false;
static uint64_t g_imuTUs = 0;
static bool g_imuOk = false;
static uint32_t g_imuSamples = 0;
static uint32_t g_imuZeroStreak = 0;
static uint32_t g_imuReconfigAttempts = 0;
static uint32_t g_imuReconfigSuccesses = 0;
static uint32_t g_lastImuRetryMs = 0;
static uint32_t g_lastImuConfigAttemptMs = 0;

// Latest valid magnetometer sample and status.
static MagGauss g_magValues{};
static bool g_hasMagSample = false;
static uint64_t g_magTUs = 0;
static bool g_magOk = false;
static uint32_t g_magSamples = 0;
static uint32_t g_lastMagRetryMs = 0;
static bool g_qmcAck = false;

// Scheduler state (32-bit micros/millis deadlines, wrap-safe).
static uint32_t g_nextImuUs = 0;
static uint32_t g_nextTelemetryUs = 0;
static uint32_t g_lastHeaderMs = 0;
static uint32_t g_missedImuTicks = 0;
static uint32_t g_missedTelemetryTicks = 0;

// Console input and output line buffers (no dynamic allocation in loop).
static char g_cmdBuf[cfg::CONSOLE_LINE_MAX];
static size_t g_cmdLen = 0;
static bool g_cmdOverflow = false;
static char g_telemetryBuf[kTelemetryLineMax];
static char g_statusBuf[cfg::STATUS_LINE_MAX];

// ---------------------------------------------------------------------------
// Serial helpers.
// ---------------------------------------------------------------------------

/** Write a NUL-terminated line followed by a single LF. */
static void writeLine(const char *line) {
  if (line == nullptr) {
    return;
  }
  Serial.write(reinterpret_cast<const uint8_t *>(line), std::strlen(line));
  Serial.write(static_cast<uint8_t>('\n'));
}

/** Format a sample timestamp as unsigned decimal or `-1` when absent. */
static void formatSampleTimestamp(char *buf, size_t bufSize, bool hasSample,
                                  uint64_t timestampUs) {
  if (!hasSample) {
    std::snprintf(buf, bufSize, "-1");
    return;
  }
  std::snprintf(buf, bufSize, "%llu",
                static_cast<unsigned long long>(timestampUs));
}

// ---------------------------------------------------------------------------
// Status helpers.
// ---------------------------------------------------------------------------

static bool imuOkNow() {
  return g_imuOk && g_mpu.identityOk() && g_mpu.configured();
}

static bool magOkNow() {
  return g_magOk && g_mag.identityOk() && g_mag.configured();
}

static bool imuFreshAt(uint64_t nowUs) {
  return g_hasImuSample && nowUs >= g_imuTUs &&
         (nowUs - g_imuTUs) <= static_cast<uint64_t>(cfg::IMU_FRESH_MAX_AGE_US);
}

static bool magFreshAt(uint64_t nowUs) {
  return g_hasMagSample && nowUs >= g_magTUs &&
         (nowUs - g_magTUs) <= static_cast<uint64_t>(cfg::MAG_FRESH_MAX_AGE_US);
}

static uint8_t flagsAt(uint64_t nowUs) {
  return telemetryFlags(imuOkNow(), magOkNow(), imuFreshAt(nowUs),
                        magFreshAt(nowUs));
}

// ---------------------------------------------------------------------------
// Sensor bring-up and rate-limited retries.
// ---------------------------------------------------------------------------

/**
 * Probe the MPU6050 and, if identity is 0x68, write and verify configuration.
 *
 * @param allowReset True only for boot; performs the 0x80 reset and boot delays.
 * @param boot True to log the initial bring-up result (retries log success only).
 * @return true when identity and configuration are both verified.
 */
static bool attemptImuInit(bool allowReset, bool boot) {
  g_imuOk = false;
  const bool idOk = g_mpu.probe();
  if (!idOk) {
    if (boot) {
      Serial.printf(
          "# mpu6050: missing or wrong identity at 0x%02x: who_am_i=0x%02x "
          "(expected 0x68); read_err=%lu write_err=%lu; retrying every %lu ms\n",
          static_cast<unsigned>(cfg::ADDR_MPU6050),
          static_cast<unsigned>(g_mpu.whoAmI()),
          static_cast<unsigned long>(g_mpu.readErrors()),
          static_cast<unsigned long>(g_mpu.writeErrors()),
          static_cast<unsigned long>(cfg::SENSOR_RETRY_INTERVAL_MS));
    }
    return false;
  }

  const bool cfgOk = g_mpu.configure(allowReset);
  if (!cfgOk) {
    if (boot) {
      Serial.printf(
          "# mpu6050: who_am_i=0x68 identity=ok; configuration FAILED "
          "(config_err=%lu read_err=%lu write_err=%lu); retrying every %lu ms\n",
          static_cast<unsigned long>(g_mpu.configErrors()),
          static_cast<unsigned long>(g_mpu.readErrors()),
          static_cast<unsigned long>(g_mpu.writeErrors()),
          static_cast<unsigned long>(cfg::SENSOR_RETRY_INTERVAL_MS));
    }
    return false;
  }

  g_imuZeroStreak = 0;
  if (boot) {
    Serial.printf(
        "# mpu6050: who_am_i=0x68 identity=ok; configuration verified "
        "(PWR_MGMT_1 0x01, CONFIG 0x02, SMPLRT_DIV 4, "
        "GYRO_CONFIG 0x08, ACCEL_CONFIG 0x08)\n");
  } else {
    Serial.printf(
        "# mpu6050: init recovered (who_am_i=0x68 identity=ok, "
        "configuration verified)\n");
  }
  return true;
}

/**
 * Probe the HMC5883L identity and, if 'H43', write and verify configuration.
 *
 * @param boot True to log the initial bring-up result and QMC hint.
 * @return true when identity and configuration are both verified.
 */
static bool attemptMagInit(bool boot) {
  g_magOk = false;
  const bool idOk = g_mag.probeIdentity();
  if (!idOk) {
    if (boot) {
      g_qmcAck = g_mag.probeQmc5883l();
      Serial.printf(
          "# hmc5883l: missing or wrong identity at 0x%02x: id=0x%02x 0x%02x "
          "0x%02x (expected 'H43'=0x48 0x34 0x33); read_err=%lu write_err=%lu; "
          "%s; retrying every %lu ms\n",
          static_cast<unsigned>(cfg::ADDR_HMC5883L),
          static_cast<unsigned>(g_mag.idA()),
          static_cast<unsigned>(g_mag.idB()),
          static_cast<unsigned>(g_mag.idC()),
          static_cast<unsigned long>(g_mag.readErrors()),
          static_cast<unsigned long>(g_mag.writeErrors()),
          g_qmcAck
              ? "device ACK at 0x0D (likely QMC5883L clone; NOT treated as "
                "HMC5883L)"
              : "no device ACK at 0x0D",
          static_cast<unsigned long>(cfg::SENSOR_RETRY_INTERVAL_MS));
    }
    return false;
  }

  const bool cfgOk = g_mag.configure();
  if (!cfgOk) {
    if (boot) {
      Serial.printf(
          "# hmc5883l: id='H43' identity=ok; configuration FAILED "
          "(config_err=%lu read_err=%lu write_err=%lu); retrying every %lu ms\n",
          static_cast<unsigned long>(g_mag.configErrors()),
          static_cast<unsigned long>(g_mag.readErrors()),
          static_cast<unsigned long>(g_mag.writeErrors()),
          static_cast<unsigned long>(cfg::SENSOR_RETRY_INTERVAL_MS));
    }
    return false;
  }

  g_qmcAck = false;
  if (boot) {
    Serial.printf(
        "# hmc5883l: id='H43' identity=ok; configuration verified "
        "(CRA 0x18 75 Hz, CRB 0x20 +/-1.3 Ga, MR 0x00 continuous)\n");
  } else {
    Serial.printf(
        "# hmc5883l: init recovered (id='H43' identity=ok, configuration "
        "verified)\n");
  }
  return true;
}

/** Retry missing/unconfigured sensors at most once per 1000 ms. */
static void retryMissingSensors(uint32_t nowMs) {
  if ((!g_mpu.identityOk() || !g_mpu.configured()) &&
      static_cast<uint32_t>(nowMs - g_lastImuRetryMs) >=
          cfg::SENSOR_RETRY_INTERVAL_MS) {
    g_lastImuRetryMs = nowMs;
    g_lastImuConfigAttemptMs = nowMs;
    (void)attemptImuInit(false, false);
  }

  if ((!g_mag.identityOk() || !g_mag.configured()) &&
      static_cast<uint32_t>(nowMs - g_lastMagRetryMs) >=
          cfg::SENSOR_RETRY_INTERVAL_MS) {
    g_lastMagRetryMs = nowMs;
    (void)attemptMagInit(false);
  }
}

// ---------------------------------------------------------------------------
// Sensor ticks (5 ms grid).
// ---------------------------------------------------------------------------

/** Read one MPU6050 burst; recover from repeated all-zero bursts. */
static void imuTick(uint32_t nowMs) {
  if (!g_mpu.identityOk() || !g_mpu.configured()) {
    g_imuOk = false;
    return;
  }

  ImuRaw raw{};
  if (!g_mpu.readBurst(raw)) {
    g_imuOk = false;
    return;
  }

  if (imuRawAllZero(raw)) {
    g_imuOk = false;
    if (g_imuZeroStreak < 0xFFFFFFFFu) {
      ++g_imuZeroStreak;
    }
    if (g_imuZeroStreak >= cfg::MPU_ZERO_BURSTS_BEFORE_RECONFIG &&
        static_cast<uint32_t>(nowMs - g_lastImuConfigAttemptMs) >=
            cfg::SENSOR_RETRY_INTERVAL_MS) {
      g_lastImuConfigAttemptMs = nowMs;
      g_lastImuRetryMs = nowMs;
      ++g_imuReconfigAttempts;
      Serial.printf(
          "# mpu6050: %lu consecutive all-zero bursts; attempting "
          "reconfiguration (attempt %lu)\n",
          static_cast<unsigned long>(g_imuZeroStreak),
          static_cast<unsigned long>(g_imuReconfigAttempts));
      if (g_mpu.configure(false)) {
        ++g_imuReconfigSuccesses;
        g_imuZeroStreak = 0;
        Serial.printf(
            "# mpu6050: reconfiguration ok (successes=%lu)\n",
            static_cast<unsigned long>(g_imuReconfigSuccesses));
      } else {
        Serial.printf(
            "# mpu6050: reconfiguration FAILED (config_err=%lu read_err=%lu "
            "write_err=%lu); retrying every %lu ms\n",
            static_cast<unsigned long>(g_mpu.configErrors()),
            static_cast<unsigned long>(g_mpu.readErrors()),
            static_cast<unsigned long>(g_mpu.writeErrors()),
            static_cast<unsigned long>(cfg::SENSOR_RETRY_INTERVAL_MS));
      }
      g_imuOk = false;
    }
    return;
  }

  g_imuZeroStreak = 0;
  g_imuValues = scaleMpu6050(raw);
  g_imuTUs = g_clock.update(micros());
  g_hasImuSample = true;
  ++g_imuSamples;
  g_imuOk = true;
}

/** Poll HMC5883L status RDY and read/scale the 6-byte burst when ready. */
static void magTick() {
  if (!g_mag.identityOk() || !g_mag.configured()) {
    g_magOk = false;
    return;
  }

  uint8_t status = 0;
  if (!g_mag.readStatus(status)) {
    g_magOk = false;
    return;
  }
  if ((status & cfg::HMC_STATUS_RDY) == 0) {
    return;
  }

  MagRaw raw{};
  if (!g_mag.readMeasurement(raw)) {
    g_magOk = false;
    return;
  }

  g_magValues = scaleHmc5883l(raw);
  g_magTUs = g_clock.update(micros());
  g_hasMagSample = true;
  ++g_magSamples;
  g_magOk = true;
}

// ---------------------------------------------------------------------------
// Telemetry emission (10 ms grid).
// ---------------------------------------------------------------------------

static void emitTelemetry() {
  const uint32_t nowMs = millis();
  if (static_cast<uint32_t>(nowMs - g_lastHeaderMs) >= cfg::HEADER_PERIOD_MS) {
    g_lastHeaderMs = nowMs;
    writeLine(telemetryHeader());
  }

  // Emission timestamp is taken after any header write so t_us marks when the
  // telemetry line is actually about to be sent.
  const uint64_t nowUs = g_clock.update(micros());

  HeadpieceTelemetry t{};
  t.seq = g_seq;
  t.tUs = nowUs;
  t.axG = g_imuValues.axG;
  t.ayG = g_imuValues.ayG;
  t.azG = g_imuValues.azG;
  t.gxDps = g_imuValues.gxDps;
  t.gyDps = g_imuValues.gyDps;
  t.gzDps = g_imuValues.gzDps;
  t.tempC = g_imuValues.tempC;
  t.mxG = g_magValues.x;
  t.myG = g_magValues.y;
  t.mzG = g_magValues.z;
  t.hasImu = g_hasImuSample;
  t.imuTUs = g_imuTUs;
  t.imuOk = imuOkNow();
  t.imuFresh = imuFreshAt(nowUs);
  t.hasMag = g_hasMagSample;
  t.magTUs = g_magTUs;
  t.magOk = magOkNow();
  t.magFresh = magFreshAt(nowUs);
  t.resetReason = g_resetReason;

  const int written = formatTelemetry(g_telemetryBuf, sizeof(g_telemetryBuf), t);
  if (written < 0) {
    writeLine("# error: telemetry line formatting failed");
    return;
  }
  Serial.write(reinterpret_cast<const uint8_t *>(g_telemetryBuf),
               static_cast<size_t>(written));
  Serial.write(static_cast<uint8_t>('\n'));
  ++g_seq;
}

// ---------------------------------------------------------------------------
// USB console (line-based, non-blocking input collection).
// ---------------------------------------------------------------------------

static void printStatus() {
  const uint64_t nowUs = g_clock.update(micros());
  char imuTs[24];
  char magTs[24];
  formatSampleTimestamp(imuTs, sizeof(imuTs), g_hasImuSample, g_imuTUs);
  formatSampleTimestamp(magTs, sizeof(magTs), g_hasMagSample, g_magTUs);
  const uint8_t flags = flagsAt(nowUs);

  const int n = std::snprintf(
      g_statusBuf, sizeof(g_statusBuf),
      "#status reset=%u i2c_sda=%u i2c_scl=%u i2c_hz=%lu serial_baud=%lu "
      "mpu_addr=0x%02x mpu_whoami=0x%02x mpu_identity=%u mpu_configured=%u "
      "mpu_ok=%u mpu_samples=%lu mpu_read_err=%lu mpu_write_err=%lu "
      "mpu_config_err=%lu mpu_reconfig_attempts=%lu mpu_reconfigs=%lu "
      "mpu_zero_streak=%lu mag_addr=0x%02x mag_identity=%u "
      "mag_id_bytes=%02x%02x%02x mag_configured=%u mag_ok=%u mag_samples=%lu "
      "mag_read_err=%lu mag_write_err=%lu mag_config_err=%lu qmc_0x0d_ack=%u "
      "seq=%lu flags=%u imu_t_us=%s mag_t_us=%s t_us=%llu "
      "missed_imu_ticks=%lu missed_telem_ticks=%lu",
      static_cast<unsigned>(g_resetReason),
      static_cast<unsigned>(cfg::PIN_I2C_SDA),
      static_cast<unsigned>(cfg::PIN_I2C_SCL),
      static_cast<unsigned long>(cfg::I2C_CLOCK_HZ),
      static_cast<unsigned long>(cfg::SERIAL_BAUD),
      static_cast<unsigned>(cfg::ADDR_MPU6050),
      static_cast<unsigned>(g_mpu.whoAmI()),
      static_cast<unsigned>(g_mpu.identityOk() ? 1u : 0u),
      static_cast<unsigned>(g_mpu.configured() ? 1u : 0u),
      static_cast<unsigned>(imuOkNow() ? 1u : 0u),
      static_cast<unsigned long>(g_imuSamples),
      static_cast<unsigned long>(g_mpu.readErrors()),
      static_cast<unsigned long>(g_mpu.writeErrors()),
      static_cast<unsigned long>(g_mpu.configErrors()),
      static_cast<unsigned long>(g_imuReconfigAttempts),
      static_cast<unsigned long>(g_imuReconfigSuccesses),
      static_cast<unsigned long>(g_imuZeroStreak),
      static_cast<unsigned>(cfg::ADDR_HMC5883L),
      static_cast<unsigned>(g_mag.identityOk() ? 1u : 0u),
      static_cast<unsigned>(g_mag.idA()),
      static_cast<unsigned>(g_mag.idB()),
      static_cast<unsigned>(g_mag.idC()),
      static_cast<unsigned>(g_mag.configured() ? 1u : 0u),
      static_cast<unsigned>(magOkNow() ? 1u : 0u),
      static_cast<unsigned long>(g_magSamples),
      static_cast<unsigned long>(g_mag.readErrors()),
      static_cast<unsigned long>(g_mag.writeErrors()),
      static_cast<unsigned long>(g_mag.configErrors()),
      static_cast<unsigned>(g_qmcAck ? 1u : 0u),
      static_cast<unsigned long>(g_seq),
      static_cast<unsigned>(flags), imuTs, magTs,
      static_cast<unsigned long long>(nowUs),
      static_cast<unsigned long>(g_missedImuTicks),
      static_cast<unsigned long>(g_missedTelemetryTicks));

  if (n < 0 || static_cast<size_t>(n) >= sizeof(g_statusBuf)) {
    writeLine("#status error=format_truncated");
    return;
  }
  writeLine(g_statusBuf);
}

static void handleCommand(char *line) {
  while (*line == ' ' || *line == '\t') {
    ++line;
  }
  size_t len = std::strlen(line);
  while (len > 0 && (line[len - 1] == ' ' || line[len - 1] == '\t')) {
    line[--len] = '\0';
  }

  if (std::strcmp(line, "@STATUS") == 0) {
    printStatus();
  } else if (std::strcmp(line, "@REBOOT") == 0) {
    writeLine("# rebooting");
    Serial.flush();
    ESP.restart();
  }
  // Unknown commands are ignored.
}

static void pollConsole() {
  while (Serial.available() > 0) {
    const int c = Serial.read();
    if (c < 0) {
      break;
    }

    if (c == '\r' || c == '\n') {
      if (g_cmdOverflow) {
        writeLine("# error: command too long");
        g_cmdOverflow = false;
        g_cmdLen = 0;
        continue;
      }
      if (g_cmdLen == 0) {
        continue;
      }
      g_cmdBuf[g_cmdLen] = '\0';
      handleCommand(g_cmdBuf);
      g_cmdLen = 0;
      continue;
    }

    if (g_cmdOverflow) {
      continue;
    }
    if (g_cmdLen + 1 < sizeof(g_cmdBuf)) {
      g_cmdBuf[g_cmdLen++] = static_cast<char>(c);
    } else {
      g_cmdOverflow = true;
    }
  }
}

// ---------------------------------------------------------------------------
// Arduino entry points.
// ---------------------------------------------------------------------------

void setup() {
  g_resetReason = static_cast<uint8_t>(esp_reset_reason());
  // Seed the 64-bit micros extension at the top of setup so t_us tracks boot.
  g_clock.update(micros());

  Serial.begin(cfg::SERIAL_BAUD);

  Serial.printf("# auris headpiece sensor node\n");
  Serial.printf("# serial: %lu 8N1 via onboard USB-UART bridge (serial only)\n",
                static_cast<unsigned long>(cfg::SERIAL_BAUD));
  Serial.printf("# reset: %u\n", static_cast<unsigned>(g_resetReason));
  Serial.printf(
      "# sensors: gy-521 mpu6050 at 0x%02x (same as pointer); "
      "gy-271 hmc5883l at 0x%02x (same as pointer)\n",
      static_cast<unsigned>(cfg::ADDR_MPU6050),
      static_cast<unsigned>(cfg::ADDR_HMC5883L));
  Serial.printf(
      "# pins: i2c sda=GPIO%u scl=GPIO%u clock=%lu Hz; sensors powered from 3V3\n",
      static_cast<unsigned>(cfg::PIN_I2C_SDA),
      static_cast<unsigned>(cfg::PIN_I2C_SCL),
      static_cast<unsigned long>(cfg::I2C_CLOCK_HZ));
  Serial.printf(
      "# camera: OV9281 is a direct USB UVC device to the host, mounted on the "
      "PCB with no connection to the ESP32; no camera code on this board\n");

  Wire.begin(cfg::PIN_I2C_SDA, cfg::PIN_I2C_SCL);
  Wire.setClock(cfg::I2C_CLOCK_HZ);
  Serial.printf("# i2c: begin sda=%u scl=%u clock=%lu\n",
                static_cast<unsigned>(cfg::PIN_I2C_SDA),
                static_cast<unsigned>(cfg::PIN_I2C_SCL),
                static_cast<unsigned long>(cfg::I2C_CLOCK_HZ));

  (void)attemptImuInit(true, true);
  (void)attemptMagInit(true);

  const uint32_t nowMs = millis();
  g_lastImuRetryMs = nowMs;
  g_lastImuConfigAttemptMs = nowMs;
  g_lastMagRetryMs = nowMs;

  writeLine(telemetryHeader());
  g_lastHeaderMs = millis();

  const uint32_t startUs = micros();
  g_clock.update(startUs);
  g_nextImuUs = startUs + cfg::IMU_PERIOD_US;
  g_nextTelemetryUs = startUs + cfg::TELEMETRY_PERIOD_US;
}

void loop() {
  const uint32_t nowUs = micros();
  const uint32_t nowMs = millis();
  g_clock.update(nowUs);

  if (reached(nowUs, g_nextImuUs)) {
    imuTick(nowMs);
    magTick();
    g_nextImuUs = advanceDeadline(g_nextImuUs, cfg::IMU_PERIOD_US, micros(),
                                  g_missedImuTicks);
  }

  if (reached(nowUs, g_nextTelemetryUs)) {
    emitTelemetry();
    g_nextTelemetryUs = advanceDeadline(
        g_nextTelemetryUs, cfg::TELEMETRY_PERIOD_US, micros(),
        g_missedTelemetryTicks);
  }

  retryMissingSensors(nowMs);
  pollConsole();
}
