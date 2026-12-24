/*
 * Auris pointer — USB sensor-node firmware.
 *
 * Runs on the pointer's 30-pin ESP32 DevKit V1 and connects directly to the
 * Raspberry Pi host through the board's onboard USB-to-UART bridge at
 * 460800 8N1 (serial only, no native USB data, no Wi-Fi/ESP-NOW/network).
 *
 * Responsibilities:
 *   - bring up the MPU6050 (GY-521, 0x68), HMC5883L (GY-271, 0x1E) and
 *     VL53L1X (CJMCU-531, 0x29, Pololu VL53L1X library 1.3.1);
 *   - sample the IMU at 200 Hz on the 5 ms grid, poll the magnetometer status
 *     and read its burst when ready, and poll the ToF dataReady flag while
 *     the button is held;
 *   - fuse the pointer's own attitude onboard with a Mahony gyro+accel filter
 *     into a body-to-world quaternion and intrinsic ZYX Euler angles;
 *   - while the button is held, stream versioned `P1,` CSV lines at nominally
 *     100 Hz over USB, with one final `btn=0` line on debounced release;
 *   - emit boot/log/header/status lines beginning with `#`, with the
 *     commented `#P1,...` header repeated every 5 s;
 *   - accept `@CAL`, `@STATUS`, `@DEFAULTS` and `@REBOOT` over USB console,
 *     persisting calibration and a boot counter in NVS namespace `auris`.
 *
 * The magnetometer is streamed raw (scaled to gauss) and is NOT fused onboard
 * in this pass; host-side calibration and yaw re-anchoring are documented in
 * README.md. The "laser" is the VL53L1X invisible infrared beam; there is no
 * separate laser pin.
 *
 * Build:   arduino-cli compile --profile pointer-sensor-node --output-dir dist .
 * Flash:   arduino-cli upload  --profile pointer-sensor-node --port /dev/ttyUSB0
 */

#include <Arduino.h>
#include <Wire.h>
#include <esp_system.h>

#include <cstdarg>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <strings.h>

#include "src/clock.h"
#include "src/config.h"
#include "src/fusion.h"
#include "src/gate.h"
#include "src/hmc5883l.h"
#include "src/mpu6050.h"
#include "src/packet.h"
#include "src/scaling.h"
#include "src/store.h"
#include "src/tof.h"

/** Degrees-to-radians factor for the fused gyro rate. */
static constexpr float kDegToRad = 0.017453292519943295f;

// ---------------------------------------------------------------------------
// Drivers and runtime state.
// ---------------------------------------------------------------------------

/** MPU6050 driver instance. */
static Mpu6050 g_mpu;
/** HMC5883L driver instance. */
static Hmc5883l g_mag;
/** Button-gated VL53L1X wrapper instance. */
static Tof g_tof;
/** Attitude filter instance. */
static MahonyFilter g_fusion;
/** NVS-backed settings instance. */
static Store g_store;
/** 32-bit micros() -> 64-bit monotonic microseconds extender. */
static MicrosClock g_clock;
/** Pure debounce/stream-gating state machine. */
static PointerGate g_gate;

/** Calibration currently in force. */
static Calibration g_cal;
/** Increments once per boot and survives resets; carried in every packet. */
static uint32_t g_bootId = 0;
/** Numeric esp_reset_reason() captured once at boot. */
static uint8_t g_resetReason = 0;
/** NVS begin result at boot. */
static bool g_nvsOk = false;
/** Packet sequence counter, starts at 0 and increments per emitted P1 line. */
static uint32_t g_seq = 0;

// Latest calibrated IMU values and fusion state.
static Vec3 g_accelG{0.0f, 0.0f, 0.0f};
static Vec3 g_gyroDps{0.0f, 0.0f, 0.0f};
static float g_tempC = 0.0f;
static bool g_hasImuSample = false;
static bool g_imuOk = false;
static bool g_fusionStarted = false;
static uint64_t g_lastFusionUs = 0;
static uint64_t g_lastImuSampleUs = 0;
static uint32_t g_imuSamples = 0;
static uint32_t g_imuZeroStreak = 0;
static uint32_t g_imuReconfigAttempts = 0;
static uint32_t g_imuReconfigSuccesses = 0;
static uint32_t g_lastImuRetryMs = 0;
static uint32_t g_lastImuConfigAttemptMs = 0;

// Latest raw scaled magnetometer values and status.
static MagGauss g_magGauss{0.0f, 0.0f, 0.0f};
static bool g_hasMagSample = false;
static bool g_magOk = false;
static uint64_t g_magTUs = 0;
static uint32_t g_magSamples = 0;
static uint32_t g_lastMagRetryMs = 0;
static bool g_qmcAck = false;

// ToF retry/recovery counters and timestamps.
static uint32_t g_lastTofRetryMs = 0;
static uint32_t g_tofReinits = 0;
static uint32_t g_tofRecoverFailures = 0;

// Button edge counters.
static uint32_t g_pressEdges = 0;
static uint32_t g_releaseEdges = 0;

