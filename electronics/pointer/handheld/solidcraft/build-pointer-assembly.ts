// Auris pointer combined assembly - provisional SolidCraft model:
// 16 handheld board bodies (build-pointer-handheld.ts) + 11 casing bodies (build-pointer-casing.ts)
// in identical SolidCraft coordinates (X = layout x - 80, Y = 27.5 - layout y, Z up).
// Run as a SolidCraft `run_script` program on an EMPTY design (file.new first; it adds bodies, it does not clear them).
// The board and casing bodies are separate, named bodies (not merged); the saved default is the closed assembly.
// Hide or move Case_Front / Case_Back in SolidCraft to see the handheld inside; the ToF beam exits the Ø5 back-shell hole.
const OX = 80, OY = 27.5, T = 1.6;
const PCB_TOP = T;
// PCB/casing mounting holes H1..H4 (M2.5 clearance, Ø2.8 NPTH), layout (x,y) -> SolidCraft (x-80, 27.5-y).
const H = [[-70, 17.5], [70, 17.5], [-70, -17.5], [77.2, -24.7]]; // layout (10,10) (150,10) (10,45) (157.2,52.2)
let vol = 0; // handheld analytic volume

// ==================== HANDHELD BOARD (from build-pointer-handheld.ts) ====================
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
  solid.cylinder({ diameter: 2.8, height: T + 1.0, base: [x, y, -0.5], operation: "cut", targets: ["PCB"], name: "PCB_Hole_H" + (i + 1) });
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

// ==================== CASING (from build-pointer-casing.ts) ====================
const SPLIT = 0.8;
const OUT_X = 83, OUT_Y = 30.5;        // outer half extents -> 166 x 61
const IN_X = 81, IN_Y = 28.5;          // inner cavity half extents -> 1.0 mm board-edge clearance
const FRONT_TOP = 15.6, FRONT_IN = 13.6; // front outer top / inner top (2.0 mm top wall)
const BACK_BOT = -12.0, BACK_IN = -10.0; // back outer bottom / inner back face (2.0 mm back wall)
const BOSS_D = 4.4, SCREW_D = 2.8;
const HEX_AF = 4.0, HEAD_H = 1.6, NUT_H = 2.0, SHANK_D = 2.5, NUT_BORE = 2.6;
const SHANK_BOT = -12.0, SHANK_TOP = 17.6; // 29.6 mm under the head: an M2.5 x 30 bolt protrudes 0.4 mm
const hexArea = Math.sqrt(3) / 2 * HEX_AF * HEX_AF; // regular hexagon from across-flats

// --- Case_Front: tray over the front (+Z) side, open at the split ---
solid.box({ length: 2*OUT_X, width: 2*OUT_Y, height: FRONT_TOP-SPLIT, corner: [-OUT_X,-OUT_Y,SPLIT], operation: "new", body_name: "Case_Front", name: "Case_Front_outer" });
solid.box({ length: 2*IN_X, width: 2*IN_Y, height: FRONT_IN-0.2, corner: [-IN_X,-IN_Y,0.2], operation: "cut", targets: ["Case_Front"], name: "Case_Front_cavity" });
H.forEach(([x, y], i) => {
  solid.cylinder({ diameter: BOSS_D, height: FRONT_IN-PCB_TOP, base: [x, y, PCB_TOP], operation: "join", targets: ["Case_Front"], name: "Case_Front_boss_H" + (i+1) });
});
H.forEach(([x, y], i) => {
  solid.cylinder({ diameter: SCREW_D, height: FRONT_TOP-PCB_TOP+0.4, base: [x, y, PCB_TOP-0.2], operation: "cut", targets: ["Case_Front"], name: "Case_Front_bolt_hole_H" + (i+1) });
});
// USB opening through the +X side wall (USB block Y -11..-4, Z 8.9..11.5; 0.5 mm clearance all round)
solid.box({ length: 3.0, width: 8.0, height: 3.6, corner: [IN_X-0.5, -11.5, 8.4], operation: "cut", targets: ["Case_Front"], name: "Case_Front_usb_opening" });
// SW1 thumb access in the top wall (7 mm hole for the 5.5 mm plunger)
solid.cylinder({ diameter: 7.0, height: 2.8, base: [3, -7.5, FRONT_IN-0.4], operation: "cut", targets: ["Case_Front"], name: "Case_Front_button_hole" });

