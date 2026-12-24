#pragma once

#include <cstddef>
#include <cstdint>

/**
 * Compile-time configuration for the Auris headpiece sensor-node firmware.
 *
 * All values are build constants: pins, bus speed, addresses, sample periods,
 * register settings, full-scale gains, recovery thresholds, freshness limits,
 * and the serial protocol limits. No calibration, fusion, storage, or radio
 * settings live here; those are deliberately outside the headpiece firmware.
 */
namespace cfg {

// ---------------------------------------------------------------------------
// Board and buses.
//
// 30-pin ESP32 DevKit V1 (same board as the pointer). Silkscreen is the pin
// authority:
//   right row top->bottom: GPIO23, GPIO22(SCL), TX0, RX0, GPIO21(SDA), GPIO19,
//                          GPIO18, GPIO5, GPIO17, GPIO16, GPIO4, GPIO2, GPIO15,
//                          GND, 3V3
//   left row  top->bottom: EN, GPIO36, GPIO39, GPIO34, GPIO35, GPIO32, GPIO33,
//                          GPIO25, GPIO26, GPIO27, GPIO14, GPIO12, GPIO13, GND, VIN
//
// The USB connector is wired to the onboard USB-to-UART bridge (UART0),
// serial-only, with no native USB data path.
// ---------------------------------------------------------------------------

/** I2C SDA: right-row silkscreen SDA = GPIO21, shared by MPU6050 and HMC5883L. */
constexpr uint8_t PIN_I2C_SDA = 21;
/** I2C SCL: right-row silkscreen SCL = GPIO22, shared by MPU6050 and HMC5883L. */
constexpr uint8_t PIN_I2C_SCL = 22;
/** I2C bus clock in Hz. Both modules are powered from the board's 3V3 rail. */
constexpr uint32_t I2C_CLOCK_HZ = 400000;

/** USB-UART bridge baud rate: 460800 8N1. */
constexpr uint32_t SERIAL_BAUD = 460800;

/** MPU6050 (GY-521) I2C address with AD0 tied to ground. */
constexpr uint8_t ADDR_MPU6050 = 0x68;
/** HMC5883L (GY-271) I2C address. */
constexpr uint8_t ADDR_HMC5883L = 0x1E;
/** QMC5883L clone address; probed only to log a hint, never read as HMC5883L. */
constexpr uint8_t ADDR_QMC5883L = 0x0D;

// ---------------------------------------------------------------------------
// Timing.
// ---------------------------------------------------------------------------

/** Sensor sampling grid: 200 Hz (IMU burst and magnetometer poll). */
constexpr uint32_t IMU_PERIOD_US = 5000;
/** Telemetry emission grid: 100 Hz, phase-coherent with two IMU ticks. */
constexpr uint32_t TELEMETRY_PERIOD_US = 10000;
/** Repeat the commented column header every 5 s. */
constexpr uint32_t HEADER_PERIOD_MS = 5000;
/** Minimum spacing between bring-up/recovery attempts for a missing sensor. */
constexpr uint32_t SENSOR_RETRY_INTERVAL_MS = 1000;
/** Sample age at or below which the IMU is flagged fresh. */
constexpr uint32_t IMU_FRESH_MAX_AGE_US = 20000;
/** Sample age at or below which the magnetometer is flagged fresh. */
constexpr uint32_t MAG_FRESH_MAX_AGE_US = 100000;

// ---------------------------------------------------------------------------
// MPU6050 (GY-521, same part as the pointer).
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
/** PWR_MGMT_1 device reset, used during boot only. */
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
/** Boot-only settling delays around the MPU6050 software reset and wake. */
constexpr uint32_t MPU_BOOT_RESET_DELAY_MS = 10;
constexpr uint32_t MPU_BOOT_WAKE_DELAY_MS = 10;

// ---------------------------------------------------------------------------
// HMC5883L (GY-271, same part as the pointer).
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
// Telemetry flags (H1 field 15, 0..255; bits 4..7 reserved and always 0).
// ---------------------------------------------------------------------------

/** WHO_AM_I == 0x68, configuration verified, last burst valid and non-zero. */
constexpr uint8_t FLAG_IMU_OK = 0x01;
/** HMC5883L identity 'H43' verified and last read valid. */
constexpr uint8_t FLAG_MAG_OK = 0x02;
/** IMU sample age <= 20 ms. */
constexpr uint8_t FLAG_IMU_FRESH = 0x04;
/** Magnetometer sample age <= 100 ms. */
constexpr uint8_t FLAG_MAG_FRESH = 0x08;

// ---------------------------------------------------------------------------
// USB console and formatting buffers.
// ---------------------------------------------------------------------------

/** Line buffer for USB console commands, including the terminating NUL. */
constexpr size_t CONSOLE_LINE_MAX = 64;
/** Fixed buffer for the `@STATUS` response line. */
constexpr size_t STATUS_LINE_MAX = 768;

}  // namespace cfg