// Scheduler state (32-bit micros deadlines, wrap-safe).
static uint32_t g_nextSensorUs = 0;
static uint32_t g_nextTelemetryUs = 0;
static uint32_t g_lastHeaderMs = 0;
static uint32_t g_missedSensorTicks = 0;
static uint32_t g_missedTelemetryTicks = 0;

// Fixed formatting and console buffers (no dynamic allocation in loop).
static char g_packetBuf[kPointerLineMax];
static char g_logBuf[cfg::LOG_LINE_MAX];
static char g_statusBuf[cfg::STATUS_LINE_MAX];
static char g_cmdBuf[cfg::CONSOLE_LINE_MAX];
static size_t g_cmdLen = 0;
static bool g_cmdOverflow = false;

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

/** Format one log line into a fixed buffer (no heap) and write it with LF. */
static void logLinef(const char *format, ...) {
  va_list args;
  va_start(args, format);
  const int n = std::vsnprintf(g_logBuf, sizeof(g_logBuf), format, args);
  va_end(args);
  if (n < 0 || static_cast<size_t>(n) >= sizeof(g_logBuf)) {
    writeLine("# error: log formatting failed");
    return;
  }
  writeLine(g_logBuf);
}

/** @return A short human-readable name for an esp_reset_reason() value. */
static const char *resetReasonName(uint8_t reason) {
  switch (reason) {
    case 1: return "power-on";
    case 2: return "external";
    case 3: return "software";
    case 4: return "panic";
    case 5: return "int-wdt";
    case 6: return "task-wdt";
    case 7: return "wdt";
    case 8: return "deep-sleep";
    case 9: return "brownout";
    case 10: return "sdio";
    default: return "other";
  }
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

static bool tofOkNow(uint32_t nowMs) {
  return g_tof.rangeOk(nowMs);
}

static uint8_t flagsAt(uint32_t nowMs) {
  return pointerFlags(g_cal.valid, imuOkNow(), tofOkNow(nowMs), magOkNow());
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
      logLinef(
          "# mpu6050: missing or wrong identity at 0x%02x: who_am_i=0x%02x "
          "(expected 0x68); read_err=%lu write_err=%lu; retrying every %lu ms",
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
      logLinef(
          "# mpu6050: who_am_i=0x68 identity=ok; configuration FAILED "
          "(config_err=%lu read_err=%lu write_err=%lu); retrying every %lu ms",
          static_cast<unsigned long>(g_mpu.configErrors()),
          static_cast<unsigned long>(g_mpu.readErrors()),
          static_cast<unsigned long>(g_mpu.writeErrors()),
          static_cast<unsigned long>(cfg::SENSOR_RETRY_INTERVAL_MS));
    }
    return false;
  }

  g_imuZeroStreak = 0;
  if (boot) {
    logLinef(
        "# mpu6050: who_am_i=0x68 identity=ok; configuration verified "
        "(PWR_MGMT_1 0x01, CONFIG 0x02, SMPLRT_DIV 4, "
        "GYRO_CONFIG 0x08, ACCEL_CONFIG 0x08)");
  } else {
    logLinef(
        "# mpu6050: init recovered (who_am_i=0x68 identity=ok, "
        "configuration verified)");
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
      logLinef(
          "# hmc5883l: missing or wrong identity at 0x%02x: id=0x%02x 0x%02x "
          "0x%02x (expected 'H43'=0x48 0x34 0x33); read_err=%lu write_err=%lu; "
          "%s; retrying every %lu ms",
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
      logLinef(
          "# hmc5883l: id='H43' identity=ok; configuration FAILED "
          "(config_err=%lu read_err=%lu write_err=%lu); retrying every %lu ms",
          static_cast<unsigned long>(g_mag.configErrors()),
          static_cast<unsigned long>(g_mag.readErrors()),
          static_cast<unsigned long>(g_mag.writeErrors()),
          static_cast<unsigned long>(cfg::SENSOR_RETRY_INTERVAL_MS));
    }
    return false;
  }

  g_qmcAck = false;
  if (boot) {
    logLinef(
        "# hmc5883l: id='H43' identity=ok; configuration verified "
        "(CRA 0x18 75 Hz, CRB 0x20 +/-1.3 Ga, MR 0x00 continuous)");
  } else {
    logLinef(
        "# hmc5883l: init recovered (id='H43' identity=ok, configuration "
        "verified)");
  }
  return true;
}

/**
 * Reset and initialize the VL53L1X, logging each result at boot/recovery.
 *
 * The XSHUT reset and library init are intentionally blocking (>= 110 ms
 * XSHUT plus sensor init); this runs at boot or on a rate-limited retry or
 * stale-recovery attempt, and any deadlines missed while it blocks are skipped
 * and counted by the scheduler.
 *
 * @param boot True to log the initial bring-up result.
 * @param nowMs Current millisecond time (used to start ranging if held).
 * @return true when the sensor is initialized and configured.
 */
