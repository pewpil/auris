// Auris pointer casing - provisional two-shell enclosure + thumb plunger + 4 hex bolts/nuts
// Run as a SolidCraft `run_script` program on an EMPTY design (file.new first; it adds bodies, it does not clear them).
// Frame (same as build-pointer-handheld.ts): SolidCraft X = layout x - 80, Y = 27.5 - layout y, Z up;
// PCB back face Z = 0, front face Z = 1.6. Front (KiCad F) = +Z side, back (KiCad B) = -Z side.
// Envelope: 166 x 61 mm outer, split at the PCB mid-plane Z = 0.8; front shell to Z = 15.6, back shell to Z = -12.
// The two shells close on the PCB and are bolted through it (4x M2.5 hex bolts + hex nuts at H1..H4).
const SPLIT = 0.8;
const OUT_X = 83, OUT_Y = 30.5;        // outer half extents -> 166 x 61
const IN_X = 81, IN_Y = 28.5;          // inner cavity half extents -> 1.0 mm board-edge clearance
const FRONT_TOP = 15.6, FRONT_IN = 13.6; // front outer top / inner top (2.0 mm top wall)
const BACK_BOT = -12.0, BACK_IN = -10.0; // back outer bottom / inner back face (2.0 mm back wall)
const PCB_TOP = 1.6;
// H1..H4 = layout (10,10) (150,10) (10,45) (157.2,52.2); the PCB model has the same 2.8 mm holes.
const H = [[-70, 17.5], [70, 17.5], [-70, -17.5], [77.2, -24.7]];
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
const total = front + back + button + 4*bolt + 4*nut;
const beamHalf = 12.5*Math.PI/180;
const beamAtWallIn = 1.0 + 1.0*Math.tan(beamHalf);
const beamAtWallOut = 1.0 + 3.0*Math.tan(beamHalf);
console.log("volumes front/back/button/bolt/nut/total: " + [front, back, button, bolt, nut, total].map(v => v.toFixed(3)).join(" / "));
console.log("beam radius at Z=-10: " + beamAtWallIn.toFixed(4) + " mm, at Z=-12: " + beamAtWallOut.toFixed(4) + " mm; hole radius 2.5 -> radial clearance " + (2.5-beamAtWallIn).toFixed(4) + " / " + (2.5-beamAtWallOut).toFixed(4) + " mm");
expect({ bodies: 11, volume_mm3: total, tol: 0.002, bbox: { min: [-OUT_X, -OUT_Y, -13.6], max: [OUT_X, OUT_Y, 17.6] } });

// --- appearances (blockout colours; contrasting shells make the split legible) ---
const pbr = (m, r) => ({ metallic: m, roughness: r, dielectric_ior: 1.5 });
appearance.assign({ bodies: ["Case_Front"], color: "#2f353d", opacity: 1, pbr: pbr(0.05, 0.55) });
appearance.assign({ bodies: ["Case_Back"], color: "#9aa3ad", opacity: 1, pbr: pbr(0.05, 0.55) });
appearance.assign({ bodies: ["Case_Button"], color: "#f59e0b", opacity: 1, pbr: pbr(0.0, 0.5) });
appearance.assign({ bodies: ["Bolt_H1","Bolt_H2","Bolt_H3","Bolt_H4","Nut_H1","Nut_H2","Nut_H3","Nut_H4"], color: "#c8ccd0", opacity: 1, pbr: pbr(0.9, 0.25) });
inspect.measure({}).total
