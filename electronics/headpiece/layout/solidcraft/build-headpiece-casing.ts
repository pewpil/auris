// Auris headpiece casing (two shells + strap keepers + M2.5 hardware reference) - provisional 3D mockup
// Run as a SolidCraft `run_script` program on an EMPTY design (file.new first; it adds bodies, it does not clear them).
// Mapping: SolidCraft X = layout x - 48, Y = 24 - layout y, Z up; board back Z=0, front Z=1.6; split Z=0.8.
// Only Case_Front and Case_Back are printed; Bolt_H1..H4 and Nut_H1..H4 are standard hardware reference bodies.
const H = [[-43, 19], [43, 19], [-43, -19], [43, -19]]; // H1..H4
const SPLIT = 0.8;
const OUT_X = 51, OUT_Y = 27;
const IN_X = 49, IN_Y = 25;
const FRONT_TOP = 16.1, FRONT_IN = 14.1;
const BACK_BOT = -14.0, BACK_IN = -12.0;
const PCB_TOP = 1.6;
const BOSS_D = 4.4, SCREW_D = 2.8;
const HEX_AF = 4.0, HEAD_H = 1.6, NUT_H = 2.0, SHANK_D = 2.5, NUT_BORE = 2.6;
const SHANK_BOT = -14.0, SHANK_TOP = 18.1; // 32.1 mm under the head, flush with nut top
const hexArea = Math.sqrt(3) / 2 * HEX_AF * HEX_AF;

// --- Case_Front: outer box, open tray toward the split (0.8..16.1) ---
solid.box({ length: 2 * OUT_X, width: 2 * OUT_Y, height: FRONT_TOP - SPLIT, corner: [-OUT_X, -OUT_Y, SPLIT], operation: "new", body_name: "Case_Front", name: "Case_Front_outer" });
// cavity X[-49,49], Y[-25,25], Z[0.8,14.1]; cutter starts below the split to open the face cleanly
solid.box({ length: 2 * IN_X, width: 2 * IN_Y, height: FRONT_IN - 0.3, corner: [-IN_X, -IN_Y, 0.3], operation: "cut", targets: ["Case_Front"], name: "Case_Front_cavity" });
// bosses H1..H4 Z[1.6,14.1] joined to the front shell
H.forEach(([x, y], i) => {
  solid.cylinder({ diameter: BOSS_D, height: FRONT_IN - PCB_TOP, base: [x, y, PCB_TOP], operation: "join", targets: ["Case_Front"], name: "Case_Front_boss_H" + (i + 1) });
});
// bolt holes Ø2.8 through boss + front wall Z[1.6,16.1]
H.forEach(([x, y], i) => {
  solid.cylinder({ diameter: SCREW_D, height: FRONT_TOP - PCB_TOP + 0.6, base: [x, y, PCB_TOP - 0.6], operation: "cut", targets: ["Case_Front"], name: "Case_Front_bolt_hole_H" + (i + 1) });
});
// camera aperture Ø26 through the 2 mm front wall at (-28,0), Z[14.1,16.1]
solid.cylinder({ diameter: 26.0, height: 2.6, base: [-28.0, 0.0, FRONT_IN - 0.3], operation: "cut", targets: ["Case_Front"], name: "Case_Front_camera_aperture" });
// camera USB-C cable opening through the left (-X) wall: X[-51,-49], Y[-5,5], Z[6.5,11.0]
solid.box({ length: 2.4, width: 10.0, height: 4.5, corner: [-OUT_X - 0.2, -5.0, 6.5], operation: "cut", targets: ["Case_Front"], name: "Case_Front_camera_usb_opening" });

// --- integral strap keepers on the outer side walls, Z[2,6] (joined into Case_Front) ---
// Left keeper: outer bar X[-57,-55] Y[4,30]; struts X[-57,-51] Y[28,30] top and Y[4,6] bottom;
// opening X[-55,-51] (4 mm), Y[6,28] (22 mm), through Z[2,6]. Bottom strut touches the -X side wall
// at X=-51; outer bar joins the struts, then the top strut joins via the outer bar.
solid.box({ length: 6.0, width: 2.0, height: 4.0, corner: [-57.0, 4.0, 2.0], operation: "join", targets: ["Case_Front"], name: "Case_Front_strap_L_bottom" });
solid.box({ length: 2.0, width: 26.0, height: 4.0, corner: [-57.0, 4.0, 2.0], operation: "join", targets: ["Case_Front"], name: "Case_Front_strap_L_outer" });
solid.box({ length: 6.0, width: 2.0, height: 4.0, corner: [-57.0, 28.0, 2.0], operation: "join", targets: ["Case_Front"], name: "Case_Front_strap_L_top" });
// Right keeper mirror: outer bar X[55,57] Y[4,30]; struts X[51,57] Y[28,30] top and Y[4,6] bottom;
// opening X[51,55] (4 mm), Y[6,28] (22 mm), through Z[2,6]. Bottom strut touches the +X side wall at X=51.
solid.box({ length: 6.0, width: 2.0, height: 4.0, corner: [51.0, 4.0, 2.0], operation: "join", targets: ["Case_Front"], name: "Case_Front_strap_R_bottom" });
solid.box({ length: 2.0, width: 26.0, height: 4.0, corner: [55.0, 4.0, 2.0], operation: "join", targets: ["Case_Front"], name: "Case_Front_strap_R_outer" });
solid.box({ length: 6.0, width: 2.0, height: 4.0, corner: [51.0, 28.0, 2.0], operation: "join", targets: ["Case_Front"], name: "Case_Front_strap_R_top" });