static bool attemptTofInit(bool boot, uint32_t nowMs) {
  const bool ok = g_tof.begin();
  if (ok) {
    const uint8_t *id = g_tof.identity();
    if (boot) {
      logLinef(
          "# vl53l1x: identity=%02X %02X %02X %02X (model 0x%02X%02X at "
          "0x010F) ok; long mode, %lu us budget, %lu ms period; "
          "ranging gated by button",
          static_cast<unsigned>(id[0]), static_cast<unsigned>(id[1]),
          static_cast<unsigned>(id[2]), static_cast<unsigned>(id[3]),
          static_cast<unsigned>(id[0]), static_cast<unsigned>(id[1]),
          static_cast<unsigned long>(cfg::TOF_BUDGET_US),
          static_cast<unsigned long>(cfg::TOF_PERIOD_MS));
    } else {
      logLinef(
          "# vl53l1x: init recovered (identity=%02X %02X %02X %02X; "
          "long mode, %lu us budget, %lu ms period)",
          static_cast<unsigned>(id[0]), static_cast<unsigned>(id[1]),
          static_cast<unsigned>(id[2]), static_cast<unsigned>(id[3]),
          static_cast<unsigned long>(cfg::TOF_BUDGET_US),
          static_cast<unsigned long>(cfg::TOF_PERIOD_MS));
    }
    if (g_gate.held()) {
      g_tof.startPress(nowMs);
    }
  } else if (boot) {
    const uint8_t *id = g_tof.identity();
    if (!g_tof.identityOk()) {
      logLinef(
          "# vl53l1x: missing or no answer at 0x%02x (init_failures=%lu); "
          "check XSHUT GPIO%u, 3V3, SDA/SCL; retrying every %lu ms",
          static_cast<unsigned>(cfg::ADDR_VL53L1X),
          static_cast<unsigned long>(g_tof.initFailures()),
          static_cast<unsigned>(cfg::PIN_TOF_XSHUT),
          static_cast<unsigned long>(cfg::SENSOR_RETRY_INTERVAL_MS));
    } else if (!g_tof.modelOk()) {
      logLinef(
          "# vl53l1x: wrong model id=%02X %02X %02X %02X at 0x010F "
          "(expected 0xEACC); not treated as VL53L1X; retrying every %lu ms",
          static_cast<unsigned>(id[0]), static_cast<unsigned>(id[1]),
          static_cast<unsigned>(id[2]), static_cast<unsigned>(id[3]),
          static_cast<unsigned long>(cfg::SENSOR_RETRY_INTERVAL_MS));
    } else {
      logLinef(
          "# vl53l1x: model 0xEACC identity ok; init/config FAILED "
          "(init_failures=%lu read_err=%lu write_err=%lu); "
          "retrying every %lu ms",
          static_cast<unsigned long>(g_tof.initFailures()),
          static_cast<unsigned long>(g_tof.readErrors()),
          static_cast<unsigned long>(g_tof.writeErrors()),
          static_cast<unsigned long>(cfg::SENSOR_RETRY_INTERVAL_MS));
    }
  }
  return ok;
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

  if (!g_tof.initialized() &&
      static_cast<uint32_t>(nowMs - g_lastTofRetryMs) >=
          cfg::SENSOR_RETRY_INTERVAL_MS) {
    g_lastTofRetryMs = nowMs;
    (void)attemptTofInit(false, nowMs);
  }
}

/** Rate-limited stale-recovery attempt for a pressed ToF with no fresh data. */
static void maybeRecoverTof(uint32_t nowMs) {
  if (!g_gate.held() || !g_tof.initialized()) {
    return;
  }
  if (!g_tof.stale(nowMs)) {
    return;
  }
  if (static_cast<uint32_t>(nowMs - g_lastTofRetryMs) <
      cfg::SENSOR_RETRY_INTERVAL_MS) {
    return;
  }

  g_lastTofRetryMs = nowMs;
  ++g_tofReinits;
  const int32_t age = g_tof.hasLiveRange() ? g_tof.rangeAgeMs(nowMs) : -1;
  g_tof.invalidateLive();
  logLinef(
      "# vl53l1x: stale > %lu ms while pressed (range_age=%ld); "
      "reinit attempt %lu",
      static_cast<unsigned long>(cfg::TOF_STALE_MS), static_cast<long>(age),
      static_cast<unsigned long>(g_tofReinits));

  if (!attemptTofInit(false, nowMs)) {
    ++g_tofRecoverFailures;
    logLinef(
        "# vl53l1x: reinit FAILED (recover_failures=%lu init_failures=%lu "
        "read_err=%lu write_err=%lu); retrying every %lu ms",
        static_cast<unsigned long>(g_tofRecoverFailures),
        static_cast<unsigned long>(g_tof.initFailures()),
        static_cast<unsigned long>(g_tof.readErrors()),
        static_cast<unsigned long>(g_tof.writeErrors()),
        static_cast<unsigned long>(cfg::SENSOR_RETRY_INTERVAL_MS));
  }
}

// ---------------------------------------------------------------------------
// Sensor ticks (5 ms grid).
// ---------------------------------------------------------------------------

