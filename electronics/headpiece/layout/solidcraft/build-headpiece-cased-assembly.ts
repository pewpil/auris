// Auris headpiece combined cased assembly - provisional SolidCraft model:
// 23 electronics bodies (build-headpiece-assembly.ts) + 10 casing bodies (build-headpiece-casing.ts)
// in identical SolidCraft coordinates (X = layout x - 48, Y = 24 - layout y, Z up).
// Run as a SolidCraft `run_script` program on an EMPTY design (file.new first; it adds bodies, it does not clear them).
// All 33 bodies are separate and named; the saved default is the closed casing.
// Hide Case_Front / Case_Back / fasteners in SolidCraft to see the electronics inside.
const OX = 48, OY = 24, T = 1.6;
let vol = 0;

// Mounting holes H1..H4 (M2.5 clearance, 2.8 mm NPTH), layout (x,y) -> (x-48, 24-y).
const H = [[-43, 19], [43, 19], [-43, -19], [43, -19]]; // layout (5,5) (91,5) (5,43) (91,43)
const HC = [[-38, 10], [-18, 10], [-38, -10], [-18, -10]]; // camera H5..H8

const boxS = (feature, body, X0, Y0, Z0, X1, Y1, Z1) => {
  solid.box({ length: X1 - X0, width: Y1 - Y0, height: Z1 - Z0, corner: [X0, Y0, Z0], operation: "new", body_name: body, name: feature });
  vol += (X1 - X0) * (Y1 - Y0) * (Z1 - Z0);
};
const boxL = (feature, body, x1, y1, x2, y2, Z0, Z1) =>
  boxS(feature, body, x1 - OX, OY - y2, Z0, x2 - OX, OY - y1, Z1);

// ==================== ELECTRONICS (23 bodies) ====================
solid.box({ length: 96, width: 48, height: T, corner: [-48, -24, 0], operation: "new", body_name: "PCB", name: "PCB_f" },
  { expect: { bodies: 1, volume_mm3: 96 * 48 * T } });
