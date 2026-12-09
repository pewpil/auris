/*
 * Auris — ESP-NOW bridge and head-IMU adapter (compute-unit side radio).
 *
 * THIS IS NOT THE POINTER. It is a spare ESP32 that sits on the compute unit and
 * does two jobs:
 *
 *   1. It receives the pointer's ESP-NOW packets and forwards each payload
 *      verbatim onto USB serial.
 *   2. It reads the head-mounted MPU6050 over I2C and emits one `H1` line per
 *      sample on the same serial stream.
 *
 * Why this exists
 * ---------------
 * The project's link between the pointer and the compute unit must involve only
 * those two devices. Wi-Fi UDP fails that: a broadcast reaches the compute unit
 * only by way of an access point, which is a third device, and the link stops
 * working entirely when the access point applies client isolation. ESP-NOW is a
 * direct peer-to-peer radio link with no access point, no router, no DHCP and no
 * IP addressing, so it satisfies the constraint with the hardware already on
 * hand. The Raspberry Pi's own radio cannot speak ESP-NOW, which is why this
 * board exists: it is the Pi's ESP-NOW interface.
 *
 * The head IMU is on this board rather than the Pi header because the bridge is
 * already part of the compute unit, its I2C pins are free, and it avoids
 * enabling the Pi's I2C bus and installing a second bus driver. The Pi keeps the
 * fusion, the mounting map and the calibration flags; this board only reads
 * registers and reports raw, bias-corrected samples.
 *
 *   pointer ESP32  --ESP-NOW-->  this board  --USB serial-->  Raspberry Pi
 *   head MPU6050   --I2C------->  this board
 *
 * Neither board joins a network. Both are put into station mode with no SSID
 * configured, purely because ESP-NOW requires the Wi-Fi driver to be started, and
 * both are pinned to the same channel because a peer-to-peer link has no access
 * point to impose one.
 *
 * Inputs:  ESP-NOW packets on ESPNOW_CHANNEL from the pointer's MAC, and an
 *          MPU6050 at 0x68 on SDA=21, SCL=22.
 * Outputs: each received payload, verbatim, on USB serial at 460800 baud,
 *          followed by CRLF; one `H1` head sample at 100 Hz; plus a periodic
 *          status line and a boot banner.
 *
 * Build:   arduino-cli compile --profile espnow-bridge
 * Flash:   arduino-cli upload  --profile espnow-bridge --port /dev/ttyUSB0
 *
 * Note: this board must never be confused with the pointer. Both are
 * ESP32-D0WD-V3 units; the MAC printed at boot is the only reliable identity.
 */

#include <Arduino.h>
#include <WiFi.h>
#include <esp_mac.h>
#include <esp_now.h>
#include <esp_random.h>
#include <esp_wifi.h>
#include <freertos/FreeRTOS.h>
#include <freertos/queue.h>

#include <cstring>

#include "head_imu.h"

/** ESP-NOW channel shared with the pointer. Both ends must agree; there is no AP
 *  to dictate a channel, and a mismatch silently receives nothing. */
static constexpr uint8_t ESPNOW_CHANNEL = 1;

/** USB serial baud rate. Must match Serial.begin and the reader's --baud.
 *
 * 460800 is required, not optional: the pointer's P1 row is about 132 bytes at
 * 100 Hz, and the head's H1 row adds roughly 80 bytes at the same rate. At
 * 115200 the P1 stream alone is already oversubscribed; at 460800 both fit with
 * room to spare.
 */
static constexpr uint32_t SERIAL_BAUD = 460800;

/** Interval between status lines, in milliseconds. */
static constexpr uint32_t STATUS_PERIOD_MS = 5000;

/** Head sample period, microseconds (100 Hz). */
static constexpr uint32_t HEAD_PERIOD_US = 10000;

/** Largest payload the ESP-NOW link can carry. */
static constexpr size_t PAYLOAD_MAX = 250;

/** Queue depth for received pointer payloads, in packets. */
static constexpr UBaseType_t PAYLOAD_QUEUE_DEPTH = 8;