/** Sample one MPU6050 burst, apply calibration, and advance fusion. */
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
      logLinef(
          "# mpu6050: %lu consecutive all-zero bursts; attempting "
          "reconfiguration (attempt %lu)",
          static_cast<unsigned long>(g_imuZeroStreak),
          static_cast<unsigned long>(g_imuReconfigAttempts));
      if (g_mpu.configure(false)) {
        ++g_imuReconfigSuccesses;
        g_imuZeroStreak = 0;
        logLinef(
            "# mpu6050: reconfiguration ok (successes=%lu)",
            static_cast<unsigned long>(g_imuReconfigSuccesses));
      } else {
        logLinef(
            "# mpu6050: reconfiguration FAILED (config_err=%lu read_err=%lu "
            "write_err=%lu); retrying every %lu ms",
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
  const ImuScaled scaled = scaleMpu6050(raw);
  g_accelG = Vec3{scaled.axG - g_cal.accelOffsetG.x,
                  scaled.ayG - g_cal.accelOffsetG.y,
                  scaled.azG - g_cal.accelOffsetG.z};
  g_gyroDps = Vec3{scaled.gxDps - g_cal.gyroBiasDps.x,
                   scaled.gyDps - g_cal.gyroBiasDps.y,
                   scaled.gzDps - g_cal.gyroBiasDps.z};
  g_tempC = scaled.tempC;

  const uint64_t sampleUs = g_clock.update(micros());
  g_lastImuSampleUs = sampleUs;
  g_hasImuSample = true;
  ++g_imuSamples;
  g_imuOk = true;

  const Vec3 gyroRad{g_gyroDps.x * kDegToRad, g_gyroDps.y * kDegToRad,
                     g_gyroDps.z * kDegToRad};
  if (!g_fusionStarted) {
    g_fusion.begin(g_accelG);
    g_fusionStarted = true;
    g_lastFusionUs = sampleUs;
  } else {
    const uint64_t deltaUs = sampleUs - g_lastFusionUs;
    g_lastFusionUs = sampleUs;
    const float dt = static_cast<float>(deltaUs) / 1000000.0f;
    g_fusion.update(gyroRad, g_accelG, dt);
  }
}

/** Poll HMC5883L status RDY on the 5 ms grid and read when ready. */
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

  g_magGauss = scaleHmc5883l(raw);
  g_magTUs = g_clock.update(micros());
  g_hasMagSample = true;
  ++g_magSamples;
  g_magOk = true;
}

// ---------------------------------------------------------------------------
// Telemetry emission (10 ms grid + single release packet).
// ---------------------------------------------------------------------------

/**
 * Build one P1 packet from the current runtime state.
 *
 * Before the first valid IMU sample the orientation fields stay zero (the
 * fusion identity is internal only), range fields stay at the -1/255/-1
 * sentinel, and flags report the real validity bits.
 */
static PointerPacket buildPacket(uint64_t nowUs, uint32_t nowMs,
                                 uint8_t button) {
  PointerPacket p{};
  p.seq = g_seq;
  p.tUs = nowUs;
  p.bootId = g_bootId;
  p.button = button;

  if (g_hasImuSample) {
    p.q = g_fusion.quaternion();
    p.euler = g_fusion.eulerDeg();
  }
  p.gyroDps = g_gyroDps;
  p.accelG = g_accelG;
  p.tempC = g_tempC;
  p.mxG = g_magGauss.x;
  p.myG = g_magGauss.y;
  p.mzG = g_magGauss.z;

  if (g_tof.hasLiveRange()) {
    p.rangeMm = static_cast<int32_t>(g_tof.rangeMm());
    p.rangeStatus = g_tof.rangeStatus();
    p.rangeAgeMs = g_tof.rangeAgeMs(nowMs);
  }

  p.flags = pointerFlags(g_cal.valid, imuOkNow(), tofOkNow(nowMs), magOkNow());
  p.resetReason = g_resetReason;
  return p;
}

/** Format, transmit and count one P1 line (adds LF, increments seq on emit). */
static void emitPacket(uint8_t button) {
  const uint32_t emitMs = millis();
  const uint64_t nowUs = g_clock.update(micros());
  const PointerPacket p = buildPacket(nowUs, emitMs, button);
  const int written = formatPointerPacket(g_packetBuf, sizeof(g_packetBuf), p);
  if (written < 0) {
    writeLine("# error: packet formatting failed");
    return;
  }
  Serial.write(reinterpret_cast<const uint8_t *>(g_packetBuf),
               static_cast<size_t>(written));
  Serial.write(static_cast<uint8_t>('\n'));
  ++g_seq;
}

// ---------------------------------------------------------------------------
// USB console (line-based, non-blocking input collection).
// ---------------------------------------------------------------------------

