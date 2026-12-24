#include "packet.h"

#include "config.h"

#include <cstdio>

uint8_t pointerFlags(bool calibrated, bool imuOk, bool tofOk, bool magOk) {
  uint8_t flags = 0;
  if (calibrated) {
    flags |= cfg::FLAG_CALIBRATED;
  }
  if (imuOk) {
    flags |= cfg::FLAG_IMU_OK;
  }
  if (tofOk) {
    flags |= cfg::FLAG_TOF_OK;
  }
  if (magOk) {
    flags |= cfg::FLAG_MAG_OK;
  }
  return static_cast<uint8_t>(flags & 0x0Fu);
}

const char *packetHeader() {
  return "#P1,seq,t_us,boot,btn,qw,qx,qy,qz,roll_deg,pitch_deg,yaw_deg,"
         "gx_dps,gy_dps,gz_dps,ax_g,ay_g,az_g,temp_C,mx_g,my_g,mz_g,"
         "range_mm,range_status,range_age_ms,flags,reset";
}

int formatPointerPacket(char *out, size_t outSize, const PointerPacket &p) {
  if (out == nullptr || outSize == 0) {
    return -1;
  }

  const int written = std::snprintf(
      out, outSize,
      "P1,%lu,%llu,%lu,%u,%.4f,%.4f,%.4f,%.4f,%.2f,%.2f,%.2f,%.2f,%.2f,"
      "%.2f,%.2f,%.2f,%.2f,%.2f,%.6f,%.6f,%.6f,%ld,%u,%ld,0x%02X,%u",
      static_cast<unsigned long>(p.seq),
      static_cast<unsigned long long>(p.tUs),
      static_cast<unsigned long>(p.bootId),
      static_cast<unsigned>(p.button),
      static_cast<double>(p.q.w), static_cast<double>(p.q.x),
      static_cast<double>(p.q.y), static_cast<double>(p.q.z),
      static_cast<double>(p.euler.roll), static_cast<double>(p.euler.pitch),
      static_cast<double>(p.euler.yaw),
      static_cast<double>(p.gyroDps.x), static_cast<double>(p.gyroDps.y),
      static_cast<double>(p.gyroDps.z),
      static_cast<double>(p.accelG.x), static_cast<double>(p.accelG.y),
      static_cast<double>(p.accelG.z), static_cast<double>(p.tempC),
      static_cast<double>(p.mxG), static_cast<double>(p.myG),
      static_cast<double>(p.mzG),
      static_cast<long>(p.rangeMm),
      static_cast<unsigned>(p.rangeStatus),
      static_cast<long>(p.rangeAgeMs),
      static_cast<unsigned>(p.flags & 0x0Fu),
      static_cast<unsigned>(p.resetReason));

  if (written < 0 || static_cast<size_t>(written) >= outSize) {
    return -1;
  }
  return written;
}