/** Head IMU wiring on the 38-pin NodeMCU-32S. */
static constexpr uint8_t HEAD_PIN_SDA = 21;
static constexpr uint8_t HEAD_PIN_SCL = 22;
static constexpr uint8_t HEAD_ADDRESS = 0x68;

/** Calibration window at 100 Hz: 200 samples over 2 s. */
static constexpr uint16_t HEAD_CAL_SAMPLES = 200;
static constexpr uint16_t HEAD_CAL_PERIOD_MS = 10;
static constexpr uint8_t HEAD_CAL_ATTEMPTS = 3;

/** Zero bursts before the part is reconfigured, and the minimum gap between
 *  reconfigurations. The MPU6050 can reset into sleep; an all-zero burst is the
 *  signature, and rewriting the configuration is the recovery. */
static constexpr uint32_t HEAD_ZERO_BURSTS_BEFORE_RECONFIG = 20;
static constexpr uint32_t HEAD_RECONFIG_INTERVAL_MS = 1000;

/** One received ESP-NOW payload waiting to be written to USB. */
struct Payload {
  uint16_t length;
  uint8_t data[PAYLOAD_MAX];
};

/** Head IMU driver instance. */
static HeadImu g_head;
/** Whether the head IMU answered and configured. */
static bool g_headOk = false;
/** Offsets measured at boot; subtracted from every H1 sample. */
static HeadCalibration g_headCal;
/** Head sample sequence, incremented only when an H1 line is emitted. */
static uint32_t g_headSeq = 0;
/** Boot identity, so the compute unit can reset its filter on a bridge restart. */
static uint32_t g_bootId = 1;
/** Last head sample time in microseconds. */
static uint32_t g_lastHeadUs = 0;
/** Failed head reads since boot. */
static uint32_t g_headErrors = 0;
/** Consecutive all-zero head bursts; reset by a good sample. */
static uint32_t g_headZeroBursts = 0;
/** Configuration rewrites after zero bursts since boot. */
static uint32_t g_headReconfigs = 0;
/** Last reconfiguration time, milliseconds. */
static uint32_t g_lastHeadReconfigMs = 0;

/** Queue of received pointer payloads, drained by the serial writer. */
static QueueHandle_t g_payloadQueue = nullptr;
/** Payloads queued since boot. */
static volatile uint32_t g_packets = 0;
/** Payloads that arrived but were empty or oversized. */
static volatile uint32_t g_rejected = 0;
/** Payloads dropped because the queue was full. */
static volatile uint32_t g_dropped = 0;
/** RSSI of the most recent packet, dBm. */
static volatile int g_lastRssi = 0;
/** MAC of the most recent sender. */
static uint8_t g_lastSender[6] = {0, 0, 0, 0, 0, 0};

static uint32_t g_lastStatusMs = 0;

/**
 * Format a MAC address as colon-separated hex.
 *
 * @param mac Six-byte MAC to format.
 * @param[out] out Buffer receiving a NUL-terminated 17-character string; must be
 *     at least 18 bytes.
 */
static void formatMac(const uint8_t *mac, char *out) {
  snprintf(out, 18, "%02X:%02X:%02X:%02X:%02X:%02X",
           mac[0], mac[1], mac[2], mac[3], mac[4], mac[5]);
}

/**
 * Queue one received ESP-NOW packet for the serial writer.
 *
 * Nothing is written to `Serial` here. The radio callback and the head service
 * both produce lines, and writing from two contexts would let one line's bytes
 * interleave with the other's. The callback only copies the payload; `loop()`
 * owns every serial write.
 *
 * @param info  Reception metadata, including the sender and RSSI.
 * @param data  Payload bytes.
 * @param len   Payload length in bytes.
 */
static void onEspNowReceive(const esp_now_recv_info_t *info,
                            const uint8_t *data, int len) {
  if (data == nullptr || len <= 0 || static_cast<size_t>(len) > PAYLOAD_MAX) {
    ++g_rejected;
    return;
  }

  if (info != nullptr) {
    g_lastRssi = info->rx_ctrl != nullptr ? info->rx_ctrl->rssi : 0;
    if (info->src_addr != nullptr) {
      memcpy(g_lastSender, info->src_addr, 6);
    }
  }

  if (g_payloadQueue == nullptr) {
    ++g_dropped;
    return;
  }

  Payload payload{};
  payload.length = static_cast<uint16_t>(len);
  memcpy(payload.data, data, static_cast<size_t>(len));
  if (xQueueSend(g_payloadQueue, &payload, 0) != pdTRUE) {
    ++g_dropped;
    return;
  }
  ++g_packets;
}