vol += 96 * 48 * T;
H.forEach(([x, y], i) => {
  solid.cylinder({ diameter: 2.8, height: T + 1.0, base: [x, y, -0.5], operation: "cut", targets: ["PCB"], name: "PCB_Hole_H" + (i + 1) });
  vol -= Math.PI * 1.4 * 1.4 * T;
});
HC.forEach(([x, y], i) => {
  solid.cylinder({ diameter: 2.2, height: T + 1.0, base: [x, y, -0.5], operation: "cut", targets: ["PCB"], name: "PCB_Hole_H" + (i + 5) });
  vol -= Math.PI * 1.1 * 1.1 * T;
});
// U1 DevKit Fab body 52 x 29 mm (layout x 40..92, y 9.5..38.5); USB feature starts at x 92.0
boxL("U1_ESP32_f", "U1_ESP32", 40.0, 9.5, 92.0, 38.5, -11.0, 0);
boxL("U1_USB_f", "U1_USB", 92.0, 20.0, 94.0, 28.0, -9.9, -7.3);
boxS("U1_USB_Plug_f", "U1_USB_Cable", 46.0, -3.5, -9.5, 48.0, 3.5, -7.8);
solid.cylinder({ diameter: 3.2, height: 16.0, base: [48.0, 0.0, -8.6], axis: [1, 0, 0], operation: "join", targets: ["U1_USB_Cable"], name: "U1_USB_Cable_f" });
vol += Math.PI * 1.6 * 1.6 * 16.0;
boxL("U2_IMU_f", "U2_IMU", 47.225, 5.225, 68.775, 21.775, T, 13.1);
boxL("U3_Mag_f", "U3_Mag", 47.225, 26.725, 68.775, 42.275, T, 12.1);
boxL("C1_f", "C1", 48.035, 22.675, 52.685, 25.825, T, 5.6);
boxL("C2_f", "C2", 51.845, 43.925, 56.495, 47.075, T, 5.6);
boxL("C3_f", "C3", 39.225, 3.225, 44.775, 8.775, T, 8.6);
boxL("R1_f", "R1", 70.925, 1.975, 80.695, 5.025, T, 4.9);
boxL("R2_f", "R2", 70.925, 5.975, 80.695, 9.025, T, 4.9);
boxL("CAM1_PCB_f", "CAM1_PCB", 7.5, 11.5, 32.5, 36.5, 5.6, 7.2);
HC.forEach(([x, y], i) => {
  solid.cylinder({ diameter: 2.2, height: T + 1.0, base: [x, y, 5.1], operation: "cut", targets: ["CAM1_PCB"], name: "CAM1_Hole_H" + (i + 5) });
  vol -= Math.PI * 1.1 * 1.1 * T;
});
solid.cylinder({ diameter: 10.0, height: 5.0, base: [-28.0, 0.0, 7.2], operation: "new", body_name: "CAM1_Lens", name: "CAM1_Lens_f" });
vol += Math.PI * 5.0 * 5.0 * 5.0;
boxL("CAM1_USB_f", "CAM1_USB", 7.5, 19.5, 11.0, 28.5, 7.2, 10.4);
boxS("CAM1_USB_Plug_f", "CAM1_USB_Cable", -44.5, -4.0, 7.4, -40.5, 4.0, 10.2);
solid.cylinder({ diameter: 3.2, height: 19.5, base: [-44.5, 0.0, 8.8], axis: [-1, 0, 0], operation: "join", targets: ["CAM1_USB_Cable"], name: "CAM1_USB_Cable_f" });
vol += Math.PI * 1.6 * 1.6 * 19.5;
HC.forEach(([x, y], i) => {
  solid.cylinder({ diameter: 4.0, height: 4.0, base: [x, y, T], operation: "new", body_name: "CAM1_Standoff_H" + (i + 5), name: "CAM1_Standoff_H" + (i + 5) + "_f" });
  vol += Math.PI * 2.0 * 2.0 * 4.0;
});
HC.forEach(([x, y], i) => {
  const n = i + 5;
  solid.cylinder({ diameter: 3.8, height: 1.5, base: [x, y, -1.5], operation: "new", body_name: "CAM1_Screw_H" + n, name: "CAM1_Screw_Head_H" + n + "_f" });
  solid.cylinder({ diameter: 2.0, height: 1.6, base: [x, y, 0.0], operation: "join", targets: ["CAM1_Screw_H" + n], name: "CAM1_Screw_Shank_H" + n + "_f" });
  vol += Math.PI * 1.9 * 1.9 * 1.5 + Math.PI * 1.0 * 1.0 * 1.6;
});

// ==================== CASING (10 bodies) ====================
const SPLIT = 0.8;
const OUT_X = 51, OUT_Y = 27;
const IN_X = 49, IN_Y = 25;
const FRONT_TOP = 16.1, FRONT_IN = 14.1;
const BACK_BOT = -14.0, BACK_IN = -12.0;
const PCB_TOP = 1.6;
const BOSS_D = 4.4, SCREW_D = 2.8;
const HEX_AF = 4.0, HEAD_H = 1.6, NUT_H = 2.0, SHANK_D = 2.5, NUT_BORE = 2.6;
const SHANK_BOT = -14.0, SHANK_TOP = 18.1;
const hexArea = Math.sqrt(3) / 2 * HEX_AF * HEX_AF;

