#pragma once

#include <cstddef>
#include <cstdint>

/**
 * Compile-time configuration for the Auris pointer sensor-node firmware.
 *
 * All values here are build constants: pins, bus speed, addresses, sample and
 * telemetry periods, full-scale gains, recovery thresholds, calibration
 * sampling, packet flags, and serial buffer limits. Calibration offsets and the
 * boot counter are runtime values persisted in NVS (src/store.h), not here.
 *
 * The pointer connects directly to the Raspberry Pi host by USB through the
 * 30-pin ESP32 DevKit V1's onboard USB-to-UART bridge. No Wi-Fi, ESP-NOW, or
 * network path exists in this firmware.
 */
namespace cfg {

// ---------------------------------------------------------------------------
// Board and buses.
//
// 30-pin ESP32 DevKit V1 (the current pointer and headpiece designs both use
// this board). Physical pin map, antenna end at left and USB end at right,
// looking at the module component side:
//   top row    (left->right): D23, D22(SCL), TX0, RX0, D21(SDA), D19, D18, D5,
//                             GPIO17/TX2, GPIO16/RX2, D4, D2, D15, GND, 3V3
//   bottom row (left->right): EN, GPIO36/VP, GPIO39/VN, D34, D35, D32, D33,
//                             D25, D26, D27, D14, D12, D13, GND, VIN
// Silkscreen labels are the pin authority. Never use VIN/5V as a ground; the
// sensor modules are supplied from the 3V3 rail.
// ---------------------------------------------------------------------------

/** I2C SDA: top-row label D21 (between RX0 and D19), shared by all sensors. */
constexpr uint8_t PIN_I2C_SDA = 21;
/** I2C SCL: top-row label D22 (between D23 and TX0), shared by all sensors. */
constexpr uint8_t PIN_I2C_SCL = 22;
/** ToF XSHUT: bottom-row label D27 (between D26 and D14), actively driven. */
constexpr uint8_t PIN_TOF_XSHUT = 27;
/** Button: top-row label D18 (between D19 and D5); INPUT_PULLUP, LOW=pressed. */
constexpr uint8_t PIN_BUTTON = 18;
/** Onboard LED: top-row label D2 (between D4 and D15), no external wire. */
constexpr uint8_t PIN_LED = 2;

/** Shared I2C bus clock, the datasheet ceiling for the sensors. */
constexpr uint32_t I2C_CLOCK_HZ = 400000;
/** USB-UART bridge serial rate: 460800 8N1 (serial only, no native USB data). */
constexpr uint32_t SERIAL_BAUD = 460800;

/** MPU6050 (GY-521) address with AD0 grounded. Floating AD0 moves it to 0x69. */
constexpr uint8_t ADDR_MPU6050 = 0x68;
/** VL53L1X (CJMCU-531) fixed I2C address. */
constexpr uint8_t ADDR_VL53L1X = 0x29;
/** HMC5883L (GY-271) I2C address. */
constexpr uint8_t ADDR_HMC5883L = 0x1E;
/** QMC5883L clone address; probed only to log a hint, never read as HMC5883L. */
constexpr uint8_t ADDR_QMC5883L = 0x0D;

// ---------------------------------------------------------------------------
// Timing.
// ---------------------------------------------------------------------------

/** Sensor grid: 200 Hz (MPU6050 burst, HMC5883L poll, ToF poll when live). */
constexpr uint32_t SENSOR_PERIOD_US = 5000;
/** Telemetry grid: 100 Hz while the button is held, phase-coherent with 5 ms. */
constexpr uint32_t TELEMETRY_PERIOD_US = 10000;
/** Repeat the commented column header every 5 s (boot + 5 s). */
constexpr uint32_t HEADER_PERIOD_MS = 5000;
/** Minimum spacing between missing/unconfigured sensor retry attempts. */
constexpr uint32_t SENSOR_RETRY_INTERVAL_MS = 1000;
/** Button debounce interval in milliseconds. */
constexpr uint32_t BUTTON_DEBOUNCE_MS = 15;

// ---------------------------------------------------------------------------
// MPU6050 (GY-521).
// ---------------------------------------------------------------------------

/** MPU6050 register addresses used by the driver. */
constexpr uint8_t MPU_REG_SMPLRT_DIV = 0x19;
constexpr uint8_t MPU_REG_CONFIG = 0x1A;
constexpr uint8_t MPU_REG_GYRO_CONFIG = 0x1B;
constexpr uint8_t MPU_REG_ACCEL_CONFIG = 0x1C;
constexpr uint8_t MPU_REG_BURST = 0x3B;
constexpr uint8_t MPU_REG_PWR_MGMT_1 = 0x6B;
constexpr uint8_t MPU_REG_WHO_AM_I = 0x75;

/** Required WHO_AM_I identity for this firmware. */
constexpr uint8_t MPU_WHO_AM_I_EXPECTED = 0x68;
/** PWR_MGMT_1 device reset, used during boot initialization only. */
constexpr uint8_t MPU_PWR_RESET = 0x80;
/** PWR_MGMT_1: wake from sleep, clock from the gyro X PLL. */
constexpr uint8_t MPU_PWR_WAKE_PLLCLOCK = 0x01;
/** CONFIG: DLPF ~94 Hz accelerometer / ~98 Hz gyro. */
constexpr uint8_t MPU_CONFIG_DLPF_94HZ = 0x02;
/** SMPLRT_DIV = 4 with DLPF enabled gives a 200 Hz sample rate (1 kHz / 5). */
constexpr uint8_t MPU_SMPLRT_DIV_200HZ = 4;
/** GYRO_CONFIG: ±500 deg/s full scale (AFS_SEL = 1). */
constexpr uint8_t MPU_GYRO_CONFIG_500DPS = 0x08;
/** ACCEL_CONFIG: ±4 g full scale (AFS_SEL = 1). */
constexpr uint8_t MPU_ACCEL_CONFIG_4G = 0x08;

/** Accelerometer sensitivity at ±4 g, in LSB per g. */
constexpr float MPU_ACCEL_LSB_PER_G = 8192.0f;
/** Gyroscope sensitivity at ±500 deg/s, in LSB per deg/s. */
constexpr float MPU_GYRO_LSB_PER_DPS = 65.5f;
/** Die-temperature slope, in LSB per degC. */
constexpr float MPU_TEMP_LSB_PER_C = 340.0f;
/** Die-temperature offset, in degC: tempC = raw / 340 + 36.53. */
constexpr float MPU_TEMP_OFFSET_C = 36.53f;

/** Measurement burst length (accel xyz, temp, gyro xyz), in bytes. */
constexpr uint8_t MPU_BURST_BYTES = 14;
/** Consecutive all-zero bursts that trigger a reconfiguration attempt. */
constexpr uint32_t MPU_ZERO_BURSTS_BEFORE_RECONFIG = 20;
/**
 * Boot-only settling delays around the MPU6050 software reset and wake.
 *
 * The MPU-6050 register map recommends waiting about 100 ms after asserting
 * PWR_MGMT_1.DEVICE_RESET before reconfiguring, because the reset restores
 * all internal registers and clears the oscillator/PLL state. The 100 ms wake
 * delay is a conservative settle for the gyro-X PLL after leaving sleep. Both
 * delays run only at boot (`configure(true)`), never in the loop or on
 * reconfiguration/retry paths.
 */
constexpr uint32_t MPU_BOOT_RESET_DELAY_MS = 100;
constexpr uint32_t MPU_BOOT_WAKE_DELAY_MS = 100;

// ---------------------------------------------------------------------------
// HMC5883L (GY-271).
// ---------------------------------------------------------------------------

/** HMC5883L register addresses. */
constexpr uint8_t HMC_REG_CONFIG_A = 0x00;
constexpr uint8_t HMC_REG_CONFIG_B = 0x01;
constexpr uint8_t HMC_REG_MODE = 0x02;
constexpr uint8_t HMC_REG_DATA_X_MSB = 0x03;
constexpr uint8_t HMC_REG_STATUS = 0x09;
constexpr uint8_t HMC_REG_ID_A = 0x0A;
constexpr uint8_t HMC_REG_ID_B = 0x0B;
constexpr uint8_t HMC_REG_ID_C = 0x0C;

/** Config A: 1 sample averaged, 75 Hz data output rate, normal measurement. */
constexpr uint8_t HMC_CONFIG_A_75HZ = 0x18;
/** Config B: gain 1, ±1.3 Ga range. */
constexpr uint8_t HMC_CONFIG_B_1_3GA = 0x20;
/** Mode: continuous measurement. */
constexpr uint8_t HMC_MODE_CONTINUOUS = 0x00;

/** Expected identification bytes at 0x0A..0x0C: 'H', '4', '3'. */
constexpr uint8_t HMC_ID_EXPECTED_A = 0x48;
constexpr uint8_t HMC_ID_EXPECTED_B = 0x34;
constexpr uint8_t HMC_ID_EXPECTED_C = 0x33;

/** Data burst length (X MSB/LSB, Z MSB/LSB, Y MSB/LSB), in bytes. */
constexpr uint8_t HMC_BURST_BYTES = 6;
/** Magnetometer sensitivity at gain 1 (±1.3 Ga), in LSB per gauss. */
constexpr float HMC_LSB_PER_GAUSS = 1090.0f;
/** Status register bit 0: a new measurement is ready. */
constexpr uint8_t HMC_STATUS_RDY = 0x01;

// ---------------------------------------------------------------------------
// VL53L1X (CJMCU-531, Pololu VL53L1X library 1.3.1).
// ---------------------------------------------------------------------------

/** Model identification bytes at 16-bit register index 0x010F: 0xEA, 0xCC. */
constexpr uint8_t TOF_MODEL_ID_MSB = 0xEA;
constexpr uint8_t TOF_MODEL_ID_LSB = 0xCC;
/** Measurement timing budget in microseconds (long mode, 50 ms). */
constexpr uint32_t TOF_BUDGET_US = 50000;
/** Inter-measurement period in milliseconds for continuous ranging. */
constexpr uint32_t TOF_PERIOD_MS = 50;
/** Library blocking timeout; the firmware polls dataReady() instead. */
constexpr uint16_t TOF_TIMEOUT_MS = 500;
/** Age without a fresh measurement that counts as stale while pressed. */
constexpr uint32_t TOF_STALE_MS = 600;
/** XSHUT hardware reset low time, in milliseconds. */
constexpr uint32_t TOF_XSHUT_LOW_MS = 10;
/** Settling time after XSHUT release before any I2C traffic (>= 100 ms). */
constexpr uint32_t TOF_XSHUT_SETTLE_MS = 100;

// ---------------------------------------------------------------------------
// Calibration.
// ---------------------------------------------------------------------------

/** Number of IMU bursts sampled by @CAL (2 s at 200 Hz nominal). */
constexpr uint32_t CAL_SAMPLES = 400;
/** Sampling period during @CAL, in milliseconds. */
constexpr uint32_t CAL_PERIOD_MS = 5;
/** Maximum peak-to-peak gyro spread accepted as still, in deg/s. */
constexpr float CAL_GYRO_MAX_SPREAD_DPS = 8.0f;
/** Maximum peak-to-peak accel spread accepted as flat and still, in g. */
constexpr float CAL_ACCEL_MAX_SPREAD_G = 0.35f;

// ---------------------------------------------------------------------------
// Storage and telemetry flags.
// ---------------------------------------------------------------------------

/** NVS namespace holding calibration and the boot counter. */
constexpr const char *NVS_NAMESPACE = "auris";

/** Bit 0: calibration loaded and valid (valid accel/gyro offsets). */
constexpr uint8_t FLAG_CALIBRATED = 0x01;
/** Bit 1: last IMU burst was valid and non-zero (sensor configured). */
constexpr uint8_t FLAG_IMU_OK = 0x02;
/** Bit 2: fresh ToF measurement in the current press window. */
constexpr uint8_t FLAG_TOF_OK = 0x04;
/** Bit 3: HMC5883L identity + configuration verified and last read valid. */
constexpr uint8_t FLAG_MAG_OK = 0x08;

// ---------------------------------------------------------------------------
// USB console and formatting buffers.
// ---------------------------------------------------------------------------

/** Line buffer for USB console commands, including the terminating NUL. */
constexpr size_t CONSOLE_LINE_MAX = 64;
/**
 * Maximum console bytes drained per loop pass. Any remaining input is handled
 * on subsequent passes so a continuous serial stream cannot starve the 5/10 ms
 * scheduler.
 */
constexpr size_t CONSOLE_DRAIN_MAX_BYTES = 64;
/** Fixed buffer for each `@STATUS` response line. */
constexpr size_t STATUS_LINE_MAX = 512;
/** Fixed buffer for each formatted `#` log line. */
constexpr size_t LOG_LINE_MAX = 384;

}  // namespace cfg