/**
 * Write every queued pointer payload to USB, one line each.
 *
 * Called only from `loop()`, which is what keeps a pointer row and a head row
 * from interleaving on the wire.
 */
static void servicePayloads() {
  Payload payload{};
  while (g_payloadQueue != nullptr &&
         xQueueReceive(g_payloadQueue, &payload, 0) == pdTRUE) {
    Serial.write(payload.data, payload.length);
    Serial.print("\r\n");
  }
}

/**
 * Read the head IMU and emit one H1 line.
 *
 * `H1,seq,t_us,boot,ax_g,ay_g,az_g,gx_dps,gy_dps,gz_dps,temp_C,flags`. The
 * values are in the sensor's own axes and bias-corrected; the compute unit
 * applies its mounting map and fuses them. flags bit 0 means the still
 * calibration was valid, bit 1 means this sample is fresh.
 */
static void serviceHead() {
  if (!g_headOk) {
    return;
  }
  const uint32_t nowUs = micros();
  if (nowUs - g_lastHeadUs < HEAD_PERIOD_US) {
    return;
  }
  g_lastHeadUs = nowUs;

  HeadReading reading;
  if (!g_head.read(reading)) {
    ++g_headErrors;
    return;
  }
  if (reading.allZero()) {
    ++g_headZeroBursts;
    ++g_headErrors;
    if (g_headZeroBursts >= HEAD_ZERO_BURSTS_BEFORE_RECONFIG &&
        millis() - g_lastHeadReconfigMs >= HEAD_RECONFIG_INTERVAL_MS) {
      g_lastHeadReconfigMs = millis();
      g_headZeroBursts = 0;
      ++g_headReconfigs;
      if (g_head.configure()) {
        Serial.println("# head reconfigured after zero bursts");
      } else {
        Serial.println("# head reconfigure failed");
      }
    }
    return;
  }
  g_headZeroBursts = 0;

  reading.axG -= g_headCal.axG;
  reading.ayG -= g_headCal.ayG;
  reading.azG -= g_headCal.azG;
  reading.gxDps -= g_headCal.gxDps;
  reading.gyDps -= g_headCal.gyDps;
  reading.gzDps -= g_headCal.gzDps;

  const uint8_t flags =
      static_cast<uint8_t>((g_headCal.valid ? 0x01 : 0x00) | 0x02);
  ++g_headSeq;
  Serial.printf(
      "H1,%lu,%lu,%lu,%.2f,%.2f,%.2f,%.1f,%.1f,%.1f,%.2f,0x%02X\r\n",
      static_cast<unsigned long>(g_headSeq),
      static_cast<unsigned long>(nowUs),
      static_cast<unsigned long>(g_bootId),
      reading.axG, reading.ayG, reading.azG,
      reading.gxDps, reading.gyDps, reading.gzDps,
      reading.tempC, flags);
}

/**
 * Print a periodic status line so a late-attaching reader can tell a silent link
 * from a connected-but-idle one.
 *
 * The line deliberately starts with '#' so it is obviously not a data row; the
 * compute unit's readers skip or report it.
 */
static void printStatus() {
  char mac[18];
  formatMac(g_lastSender, mac);
  Serial.printf(
      "# espnow packets=%lu rejected=%lu dropped=%lu rssi=%d last=%s\r\n",
      static_cast<unsigned long>(g_packets),
      static_cast<unsigned long>(g_rejected),
      static_cast<unsigned long>(g_dropped),
      g_lastRssi, mac);
  Serial.printf("# head ok=%d seq=%lu errors=%lu zero=%lu reconfig=%lu "
                "cal=%d gyro_spread=%.2f accel_spread=%.2f\r\n",
                g_headOk ? 1 : 0,
                static_cast<unsigned long>(g_headSeq),
                static_cast<unsigned long>(g_headErrors),
                static_cast<unsigned long>(g_headZeroBursts),
                static_cast<unsigned long>(g_headReconfigs),
                g_headCal.valid ? 1 : 0,
                g_headCal.gyroSpreadDps, g_headCal.accelSpreadG);
}