static void printStatus() {
  const uint32_t nowMs = millis();
  const uint64_t nowUs = g_clock.update(micros());
  const uint8_t flags = flagsAt(nowMs);
  const int32_t age =
      g_tof.hasLiveRange() ? g_tof.rangeAgeMs(nowMs) : -1;
  const int32_t rangeMm =
      g_tof.hasLiveRange() ? static_cast<int32_t>(g_tof.rangeMm()) : -1;
  const unsigned rangeStatus =
      g_tof.hasLiveRange() ? static_cast<unsigned>(g_tof.rangeStatus()) : 255u;
  const uint8_t *tofId = g_tof.identity();

  int n = std::snprintf(
      g_statusBuf, sizeof(g_statusBuf),
      "#status boot=%lu boot_persisted=%d reset=%u(%s) nvs=%d cal=%d "
      "seq=%lu flags=0x%02X t_us=%llu btn_held=%d",
      static_cast<unsigned long>(g_bootId),
      g_store.bootIdPersisted() ? 1 : 0,
      static_cast<unsigned>(g_resetReason), resetReasonName(g_resetReason),
      g_nvsOk ? 1 : 0, g_cal.valid ? 1 : 0, static_cast<unsigned long>(g_seq),
      static_cast<unsigned>(flags), static_cast<unsigned long long>(nowUs),
      g_gate.held() ? 1 : 0);
  if (n < 0 || static_cast<size_t>(n) >= sizeof(g_statusBuf)) {
    writeLine("#status error=format_truncated");
    return;
  }
  writeLine(g_statusBuf);

  n = std::snprintf(
      g_statusBuf, sizeof(g_statusBuf),
      "#cal valid=%d ax=%.4f ay=%.4f az=%.4f gx=%.3f gy=%.3f gz=%.3f",
      g_cal.valid ? 1 : 0, static_cast<double>(g_cal.accelOffsetG.x),
      static_cast<double>(g_cal.accelOffsetG.y),
      static_cast<double>(g_cal.accelOffsetG.z),
      static_cast<double>(g_cal.gyroBiasDps.x),
      static_cast<double>(g_cal.gyroBiasDps.y),
      static_cast<double>(g_cal.gyroBiasDps.z));
  if (n < 0 || static_cast<size_t>(n) >= sizeof(g_statusBuf)) {
    writeLine("#status error=format_truncated");
    return;
  }
  writeLine(g_statusBuf);

  n = std::snprintf(
      g_statusBuf, sizeof(g_statusBuf),
      "#imu ok=%d identity=%d configured=%d whoami=0x%02x samples=%lu "
      "read_err=%lu write_err=%lu config_err=%lu zero_streak=%lu "
      "reconfig_attempts=%lu reconfigs=%lu last_t_us=%llu",
      imuOkNow() ? 1 : 0, g_mpu.identityOk() ? 1 : 0,
      g_mpu.configured() ? 1 : 0, static_cast<unsigned>(g_mpu.whoAmI()),
      static_cast<unsigned long>(g_imuSamples),
      static_cast<unsigned long>(g_mpu.readErrors()),
      static_cast<unsigned long>(g_mpu.writeErrors()),
      static_cast<unsigned long>(g_mpu.configErrors()),
      static_cast<unsigned long>(g_imuZeroStreak),
      static_cast<unsigned long>(g_imuReconfigAttempts),
      static_cast<unsigned long>(g_imuReconfigSuccesses),
      static_cast<unsigned long long>(g_hasImuSample ? g_lastImuSampleUs : 0ULL));
  if (n < 0 || static_cast<size_t>(n) >= sizeof(g_statusBuf)) {
    writeLine("#status error=format_truncated");
    return;
  }
  writeLine(g_statusBuf);

  n = std::snprintf(
      g_statusBuf, sizeof(g_statusBuf),
      "#mag ok=%d identity=%d configured=%d id=%02x%02x%02x samples=%lu "
      "read_err=%lu write_err=%lu config_err=%lu qmc_0x0d_ack=%u "
      "last_t_us=%llu",
      magOkNow() ? 1 : 0, g_mag.identityOk() ? 1 : 0,
      g_mag.configured() ? 1 : 0, static_cast<unsigned>(g_mag.idA()),
      static_cast<unsigned>(g_mag.idB()),
      static_cast<unsigned>(g_mag.idC()),
      static_cast<unsigned long>(g_magSamples),
      static_cast<unsigned long>(g_mag.readErrors()),
      static_cast<unsigned long>(g_mag.writeErrors()),
      static_cast<unsigned long>(g_mag.configErrors()), g_qmcAck ? 1u : 0u,
      static_cast<unsigned long long>(g_hasMagSample ? g_magTUs : 0ULL));
  if (n < 0 || static_cast<size_t>(n) >= sizeof(g_statusBuf)) {
    writeLine("#status error=format_truncated");
    return;
  }
  writeLine(g_statusBuf);

  n = std::snprintf(
      g_statusBuf, sizeof(g_statusBuf),
      "#tof initialized=%d ranging=%d pressed=%d live=%d range_mm=%ld "
      "range_status=%u range_age_ms=%ld samples=%lu init_failures=%lu "
      "reinits=%lu recover_failures=%lu read_err=%lu write_err=%lu "
      "id=%02x%02x%02x%02x",
      g_tof.initialized() ? 1 : 0, g_tof.ranging() ? 1 : 0,
      g_tof.pressed() ? 1 : 0, g_tof.hasLiveRange() ? 1 : 0,
      static_cast<long>(rangeMm), rangeStatus, static_cast<long>(age),
      static_cast<unsigned long>(g_tof.samples()),
      static_cast<unsigned long>(g_tof.initFailures()),
      static_cast<unsigned long>(g_tofReinits),
      static_cast<unsigned long>(g_tofRecoverFailures),
      static_cast<unsigned long>(g_tof.readErrors()),
      static_cast<unsigned long>(g_tof.writeErrors()),
      static_cast<unsigned>(tofId[0]), static_cast<unsigned>(tofId[1]),
      static_cast<unsigned>(tofId[2]), static_cast<unsigned>(tofId[3]));
  if (n < 0 || static_cast<size_t>(n) >= sizeof(g_statusBuf)) {
    writeLine("#status error=format_truncated");
    return;
  }
  writeLine(g_statusBuf);

  n = std::snprintf(
      g_statusBuf, sizeof(g_statusBuf),
      "#sched sensor_period_us=%lu telemetry_period_us=%lu "
      "missed_sensor_ticks=%lu missed_telemetry_ticks=%lu presses=%lu "
      "releases=%lu",
      static_cast<unsigned long>(cfg::SENSOR_PERIOD_US),
      static_cast<unsigned long>(cfg::TELEMETRY_PERIOD_US),
      static_cast<unsigned long>(g_missedSensorTicks),
      static_cast<unsigned long>(g_missedTelemetryTicks),
      static_cast<unsigned long>(g_pressEdges),
      static_cast<unsigned long>(g_releaseEdges));
  if (n < 0 || static_cast<size_t>(n) >= sizeof(g_statusBuf)) {
    writeLine("#status error=format_truncated");
    return;
  }
  writeLine(g_statusBuf);
}