// Case_Front: outer box, open tray toward the split (0.8..16.1)
solid.box({ length: 2 * OUT_X, width: 2 * OUT_Y, height: FRONT_TOP - SPLIT, corner: [-OUT_X, -OUT_Y, SPLIT], operation: "new", body_name: "Case_Front", name: "Case_Front_outer" });
solid.box({ length: 2 * IN_X, width: 2 * IN_Y, height: FRONT_IN - 0.3, corner: [-IN_X, -IN_Y, 0.3], operation: "cut", targets: ["Case_Front"], name: "Case_Front_cavity" });
H.forEach(([x, y], i) => {
  solid.cylinder({ diameter: BOSS_D, height: FRONT_IN - PCB_TOP, base: [x, y, PCB_TOP], operation: "join", targets: ["Case_Front"], name: "Case_Front_boss_H" + (i + 1) });
});
H.forEach(([x, y], i) => {
  solid.cylinder({ diameter: SCREW_D, height: FRONT_TOP - PCB_TOP + 0.6, base: [x, y, PCB_TOP - 0.6], operation: "cut", targets: ["Case_Front"], name: "Case_Front_bolt_hole_H" + (i + 1) });
});
solid.cylinder({ diameter: 26.0, height: 2.6, base: [-28.0, 0.0, FRONT_IN - 0.3], operation: "cut", targets: ["Case_Front"], name: "Case_Front_camera_aperture" });
solid.box({ length: 2.4, width: 10.0, height: 4.5, corner: [-OUT_X - 0.2, -5.0, 6.5], operation: "cut", targets: ["Case_Front"], name: "Case_Front_camera_usb_opening" });
// Integral strap keepers Z[2,6] (joined into Case_Front)
solid.box({ length: 6.0, width: 2.0, height: 4.0, corner: [-57.0, 4.0, 2.0], operation: "join", targets: ["Case_Front"], name: "Case_Front_strap_L_bottom" });
solid.box({ length: 2.0, width: 26.0, height: 4.0, corner: [-57.0, 4.0, 2.0], operation: "join", targets: ["Case_Front"], name: "Case_Front_strap_L_outer" });
solid.box({ length: 6.0, width: 2.0, height: 4.0, corner: [-57.0, 28.0, 2.0], operation: "join", targets: ["Case_Front"], name: "Case_Front_strap_L_top" });
solid.box({ length: 6.0, width: 2.0, height: 4.0, corner: [51.0, 4.0, 2.0], operation: "join", targets: ["Case_Front"], name: "Case_Front_strap_R_bottom" });
solid.box({ length: 2.0, width: 26.0, height: 4.0, corner: [55.0, 4.0, 2.0], operation: "join", targets: ["Case_Front"], name: "Case_Front_strap_R_outer" });
solid.box({ length: 6.0, width: 2.0, height: 4.0, corner: [51.0, 28.0, 2.0], operation: "join", targets: ["Case_Front"], name: "Case_Front_strap_R_top" });
// Case_Back: outer box, open tray toward the split (-14.0..0.8)
solid.box({ length: 2 * OUT_X, width: 2 * OUT_Y, height: SPLIT - BACK_BOT, corner: [-OUT_X, -OUT_Y, BACK_BOT], operation: "new", body_name: "Case_Back", name: "Case_Back_outer" });
solid.box({ length: 2 * IN_X, width: 2 * IN_Y, height: 1.3 - BACK_IN, corner: [-IN_X, -IN_Y, BACK_IN], operation: "cut", targets: ["Case_Back"], name: "Case_Back_cavity" });
H.forEach(([x, y], i) => {
  solid.cylinder({ diameter: BOSS_D, height: 0.0 - BACK_IN, base: [x, y, BACK_IN], operation: "join", targets: ["Case_Back"], name: "Case_Back_boss_H" + (i + 1) });
});
H.forEach(([x, y], i) => {
  solid.cylinder({ diameter: SCREW_D, height: 0.0 - BACK_BOT + 0.6, base: [x, y, BACK_BOT - 0.6], operation: "cut", targets: ["Case_Back"], name: "Case_Back_bolt_hole_H" + (i + 1) });
});
solid.box({ length: 2.4, width: 10.0, height: 4.3, corner: [IN_X - 0.2, -5.0, -10.8], operation: "cut", targets: ["Case_Back"], name: "Case_Back_esp32_usb_opening" });
// 4x M2.5 hex bolts and nuts (standard hardware reference, not printed)
H.forEach(([x, y], i) => {
  const n = i + 1;
  sketch.create({ plane: "XY", offset: -15.6, name: "BoltHeadSk_H" + n });
  sketch.polygon.circumscribed({ center: [x, y], sides: 6, diameter: HEX_AF });
  sketch.finish({});
  solid.extrude({ distance: HEAD_H, operation: "new", body_name: "Bolt_H" + n, name: "BoltHead_H" + n });
  solid.cylinder({ diameter: SHANK_D, height: SHANK_TOP - SHANK_BOT, base: [x, y, SHANK_BOT], operation: "join", targets: ["Bolt_H" + n], name: "BoltShank_H" + n });
});
H.forEach(([x, y], i) => {
  const n = i + 1;
  sketch.create({ plane: "XY", offset: FRONT_TOP, name: "NutSk_H" + n });
  sketch.polygon.circumscribed({ center: [x, y], sides: 6, diameter: HEX_AF });
  sketch.finish({});
  solid.extrude({ distance: NUT_H, operation: "new", body_name: "Nut_H" + n, name: "NutHex_H" + n });
  solid.cylinder({ diameter: NUT_BORE, height: NUT_H, base: [x, y, FRONT_TOP], operation: "cut", targets: ["Nut_H" + n], name: "NutBore_H" + n });
});