/**
 * Scan one candidate I2C pin pair and return the MPU6050 address found.
 *
 * Prints every address that ACKs, so a device at an unexpected address is
 * visible rather than silently ignored. A pair with no device prints `none`
 * when `announce_none` is set, which keeps the boot log honest about what was
 * tried.
 *
 * @param sda GPIO used for SDA.
 * @param scl GPIO used for SCL.
 * @param announce_none Print a `none` line when nothing answers.
 * @return 0x68 or 0x69 when an MPU6050-compatible address answered, else 0.
 */
static uint8_t scanPair(uint8_t sda, uint8_t scl, bool announce_none) {
  Wire.end();
  Wire.begin(sda, scl);
  Wire.setClock(400000);

  uint8_t wanted = 0;
  bool any = false;
  for (uint8_t address = 1; address < 127; ++address) {
    Wire.beginTransmission(address);
    if (Wire.endTransmission() == 0) {
      Serial.printf("# head scan SDA=%u SCL=%u: 0x%02X\r\n", sda, scl, address);
      any = true;
      if (wanted == 0 && (address == 0x68 || address == 0x69)) {
        wanted = address;
      }
    }
  }
  if (!any && announce_none) {
    Serial.printf("# head scan SDA=%u SCL=%u: none\r\n", sda, scl);
  }
  return wanted;
}

/**
 * Bring up the head IMU and measure its still offsets.
 *
 * Runs before ESP-NOW starts, so the two-second (or longer, on a retry)
 * calibration window does not fill the payload queue with pointer rows that
 * cannot be drained yet. A missing or unsteady sensor is reported and the bridge
 * continues to relay the pointer.
 *
 * The default pair is SDA=21/SCL=22. `AD0` floating moves the part to 0x69, so
 * both addresses are tried. If nothing answers, the free-pin pairs a miswire is
 * most likely to land on are scanned and the first that reports an MPU6050 is
 * used, which turns a silent wiring mistake into a working link and a named
 * boot line.
 */
static void bringUpHead() {
  bool found = g_head.begin(HEAD_PIN_SDA, HEAD_PIN_SCL, HEAD_ADDRESS);
  if (!found) {
    found = g_head.begin(HEAD_PIN_SDA, HEAD_PIN_SCL, HEAD_ADDRESS + 1);
    if (found) {
      Serial.println("# head found at 0x69 (AD0 floating); ground AD0 for 0x68");
    }
  }

  if (!found) {
    scanPair(HEAD_PIN_SDA, HEAD_PIN_SCL, true);
    const uint8_t candidates[][2] = {
        {22, 23}, {18, 19}, {19, 23}, {25, 26},
        {26, 27}, {32, 33}, {16, 17}, {4, 16},
    };
    for (const auto &pair : candidates) {
      const uint8_t address = scanPair(pair[0], pair[1], true);
      if (address == 0) {
        continue;
      }
      if (g_head.begin(pair[0], pair[1], address)) {
        found = true;
        Serial.printf("# head using SDA=%u SCL=%u addr=0x%02X\r\n",
                      pair[0], pair[1], address);
        break;
      }
    }
  }

  if (!found) {
    Serial.println("# head absent: no MPU6050 on the default pair or any scanned "
                   "pair; relaying pointer only");
    g_headOk = false;
    return;
  }

  bool configured = false;
  for (uint8_t attempt = 0; attempt < 3 && !configured; ++attempt) {
    configured = g_head.configure();
    if (!configured) {
      delay(200);
    }
  }
  if (!configured) {
    Serial.printf("# head present (WHO_AM_I=0x%02X) but configuration failed "
                  "after 3 attempts; relaying pointer only\n",
                  g_head.whoAmI());
    g_headOk = false;
    return;
  }

  for (uint8_t attempt = 0; attempt < HEAD_CAL_ATTEMPTS; ++attempt) {
    if (!g_head.calibrate(g_headCal, HEAD_CAL_SAMPLES, HEAD_CAL_PERIOD_MS)) {
      continue;
    }
    Serial.printf(
        "# head cal attempt=%u valid=%d clk=0x%02X who=0x%02X "
        "ax=%.3f ay=%.3f az=%.3f gx=%.2f gy=%.2f gz=%.2f "
        "gyro_spread=%.2f accel_spread=%.2f\r\n",
        static_cast<unsigned>(attempt + 1), g_headCal.valid ? 1 : 0,
        g_head.clockSource(), g_head.whoAmI(),
        g_headCal.axG, g_headCal.ayG, g_headCal.azG,
        g_headCal.gxDps, g_headCal.gyDps, g_headCal.gzDps,
        g_headCal.gyroSpreadDps, g_headCal.accelSpreadG);
    if (g_headCal.valid) {
      g_headOk = true;
      return;
    }
    Serial.println("# head cal was unsteady; hold still and retrying");
  }

  // The sensor works but the window moved. Keep the last offsets and report the
  // calibration as invalid in every H1 flags byte; the compute unit can decide.
  g_headOk = true;
  Serial.println("# head cal invalid after retries; using the last offsets");
}