/**
 * Run the flat, sensor +Z up and still calibration and store it in NVS.
 *
 * Samples 400 IMU bursts at 5 ms with the pointer flat (sensor +Z up) and
 * still, rejects if gyro peak-to-peak > 8 deg/s or accel peak-to-peak >
 * 0.35 g, stores accelOffsetG = mean - (0,0,1) and gyroBiasDps = mean in NVS,
 * and re-seeds fusion from the corrected mean. Blocks roughly 2 s; the loop's
 * skipped deadlines are counted by the scheduler when it resumes.
 */
static void runCalibration() {
  writeLine("#cal place the pointer flat (sensor +Z up) and still; sampling 2 s");

  if (!g_mpu.identityOk() || !g_mpu.configured()) {
    writeLine("#cal aborted: MPU6050 not ready");
    return;
  }

  double sumA[3] = {0.0, 0.0, 0.0};
  double sumG[3] = {0.0, 0.0, 0.0};
  double sumTemp = 0.0;
  float aMin[3] = {1.0e9f, 1.0e9f, 1.0e9f};
  float aMax[3] = {-1.0e9f, -1.0e9f, -1.0e9f};
  float gMin[3] = {1.0e9f, 1.0e9f, 1.0e9f};
  float gMax[3] = {-1.0e9f, -1.0e9f, -1.0e9f};

  for (uint32_t i = 0; i < cfg::CAL_SAMPLES; ++i) {
    ImuRaw raw{};
    if (!g_mpu.readBurst(raw) || imuRawAllZero(raw)) {
      logLinef("#cal aborted: IMU read failed at sample %lu",
                    static_cast<unsigned long>(i));
      return;
    }
    const ImuScaled s = scaleMpu6050(raw);
    const float a[3] = {s.axG, s.ayG, s.azG};
    const float g[3] = {s.gxDps, s.gyDps, s.gzDps};
    for (uint8_t axis = 0; axis < 3; ++axis) {
      sumA[axis] += static_cast<double>(a[axis]);
      sumG[axis] += static_cast<double>(g[axis]);
      if (a[axis] < aMin[axis]) {
        aMin[axis] = a[axis];
      }
      if (a[axis] > aMax[axis]) {
        aMax[axis] = a[axis];
      }
      if (g[axis] < gMin[axis]) {
        gMin[axis] = g[axis];
      }
      if (g[axis] > gMax[axis]) {
        gMax[axis] = g[axis];
      }
    }
    sumTemp += static_cast<double>(s.tempC);
    delay(cfg::CAL_PERIOD_MS);
  }

  float aSpread = 0.0f;
  float gSpread = 0.0f;
  for (uint8_t axis = 0; axis < 3; ++axis) {
    const float aRange = aMax[axis] - aMin[axis];
    const float gRange = gMax[axis] - gMin[axis];
    if (aRange > aSpread) {
      aSpread = aRange;
    }
    if (gRange > gSpread) {
      gSpread = gRange;
    }
  }
  if (gSpread > cfg::CAL_GYRO_MAX_SPREAD_DPS ||
      aSpread > cfg::CAL_ACCEL_MAX_SPREAD_G) {
    logLinef(
        "#cal unstable: accel spread %.3f g, gyro spread %.2f dps; "
        "not saved",
        static_cast<double>(aSpread), static_cast<double>(gSpread));
    return;
  }

  const Vec3 meanA{static_cast<float>(sumA[0] / cfg::CAL_SAMPLES),
                   static_cast<float>(sumA[1] / cfg::CAL_SAMPLES),
                   static_cast<float>(sumA[2] / cfg::CAL_SAMPLES)};
  const Vec3 meanG{static_cast<float>(sumG[0] / cfg::CAL_SAMPLES),
                   static_cast<float>(sumG[1] / cfg::CAL_SAMPLES),
                   static_cast<float>(sumG[2] / cfg::CAL_SAMPLES)};
  const float meanTemp =
      static_cast<float>(sumTemp / static_cast<double>(cfg::CAL_SAMPLES));

  Calibration next{};
  next.valid = true;
  next.accelOffsetG = accelOffsetFromFlatMean(meanA);
  next.gyroBiasDps = meanG;
  if (!g_store.saveCalibration(next)) {
    writeLine("#cal warning: NVS write failed; calibration is RAM-only");
  }
  g_cal = next;

  const Vec3 corrected{meanA.x - g_cal.accelOffsetG.x,
                       meanA.y - g_cal.accelOffsetG.y,
                       meanA.z - g_cal.accelOffsetG.z};
  g_fusion.begin(corrected);
  g_fusionStarted = true;
  g_lastFusionUs = g_clock.update(micros());
  g_accelG = corrected;
  g_gyroDps = Vec3{meanG.x - g_cal.gyroBiasDps.x,
                   meanG.y - g_cal.gyroBiasDps.y,
                   meanG.z - g_cal.gyroBiasDps.z};
  g_tempC = meanTemp;
  g_hasImuSample = true;
  g_imuOk = true;
  g_imuZeroStreak = 0;

  logLinef(
      "#cal saved accel=(%.4f, %.4f, %.4f) g gyro=(%.3f, %.3f, %.3f) dps",
      static_cast<double>(g_cal.accelOffsetG.x),
      static_cast<double>(g_cal.accelOffsetG.y),
      static_cast<double>(g_cal.accelOffsetG.z),
      static_cast<double>(g_cal.gyroBiasDps.x),
      static_cast<double>(g_cal.gyroBiasDps.y),
      static_cast<double>(g_cal.gyroBiasDps.z));
}