// --- Case_Back: tray over the back (-Z) side, open at the split ---
solid.box({ length: 2*OUT_X, width: 2*OUT_Y, height: SPLIT-BACK_BOT, corner: [-OUT_X,-OUT_Y,BACK_BOT], operation: "new", body_name: "Case_Back", name: "Case_Back_outer" });
solid.box({ length: 2*IN_X, width: 2*IN_Y, height: 1.2-BACK_IN, corner: [-IN_X,-IN_Y,BACK_IN], operation: "cut", targets: ["Case_Back"], name: "Case_Back_cavity" });
H.forEach(([x, y], i) => {
  solid.cylinder({ diameter: BOSS_D, height: -BACK_IN, base: [x, y, BACK_IN], operation: "join", targets: ["Case_Back"], name: "Case_Back_boss_H" + (i+1) });
});
H.forEach(([x, y], i) => {
  solid.cylinder({ diameter: SCREW_D, height: 12.4, base: [x, y, BACK_BOT-0.2], operation: "cut", targets: ["Case_Back"], name: "Case_Back_bolt_hole_H" + (i+1) });
});
// ToF beam exit: 5 mm through the back wall on the U3 optical axis (-57, 0.5), Z -12..-10
solid.cylinder({ diameter: 5.0, height: 3.0, base: [-57, 0.5, BACK_BOT-0.5], operation: "cut", targets: ["Case_Back"], name: "Case_Back_tof_hole" });

// --- Case_Button: thumb plunger through the 7 mm top hole onto the SW1 cap (cap top Z = 8.1); top Z = 17.6 is 2.0 mm proud of the front face and level with the nut tops ---
solid.cylinder({ diameter: 5.5, height: 17.6-8.1, base: [3, -7.5, 8.1], operation: "new", body_name: "Case_Button", name: "Case_Button_plunger" });

// --- 4x M2.5 hex bolts (hex head + shank) and hex nuts ---
H.forEach(([x, y], i) => {
  const n = i + 1;
  sketch.create({ plane: "XY", offset: -13.6, name: "BoltHeadSk_H" + n });
  sketch.polygon.circumscribed({ center: [x, y], sides: 6, diameter: HEX_AF });
  sketch.finish({});
  solid.extrude({ distance: HEAD_H, operation: "new", body_name: "Bolt_H" + n, name: "BoltHead_H" + n });
  solid.cylinder({ diameter: SHANK_D, height: SHANK_TOP-SHANK_BOT, base: [x, y, SHANK_BOT], operation: "join", targets: ["Bolt_H" + n], name: "BoltShank_H" + n });
  sketch.create({ plane: "XY", offset: FRONT_TOP, name: "NutSk_H" + n });
  sketch.polygon.circumscribed({ center: [x, y], sides: 6, diameter: HEX_AF });
  sketch.finish({});
  solid.extrude({ distance: NUT_H, operation: "new", body_name: "Nut_H" + n, name: "NutHex_H" + n });
  solid.cylinder({ diameter: NUT_BORE, height: NUT_H, base: [x, y, FRONT_TOP], operation: "cut", targets: ["Nut_H" + n], name: "NutBore_H" + n });
});

// --- analytic volume check (cutters that overshoot into air remove nothing extra) ---
const front = 2*OUT_X*2*OUT_Y*(FRONT_TOP-SPLIT) - 2*IN_X*2*IN_Y*(FRONT_IN-SPLIT)
  + 4*Math.PI*Math.pow(BOSS_D/2,2)*(FRONT_IN-PCB_TOP) - 4*Math.PI*Math.pow(SCREW_D/2,2)*(FRONT_TOP-PCB_TOP)
  - 8*3.6*2 - Math.PI*Math.pow(3.5,2)*2;
