#include "packet.h"

#include "config.h"

#include <cstdio>

namespace {

/** Format a capture timestamp as an unsigned decimal or the `-1` sentinel. */
void formatTimestamp(char *buf, size_t bufSize, bool hasSample,
                     uint64_t timestampUs) {
  if (!hasSample) {
    std::snprintf(buf, bufSize, "-1");
    return;
  }
  std::snprintf(buf, bufSize, "%llu",
                static_cast<unsigned long long>(timestampUs));
}

}  // namespace

uint8_t telemetryFlags(bool imuOk, bool magOk, bool imuFresh, bool magFresh) {
  uint8_t flags = 0;
  if (imuOk) {
    flags |= cfg::FLAG_IMU_OK;
  }
  if (magOk) {
    flags |= cfg::FLAG_MAG_OK;
  }
  if (imuFresh) {
    flags |= cfg::FLAG_IMU_FRESH;
  }
  if (magFresh) {
    flags |= cfg::FLAG_MAG_FRESH;
  }
  return static_cast<uint8_t>(flags & 0x0Fu);
}

const char *telemetryHeader() {
  return "#H1,seq,t_us,ax_g,ay_g,az_g,gx_dps,gy_dps,gz_dps,temp_C,"
         "mx_g,my_g,mz_g,imu_t_us,mag_t_us,flags,reset";
}

int formatTelemetry(char *out, size_t outSize, const HeadpieceTelemetry &t) {
  if (out == nullptr || outSize == 0) {
    return -1;
  }

  char imuTimestamp[24];
  char magTimestamp[24];
  formatTimestamp(imuTimestamp, sizeof(imuTimestamp), t.hasImu, t.imuTUs);
  formatTimestamp(magTimestamp, sizeof(magTimestamp), t.hasMag, t.magTUs);

  const uint8_t flags = telemetryFlags(t.imuOk, t.magOk, t.imuFresh, t.magFresh);

  const int written = std::snprintf(
      out, outSize,
      "H1,%lu,%llu,%.4f,%.4f,%.4f,%.4f,%.4f,%.4f,%.2f,%.6f,%.6f,%.6f,%s,%s,%u,%u",
      static_cast<unsigned long>(t.seq),
      static_cast<unsigned long long>(t.tUs),
      static_cast<double>(t.axG), static_cast<double>(t.ayG),
      static_cast<double>(t.azG), static_cast<double>(t.gxDps),
      static_cast<double>(t.gyDps), static_cast<double>(t.gzDps),
      static_cast<double>(t.tempC), static_cast<double>(t.mxG),
      static_cast<double>(t.myG), static_cast<double>(t.mzG), imuTimestamp,
      magTimestamp, static_cast<unsigned int>(flags),
      static_cast<unsigned int>(t.resetReason));

  if (written < 0 || static_cast<size_t>(written) >= outSize) {
    return -1;
  }
  return written;
}