static void handleCommand(char *line) {
  while (*line == ' ' || *line == '\t') {
    ++line;
  }
  size_t len = std::strlen(line);
  while (len > 0 && (line[len - 1] == ' ' || line[len - 1] == '\t')) {
    line[--len] = '\0';
  }
  if (len == 0) {
    return;
  }

  if (strcasecmp(line, "@CAL") == 0) {
    runCalibration();
  } else if (strcasecmp(line, "@STATUS") == 0) {
    printStatus();
  } else if (strcasecmp(line, "@DEFAULTS") == 0) {
    g_store.clearAll();
    g_cal = Calibration{};
    // Drop cached calibration-dependent orientation and sample state so no
    // pre-default values are presented as current; the next valid IMU sample
    // re-seeds fusion cleanly with zero offsets.
    g_fusion = MahonyFilter{};
    g_fusionStarted = false;
    g_lastFusionUs = 0;
    g_accelG = Vec3{0.0f, 0.0f, 0.0f};
    g_gyroDps = Vec3{0.0f, 0.0f, 0.0f};
    g_tempC = 0.0f;
    g_hasImuSample = false;
    g_imuOk = false;
    g_lastImuSampleUs = 0;
    g_imuZeroStreak = 0;
    g_magGauss = MagGauss{0.0f, 0.0f, 0.0f};
    g_hasMagSample = false;
    g_magOk = false;
    g_magTUs = 0;
    writeLine(
        "#defaults cleared (calibration and boot counter; sensor caches reset)");
  } else if (strcasecmp(line, "@REBOOT") == 0) {
    writeLine("# rebooting");
    Serial.flush();
    ESP.restart();
  } else {
    logLinef("# unknown command: %s", line);
  }
}