const back = 2*OUT_X*2*OUT_Y*(SPLIT-BACK_BOT) - 2*IN_X*2*IN_Y*(SPLIT-BACK_IN)
  + 4*Math.PI*Math.pow(BOSS_D/2,2)*(-BACK_IN) - 4*Math.PI*Math.pow(SCREW_D/2,2)*(-BACK_BOT)
  - Math.PI*Math.pow(2.5,2)*2;
const button = Math.PI*Math.pow(5.5/2,2)*(17.6-8.1);
const bolt = hexArea*HEAD_H + Math.PI*Math.pow(SHANK_D/2,2)*(SHANK_TOP-SHANK_BOT);
const nut = hexArea*NUT_H - Math.PI*Math.pow(NUT_BORE/2,2)*NUT_H;
const casingVol = front + back + button + 4*bolt + 4*nut;
const beamHalf = 12.5*Math.PI/180;
const beamAtWallIn = 1.0 + 1.0*Math.tan(beamHalf);
const beamAtWallOut = 1.0 + 3.0*Math.tan(beamHalf);
console.log("handheld analytic volume: " + vol.toFixed(6) + " mm3");
console.log("casing volumes front/back/button/bolt/nut/total: " + [front, back, button, bolt, nut, casingVol].map(v => v.toFixed(3)).join(" / "));
console.log("assembly analytic total: " + (vol + casingVol).toFixed(6) + " mm3");
console.log("beam radius at Z=-10: " + beamAtWallIn.toFixed(4) + " mm, at Z=-12: " + beamAtWallOut.toFixed(4) + " mm; hole radius 2.5 -> radial clearance " + (2.5-beamAtWallIn).toFixed(4) + " / " + (2.5-beamAtWallOut).toFixed(4) + " mm");
expect({ bodies: 27, volume_mm3: vol + casingVol, tol: 0.002, bbox: { min: [-OUT_X, -OUT_Y, -39], max: [OUT_X, OUT_Y, 17.6] } });

// ==================== APPEARANCES (blockout colours, both models preserved) ====================
const pbr = (m, r) => ({ metallic: m, roughness: r, dielectric_ior: 1.5 });
// handheld
appearance.assign({ bodies: ["PCB"], color: "#1b4332", opacity: 1, pbr: pbr(0.0, 0.62) });
appearance.assign({ bodies: ["U1_ESP32", "U1_USB"], color: "#2f353d", opacity: 1, pbr: pbr(0.35, 0.45) });
appearance.assign({ bodies: ["U2_IMU", "U4_Mag", "U3_ToF"], color: "#3f4650", opacity: 1, pbr: pbr(0.25, 0.5) });
appearance.assign({ bodies: ["SW1_Button"], color: "#b91c1c", opacity: 1 });
appearance.assign({ bodies: ["SW1_Cap"], color: "#f59e0b", opacity: 1 });
appearance.assign({ bodies: ["C1", "C2", "C3", "C4", "R1", "R2"], color: "#8a7a5c", opacity: 1 });
appearance.assign({ bodies: ["U3_Aperture"], color: "#050505", opacity: 1 });
appearance.assign({ bodies: ["ToF_Beam"], color: "#f59e0b", opacity: 0.35 });
// casing
appearance.assign({ bodies: ["Case_Front"], color: "#2f353d", opacity: 1, pbr: pbr(0.05, 0.55) });
appearance.assign({ bodies: ["Case_Back"], color: "#9aa3ad", opacity: 1, pbr: pbr(0.05, 0.55) });
appearance.assign({ bodies: ["Case_Button"], color: "#f59e0b", opacity: 1, pbr: pbr(0.0, 0.5) });
appearance.assign({ bodies: ["Bolt_H1","Bolt_H2","Bolt_H3","Bolt_H4","Nut_H1","Nut_H2","Nut_H3","Nut_H4"], color: "#c8ccd0", opacity: 1, pbr: pbr(0.9, 0.25) });
inspect.measure({}).total
