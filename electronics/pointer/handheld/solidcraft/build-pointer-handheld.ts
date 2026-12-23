// Auris pointer handheld board - provisional 3D mockup from handheld-layout.json
// Run as a SolidCraft `run_script` program on an EMPTY design (file.new first; it adds bodies, it does not clear them).
// Mapping: SolidCraft X = layout x - 80, Y = 27.5 - layout y, Z up, board slab Z 0..1.6
// Front (KiCad F) = +Z side, back (KiCad B) = -Z side.
const OX = 80, OY = 27.5, T = 1.6;
let vol = 0;
// PCB mounting holes H1..H4 (M2.5 clearance, 2.8 mm NPTH), layout (x,y) -> SolidCraft (x-80, 27.5-y).
// Same centres the casing bosses/bolts use (electronics/pointer/handheld/solidcraft/build-pointer-casing.ts).
const H = [[-70, 17.5], [70, 17.5], [-70, -17.5], [77.2, -24.7]]; // layout (10,10) (150,10) (10,45) (157.2,52.2)

const boxS = (feature, body, X0, Y0, Z0, X1, Y1, Z1) => {
  solid.box({ length: X1 - X0, width: Y1 - Y0, height: Z1 - Z0, corner: [X0, Y0, Z0], operation: "new", body_name: body, name: feature });
  vol += (X1 - X0) * (Y1 - Y0) * (Z1 - Z0);
};
const boxL = (feature, body, x1, y1, x2, y2, Z0, Z1) =>
  boxS(feature, body, x1 - OX, OY - y2, Z0, x2 - OX, OY - y1, Z1);

// --- carrier board: 160 x 55 x 1.6 FR4, outline x 0..160, y 0..55 ---
solid.box({ length: 160, width: 55, height: T, corner: [-80, -27.5, 0], operation: "new", body_name: "PCB", name: "PCB_f" },
  { expect: { bodies: 1, volume_mm3: 160 * 55 * T } });
vol += 160 * 55 * T;

// --- PCB mounting holes: 4x 2.8 mm NPTH through the board (M2.5 clearance) ---
H.forEach(([x, y], i) => {
  solid.cylinder({ diameter: 2.8, height: T + 1.0, base: [x, y, -0.5], operation: "cut", targets: ["PCB"], name: `PCB_Hole_H${i + 1}` });
  vol -= Math.PI * 1.4 * 1.4 * T;
});

// --- front side (+Z), all from courtyard boxes in the layout JSON ---
// Placement reflects the user-adjusted handheld layout (SW1 left of U1, sensor cluster shifted left, ToF group at x=23).
boxL("U1_ESP32_f", "U1_ESP32", 103.725, 20.225, 156.275, 49.775, T, T + 10.1); // headers + DevKit PCB + WROOM can
boxS("U1_USB_f", "U1_USB", 76.275, -11.0, 8.9, 80.0, -4.0, 11.5);               // USB connector at +X edge
boxS("SW1_ButtonBase_f", "SW1_Button", -3.0, -13.5, T, 9.0, -1.5, 6.6);          // 12 mm tactile body, left of U1
solid.cylinder({ diameter: 6, height: 1.5, base: [3, -7.5, 6.6], operation: "new", body_name: "SW1_Cap", name: "SW1_Cap_f" });
vol += Math.PI * 9 * 1.5;
boxL("U2_IMU_f", "U2_IMU", 45.725, 25.225, 67.275, 41.775, T, T + 8.0);          // GY-521 MPU6050
boxL("U4_Mag_f", "U4_Mag", 45.725, 2.225, 67.275, 17.775, T, T + 8.0);           // GY-271 HMC5883L
boxL("C1_f", "C1", 46.535, 44.925, 51.185, 48.075, T, T + 4.0);                  // 100 nF disc
boxL("C2_f", "C2", 38.125, 36.425, 42.775, 39.575, T, T + 4.0);
boxL("C3_f", "C3", 50.345, 21.425, 54.995, 24.575, T, T + 4.0);
boxL("C4_f", "C4", 110.225, 3.225, 115.775, 8.775, T, T + 11.0);                 // 100 uF radial, top-right strip
boxL("R1_f", "R1", 110.925, 10.475, 120.695, 13.525, T, T + 2.5);                // DNP axial
boxL("R2_f", "R2", 110.925, 15.475, 120.695, 18.525, T, T + 2.5);                // DNP axial

// --- back side (-Z): ToF module in the blue zone, far left ---
boxL("U3_ToF_f", "U3_ToF", 12.725, 20.225, 33.275, 33.775, -8.0, 0);
solid.cylinder({ diameter: 5, height: 1.0, base: [-57, 0.5, -9.0], operation: "new", body_name: "U3_Aperture", name: "U3_Aperture_f" });
vol += Math.PI * 6.25 * 1.0;

// --- beam marker: from the back-side optical aperture, straight down -Z (away from the board) ---
const r0 = 1.0, half = 12.5 * Math.PI / 180, len = 30;
const r1 = r0 + len * Math.tan(half);
solid.cone({ base: [-57, 0.5, -9.0], axis: [0, 0, -1], radius: r0, top_radius: r1, height: len, operation: "new", body_name: "ToF_Beam", name: "ToF_Beam_f" });
vol += Math.PI * len / 3 * (r1 * r1 + r1 * r0 + r0 * r0);

expect({ bodies: 16, volume_mm3: vol, tol: 0.002 });

// --- appearances (cheap blockout colours) ---
const pbr = (m, r) => ({ metallic: m, roughness: r, dielectric_ior: 1.5 });
appearance.assign({ bodies: ["PCB"], color: "#1b4332", opacity: 1, pbr: pbr(0.0, 0.62) });
appearance.assign({ bodies: ["U1_ESP32", "U1_USB"], color: "#2f353d", opacity: 1, pbr: pbr(0.35, 0.45) });
appearance.assign({ bodies: ["U2_IMU", "U4_Mag", "U3_ToF"], color: "#3f4650", opacity: 1, pbr: pbr(0.25, 0.5) });
appearance.assign({ bodies: ["SW1_Button"], color: "#b91c1c", opacity: 1 });
appearance.assign({ bodies: ["SW1_Cap"], color: "#f59e0b", opacity: 1 });
appearance.assign({ bodies: ["C1", "C2", "C3", "C4", "R1", "R2"], color: "#8a7a5c", opacity: 1 });
appearance.assign({ bodies: ["U3_Aperture"], color: "#050505", opacity: 1 });
appearance.assign({ bodies: ["ToF_Beam"], color: "#f59e0b", opacity: 0.35 });

inspect.measure({}).total