static void pollConsole() {
  // Drain a bounded number of bytes per loop so continuous serial input cannot
  // starve the 5/10 ms scheduler; any remainder is processed on later loops.
  for (size_t drained = 0;
       drained < cfg::CONSOLE_DRAIN_MAX_BYTES && Serial.available() > 0;
       ++drained) {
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
// LED (provisioning/fault only).
// ---------------------------------------------------------------------------

/** Blink the onboard LED on a sensor fault; off otherwise. */
static void updateLed(uint32_t nowMs) {
  const bool fault = !g_mpu.identityOk() || !g_mpu.configured() ||
                     !g_mag.identityOk() || !g_mag.configured() ||
                     !g_tof.initialized() || !g_imuOk ||
                     (g_gate.held() && !g_tof.rangeOk(nowMs));
  if (fault) {
    digitalWrite(cfg::PIN_LED, ((nowMs / 100u) % 2u) == 0 ? HIGH : LOW);
  } else {
    digitalWrite(cfg::PIN_LED, LOW);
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
  pinMode(cfg::PIN_LED, OUTPUT);
  digitalWrite(cfg::PIN_LED, LOW);

  pinMode(cfg::PIN_BUTTON, INPUT_PULLUP);
  const uint32_t bootMs = millis();
  g_gate.init(bootMs, digitalRead(cfg::PIN_BUTTON) == LOW);

  Wire.begin(cfg::PIN_I2C_SDA, cfg::PIN_I2C_SCL);
  Wire.setClock(cfg::I2C_CLOCK_HZ);

  g_nvsOk = g_store.begin();
  g_cal = g_store.calibration();
  g_bootId = g_store.nextBootId();

  writeLine("# Auris pointer sensor node");
  logLinef("#build %s %s", __DATE__, __TIME__);
  logLinef(
      "#serial: %lu 8N1 via onboard USB-UART bridge (serial only; "
      "no Wi-Fi/ESP-NOW)",
      static_cast<unsigned long>(cfg::SERIAL_BAUD));
  logLinef("#reset: %u(%s)", static_cast<unsigned>(g_resetReason),
                resetReasonName(g_resetReason));
  logLinef("#boot=%lu nvs=%d cal=%d boot_persisted=%d",
                static_cast<unsigned long>(g_bootId), g_nvsOk ? 1 : 0,
                g_cal.valid ? 1 : 0, g_store.bootIdPersisted() ? 1 : 0);
  if (g_nvsOk && !g_store.bootIdPersisted()) {
    writeLine(
        "#boot warning: boot counter write failed; not persisted "
        "(id may repeat after reset)");
  }
  if (!g_cal.valid) {
    writeLine("#cal missing: run @CAL with the pointer flat, sensor +Z up, still");
  }
  logLinef(
      "#pins: i2c sda=GPIO%u scl=GPIO%u clock=%lu Hz; tof xshut=GPIO%u "
      "(driven, never floated); button=GPIO%u INPUT_PULLUP (pressed LOW); "
      "led=GPIO%u",
      static_cast<unsigned>(cfg::PIN_I2C_SDA),
      static_cast<unsigned>(cfg::PIN_I2C_SCL),
      static_cast<unsigned long>(cfg::I2C_CLOCK_HZ),
      static_cast<unsigned>(cfg::PIN_TOF_XSHUT),
      static_cast<unsigned>(cfg::PIN_BUTTON),
      static_cast<unsigned>(cfg::PIN_LED));
  logLinef(
      "#sensors: mpu6050 0x%02x (GY-521, AD0 grounded); hmc5883l 0x%02x "
      "(GY-271, verify H43); vl53l1x 0x%02x (0xEACC at 0x010F); "
      "powered from 3V3",
      static_cast<unsigned>(cfg::ADDR_MPU6050),
      static_cast<unsigned>(cfg::ADDR_HMC5883L),
      static_cast<unsigned>(cfg::ADDR_VL53L1X));

  (void)attemptImuInit(true, true);
  (void)attemptMagInit(true);
  (void)attemptTofInit(true, millis());

  const uint32_t nowMs = millis();
  g_lastImuRetryMs = nowMs;
  g_lastImuConfigAttemptMs = nowMs;
  g_lastMagRetryMs = nowMs;
  g_lastTofRetryMs = nowMs;

  writeLine(packetHeader());
  g_lastHeaderMs = millis();
  writeLine("#ready; hold the button to stream P1 measurements");

  const uint32_t startUs = micros();
  g_clock.update(startUs);
  g_nextSensorUs = startUs + cfg::SENSOR_PERIOD_US;
  g_nextTelemetryUs = startUs + cfg::TELEMETRY_PERIOD_US;
}

void loop() {
  const uint32_t nowUs = micros();
  uint32_t nowMs = millis();
  g_clock.update(nowUs);

  const bool rawPressed = digitalRead(cfg::PIN_BUTTON) == LOW;
  const bool telemetryDue = reached(nowUs, g_nextTelemetryUs);
  const GateStep step = g_gate.step(nowMs, rawPressed, telemetryDue);

  bool releaseEvent = false;
  if (step.press) {
    ++g_pressEdges;
    g_tof.startPress(nowMs);
  }
  if (step.release) {
    ++g_releaseEdges;
    releaseEvent = true;
    g_tof.stopPress();
  }

  if (reached(nowUs, g_nextSensorUs)) {
    imuTick(nowMs);
    magTick();
    if (g_gate.held() && g_tof.initialized()) {
      g_tof.poll(nowMs);
      if (g_tof.stale(nowMs)) {
        maybeRecoverTof(nowMs);
      }
    }
    g_nextSensorUs = advanceDeadline(
        g_nextSensorUs, cfg::SENSOR_PERIOD_US, micros(), g_missedSensorTicks);
  }

  if (releaseEvent) {
    emitPacket(0);
  } else if (step.emitHeld) {
    emitPacket(1);
  }
  if (telemetryDue) {
    g_nextTelemetryUs = advanceDeadline(g_nextTelemetryUs,
                                        cfg::TELEMETRY_PERIOD_US, micros(),
                                        g_missedTelemetryTicks);
  }

  nowMs = millis();
  if (static_cast<uint32_t>(nowMs - g_lastHeaderMs) >=
      cfg::HEADER_PERIOD_MS) {
    g_lastHeaderMs = nowMs;
    writeLine(packetHeader());
  }

  retryMissingSensors(nowMs);
  pollConsole();
  updateLed(nowMs);
}