// --- analytic volumes ---
const front = 2*OUT_X*2*OUT_Y*(FRONT_TOP-SPLIT) - 2*IN_X*2*IN_Y*(FRONT_IN-SPLIT)
  + 4*Math.PI*Math.pow(BOSS_D/2,2)*(FRONT_IN-PCB_TOP) - 4*Math.PI*Math.pow(SCREW_D/2,2)*(FRONT_TOP-PCB_TOP)
  - Math.PI*Math.pow(13,2)*2 - 2*10*4.5
  + 2*(2*26*4 + 6*2*4 + 6*2*4 - 2*2*4 - 2*2*4);
const back = 2*OUT_X*2*OUT_Y*(SPLIT-BACK_BOT) - 2*IN_X*2*IN_Y*(SPLIT-BACK_IN)
  + 4*Math.PI*Math.pow(BOSS_D/2,2)*(-BACK_IN) - 4*Math.PI*Math.pow(SCREW_D/2,2)*(0-BACK_BOT)
  - 2*10*4.3;
const bolt = hexArea*HEAD_H + Math.PI*Math.pow(SHANK_D/2,2)*(SHANK_TOP-SHANK_BOT);
const nut = hexArea*NUT_H - Math.PI*Math.pow(NUT_BORE/2,2)*NUT_H;
const casingVol = front + back + 4*bolt + 4*nut;
const totalVol = vol + casingVol;
console.log("electronics/casing/total: " + [vol, casingVol, totalVol].map(v => v.toFixed(6)).join(" / ") + " mm3");
expect({ bodies: 33, volume_mm3: totalVol, tol: 0.002, bbox: { min: [-64, -27, -15.6], max: [64, 30, 18.1] } });

// ==================== APPEARANCES (visual only) ====================
const pbr = (m, r) => ({ metallic: m, roughness: r, dielectric_ior: 1.5 });
// electronics
appearance.assign({ bodies: ["PCB"], color: "#1b4332", opacity: 1, pbr: pbr(0.0, 0.62) });
appearance.assign({ bodies: ["U1_ESP32"], color: "#2f353d", opacity: 1, pbr: pbr(0.35, 0.45) });
appearance.assign({ bodies: ["U1_USB", "U1_USB_Cable", "CAM1_USB", "CAM1_USB_Cable"], color: "#2b3138", opacity: 1, pbr: pbr(0.3, 0.5) });
appearance.assign({ bodies: ["U2_IMU", "U3_Mag"], color: "#3f4650", opacity: 1, pbr: pbr(0.25, 0.5) });
appearance.assign({ bodies: ["C1", "C2", "C3"], color: "#8a7a5c", opacity: 1 });
appearance.assign({ bodies: ["R1", "R2"], color: "#6b6253", opacity: 1 });
appearance.assign({ bodies: ["CAM1_PCB"], color: "#274060", opacity: 1, pbr: pbr(0.0, 0.55) });
appearance.assign({ bodies: ["CAM1_Lens"], color: "#050505", opacity: 1, pbr: pbr(0.1, 0.25) });
appearance.assign({ bodies: ["CAM1_Standoff_H5", "CAM1_Standoff_H6", "CAM1_Standoff_H7", "CAM1_Standoff_H8", "CAM1_Screw_H5", "CAM1_Screw_H6", "CAM1_Screw_H7", "CAM1_Screw_H8"], color: "#c8ccd0", opacity: 1, pbr: pbr(0.9, 0.25) });
// casing
appearance.assign({ bodies: ["Case_Front"], color: "#2f353d", opacity: 1, pbr: pbr(0.05, 0.55) });
appearance.assign({ bodies: ["Case_Back"], color: "#9aa3ad", opacity: 1, pbr: pbr(0.05, 0.55) });
appearance.assign({ bodies: ["Bolt_H1", "Bolt_H2", "Bolt_H3", "Bolt_H4", "Nut_H1", "Nut_H2", "Nut_H3", "Nut_H4"], color: "#c8ccd0", opacity: 1, pbr: pbr(0.9, 0.25) });

inspect.measure({}).total;