// --- Case_Back: outer box, open tray toward the split (-14.0..0.8) ---
solid.box({ length: 2 * OUT_X, width: 2 * OUT_Y, height: SPLIT - BACK_BOT, corner: [-OUT_X, -OUT_Y, BACK_BOT], operation: "new", body_name: "Case_Back", name: "Case_Back_outer" });
// cavity X[-49,49], Y[-25,25], Z[-12.0,0.8]; cutter extends above the split to open cleanly
solid.box({ length: 2 * IN_X, width: 2 * IN_Y, height: 1.3 - BACK_IN, corner: [-IN_X, -IN_Y, BACK_IN], operation: "cut", targets: ["Case_Back"], name: "Case_Back_cavity" });
// bosses H1..H4 Z[-12.0,0] joined to the back shell
H.forEach(([x, y], i) => {
  solid.cylinder({ diameter: BOSS_D, height: 0.0 - BACK_IN, base: [x, y, BACK_IN], operation: "join", targets: ["Case_Back"], name: "Case_Back_boss_H" + (i + 1) });
});
// bolt holes Ø2.8 through back wall + boss Z[-14.0,0]
H.forEach(([x, y], i) => {
  solid.cylinder({ diameter: SCREW_D, height: 0.0 - BACK_BOT + 0.6, base: [x, y, BACK_BOT - 0.6], operation: "cut", targets: ["Case_Back"], name: "Case_Back_bolt_hole_H" + (i + 1) });
});
// ESP32 USB-cable opening through the right (+X) wall: X[49,51], Y[-5,5], Z[-10.8,-6.5]
solid.box({ length: 2.4, width: 10.0, height: 4.3, corner: [IN_X - 0.2, -5.0, -10.8], operation: "cut", targets: ["Case_Back"], name: "Case_Back_esp32_usb_opening" });

// --- 4x M2.5 hex bolts (reference hardware, not printed) ---
H.forEach(([x, y], i) => {
  const n = i + 1;
  sketch.create({ plane: "XY", offset: -15.6, name: "BoltHeadSk_H" + n });
  sketch.polygon.circumscribed({ center: [x, y], sides: 6, diameter: HEX_AF });
  sketch.finish({});
  solid.extrude({ distance: HEAD_H, operation: "new", body_name: "Bolt_H" + n, name: "BoltHead_H" + n });
  solid.cylinder({ diameter: SHANK_D, height: SHANK_TOP - SHANK_BOT, base: [x, y, SHANK_BOT], operation: "join", targets: ["Bolt_H" + n], name: "BoltShank_H" + n });
});
// --- 4x M2.5 hex nuts on the front outer face ---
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
console.log("front/back/bolt/nut/casing: " + [front, back, bolt, nut, casingVol].map(v => v.toFixed(6)).join(" / "));
expect({ bodies: 10, volume_mm3: casingVol, tol: 0.002, bbox: { min: [-57, -27, -15.6], max: [57, 30, 18.1] } });

// --- appearances (casing palette matching the pointer casing) ---
const pbr = (m, r) => ({ metallic: m, roughness: r, dielectric_ior: 1.5 });
appearance.assign({ bodies: ["Case_Front"], color: "#2f353d", opacity: 1, pbr: pbr(0.05, 0.55) });
appearance.assign({ bodies: ["Case_Back"], color: "#9aa3ad", opacity: 1, pbr: pbr(0.05, 0.55) });
appearance.assign({ bodies: ["Bolt_H1", "Bolt_H2", "Bolt_H3", "Bolt_H4", "Nut_H1", "Nut_H2", "Nut_H3", "Nut_H4"], color: "#c8ccd0", opacity: 1, pbr: pbr(0.9, 0.25) });

inspect.measure({}).total;