/**
 * Start the head IMU, ESP-NOW and the serial relay.
 *
 * Station mode is required for ESP-NOW even when no access point is used; leaving
 * the SSID unset is what prevents the board from associating with anything.
 */
void setup() {
  Serial.begin(SERIAL_BAUD);
  // Payloads are written from the loop, but a 200-byte row plus an H1 row can
  // still queue up behind a slow USB host. A 2 kB TX buffer absorbs that.
  Serial.setTxBufferSize(2048);
  delay(200);

  uint8_t selfMac[6];
  // Read the factory MAC straight from eFuse. Asking the Wi-Fi driver before it
  // has been initialised returns an unset value, which prints a plausible but
  // wrong address - precisely the mistake this banner exists to prevent, since
  // the MAC is the only thing distinguishing this board from the pointer.
  esp_read_mac(selfMac, ESP_MAC_WIFI_STA);
  char self[18];
  formatMac(selfMac, self);

  Serial.println();
  Serial.println("Auris - ESP-NOW bridge + head IMU (compute-unit side, NOT the pointer)");
  Serial.printf("# mac=%s channel=%u baud=%lu\r\n", self,
                static_cast<unsigned>(ESPNOW_CHANNEL),
                static_cast<unsigned long>(SERIAL_BAUD));

  g_bootId = esp_random();
  if (g_bootId == 0) {
    g_bootId = 1;
  }

  bringUpHead();

  WiFi.mode(WIFI_STA);
  // No SSID is configured and none is set below: the board must not associate.
  WiFi.disconnect();

  if (esp_wifi_set_channel(ESPNOW_CHANNEL, WIFI_SECOND_CHAN_NONE) != ESP_OK) {
    Serial.println("# ERROR: could not set the ESP-NOW channel");
  }

  g_payloadQueue = xQueueCreate(PAYLOAD_QUEUE_DEPTH, sizeof(Payload));
  if (g_payloadQueue == nullptr) {
    Serial.println("# ERROR: could not create the payload queue - halting");
    while (true) {
      delay(1000);
    }
  }

  if (esp_now_init() != ESP_OK) {
    Serial.println("# ERROR: esp_now_init failed - halting");
    while (true) {
      delay(1000);
    }
  }

  esp_now_register_recv_cb(onEspNowReceive);

  Serial.printf("# ready: relaying ESP-NOW and H1 head samples at %lu baud\r\n",
                static_cast<unsigned long>(SERIAL_BAUD));
  Serial.println("# no Wi-Fi network is joined; this link has no access point");
  g_lastHeadUs = micros();
  g_lastStatusMs = millis();
}

/**
 * Drain the payload queue, service the head IMU, and emit the status line.
 *
 * Every serial write happens here, in one context, so a pointer row and a head
 * row cannot interleave. The ESP-NOW receive callback only queues.
 */
void loop() {
  servicePayloads();
  serviceHead();

  const uint32_t now = millis();
  if (now - g_lastStatusMs >= STATUS_PERIOD_MS) {
    g_lastStatusMs = now;
    printStatus();
  }
  delay(1);
}
