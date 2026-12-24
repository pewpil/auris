// Auris headpiece carrier + camera assembly - provisional 3D mockup from headpiece-layout.json
// Run as a SolidCraft `run_script` program on an EMPTY design (file.new first; it adds bodies, it does not clear them).
// Mapping: SolidCraft X = layout x - 48, Y = 24 - layout y, Z up, board slab Z 0..1.6
// Front (KiCad F.Cu) = +Z camera/outward side; back (KiCad B.Cu) = -Z head side.
// CAM1 is mechanically mounted on standoffs only; its USB-C cable tail exits -X directly to the host.
// U1's ESP32 USB cable tail exits +X directly to the host. No hub, no body/trace connects CAM1 to U1.
const OX = 48, OY = 24, T = 1.6;
let vol = 0;

// Mounting holes H1..H4 (M2.5 clearance, 2.8 mm NPTH), layout (x,y) -> (x-48, 24-y).
const H = [[-43, 19], [43, 19], [-43, -19], [43, -19]]; // layout (5,5) (91,5) (5,43) (91,43)
// Camera mounting holes H5..H8 (M2, 2.2 mm NPTH), layout (10,14) (30,14) (10,34) (30,34).
const HC = [[-38, 10], [-18, 10], [-38, -10], [-18, -10]];

const boxS = (feature, body, X0, Y0, Z0, X1, Y1, Z1) => {
  solid.box({ length: X1 - X0, width: Y1 - Y0, height: Z1 - Z0, corner: [X0, Y0, Z0], operation: "new", body_name: body, name: feature });
  vol += (X1 - X0) * (Y1 - Y0) * (Z1 - Z0);
};
const boxL = (feature, body, x1, y1, x2, y2, Z0, Z1) =>
  boxS(feature, body, x1 - OX, OY - y2, Z0, x2 - OX, OY - y1, Z1);

// --- carrier board: 96 x 48 x 1.6 FR4, outline x 0..96, y 0..48 ---
solid.box({ length: 96, width: 48, height: T, corner: [-48, -24, 0], operation: "new", body_name: "PCB", name: "PCB_f" },
  { expect: { bodies: 1, volume_mm3: 96 * 48 * T } });
vol += 96 * 48 * T;

// --- PCB mounting holes H1..H4: 4x 2.8 mm NPTH through the board ---
H.forEach(([x, y], i) => {
  solid.cylinder({ diameter: 2.8, height: T + 1.0, base: [x, y, -0.5], operation: "cut", targets: ["PCB"], name: "PCB_Hole_H" + (i + 1) });
  vol -= Math.PI * 1.4 * 1.4 * T;
});
// --- camera mounting holes H5..H8: 4x 2.2 mm NPTH through the carrier ---
HC.forEach(([x, y], i) => {
  solid.cylinder({ diameter: 2.2, height: T + 1.0, base: [x, y, -0.5], operation: "cut", targets: ["PCB"], name: "PCB_Hole_H" + (i + 5) });
  vol -= Math.PI * 1.1 * 1.1 * T;
});

// --- back side (-Z): U1 ESP32 DevKit V1 blockout on the head side ---
// U1 DevKit Fab body 52 x 29 mm (layout x 40..92, y 9.5..38.5; courtyard adds 0.275 mm margin).
// The USB feature starts at the fab body edge x=92.0, so U1_ESP32 and U1_USB only touch.
boxL("U1_ESP32_f", "U1_ESP32", 40.0, 9.5, 92.0, 38.5, -11.0, 0);
// U1 USB connector blockout at the footprint USB feature x 92..94, y 20..28
boxL("U1_USB_f", "U1_USB", 92.0, 20.0, 94.0, 28.0, -9.9, -7.3);
// U1 USB illustrative host-cable tail: plug block x 94..96, y 20.5..27.5, Z -9.5..-7.8
boxS("U1_USB_Plug_f", "U1_USB_Cable", 46.0, -3.5, -9.5, 48.0, 3.5, -7.8);
// straight cable segment, dia 3.2 mm, axis +X from X=48 to X=64, centered Z -8.6
solid.cylinder({ diameter: 3.2, height: 16.0, base: [48.0, 0.0, -8.6], axis: [1, 0, 0], operation: "join", targets: ["U1_USB_Cable"], name: "U1_USB_Cable_f" });
vol += Math.PI * 1.6 * 1.6 * 16.0; // plug box volume already added by boxS

// --- front side (+Z), from layout courtyards + height_mm blockout ---
boxL("U2_IMU_f", "U2_IMU", 47.225, 5.225, 68.775, 21.775, T, 13.1);
boxL("U3_Mag_f", "U3_Mag", 47.225, 26.725, 68.775, 42.275, T, 12.1);
boxL("C1_f", "C1", 48.035, 22.675, 52.685, 25.825, T, 5.6);
boxL("C2_f", "C2", 51.845, 43.925, 56.495, 47.075, T, 5.6);
boxL("C3_f", "C3", 39.225, 3.225, 44.775, 8.775, T, 8.6);
boxL("R1_f", "R1", 70.925, 1.975, 80.695, 5.025, T, 4.9); // DNP
boxL("R2_f", "R2", 70.925, 5.975, 80.695, 9.025, T, 4.9); // DNP

// --- camera assembly (front, mechanically mounted only, NO electrical connection) ---
// CAM1_PCB: 25 x 25 x 1.6 at layout x 7.5..32.5, y 11.5..36.5, Z 5.6..7.2 (4.0 mm standoffs)
boxL("CAM1_PCB_f", "CAM1_PCB", 7.5, 11.5, 32.5, 36.5, 5.6, 7.2);
HC.forEach(([x, y], i) => {
  solid.cylinder({ diameter: 2.2, height: T + 1.0, base: [x, y, 5.1], operation: "cut", targets: ["CAM1_PCB"], name: "CAM1_Hole_H" + (i + 5) });
  vol -= Math.PI * 1.1 * 1.1 * T;
});
// CAM1_Lens: dia 10.0 barrel at layout (20,24) -> (-28,0), Z 7.2..12.2
solid.cylinder({ diameter: 10.0, height: 5.0, base: [-28.0, 0.0, 7.2], operation: "new", body_name: "CAM1_Lens", name: "CAM1_Lens_f" });
vol += Math.PI * 5.0 * 5.0 * 5.0;
// CAM1_USB: USB-C connector blockout on the camera module -x edge, footprint rect x 7.5..11.0, y 19.5..28.5, Z 7.2..10.4 (center 9.25, 24)
boxL("CAM1_USB_f", "CAM1_USB", 7.5, 19.5, 11.0, 28.5, 7.2, 10.4);
// CAM1_USB_Cable: illustrative plug block layout x 3.5..7.5, y 20..28, Z 7.4..10.2
boxS("CAM1_USB_Plug_f", "CAM1_USB_Cable", -44.5, -4.0, 7.4, -40.5, 4.0, 10.2);
// straight cable segment, dia 3.2 mm, axis -X from X=-44.5 to X=-64, centered Z 8.8
solid.cylinder({ diameter: 3.2, height: 19.5, base: [-44.5, 0.0, 8.8], axis: [-1, 0, 0], operation: "join", targets: ["CAM1_USB_Cable"], name: "CAM1_USB_Cable_f" });
vol += Math.PI * 1.6 * 1.6 * 19.5; // plug box volume already added by boxS

// CAM1 standoffs H5..H8: dia 4.0 cylinders, Z 1.6..5.6, bridging carrier PCB and camera PCB
HC.forEach(([x, y], i) => {
  solid.cylinder({ diameter: 4.0, height: 4.0, base: [x, y, T], operation: "new", body_name: "CAM1_Standoff_H" + (i + 5), name: "CAM1_Standoff_H" + (i + 5) + "_f" });
  vol += Math.PI * 2.0 * 2.0 * 4.0;
});
// CAM1 screws H5..H8: M2 pan-head blockout on the back/head side: head dia 3.8 x 1.5 at Z -1.5..0, shank dia 2.0 at Z 0..1.6
HC.forEach(([x, y], i) => {
  const n = i + 5;
  solid.cylinder({ diameter: 3.8, height: 1.5, base: [x, y, -1.5], operation: "new", body_name: "CAM1_Screw_H" + n, name: "CAM1_Screw_Head_H" + n + "_f" });
  solid.cylinder({ diameter: 2.0, height: 1.6, base: [x, y, 0.0], operation: "join", targets: ["CAM1_Screw_H" + n], name: "CAM1_Screw_Shank_H" + n + "_f" });
  vol += Math.PI * 1.9 * 1.9 * 1.5 + Math.PI * 1.0 * 1.0 * 1.6;
});

console.log("headpiece analytic volume: " + vol.toFixed(6) + " mm3, 23 bodies");
expect({ bodies: 23, volume_mm3: vol, tol: 0.002, bbox: { min: [-64, -24, -11.0], max: [64, 24, 13.1] } });

// --- appearances (cheap blockout colours; visual only) ---
const pbr = (m, r) => ({ metallic: m, roughness: r, dielectric_ior: 1.5 });
appearance.assign({ bodies: ["PCB"], color: "#1b4332", opacity: 1, pbr: pbr(0.0, 0.62) });
appearance.assign({ bodies: ["U1_ESP32"], color: "#2f353d", opacity: 1, pbr: pbr(0.35, 0.45) });
appearance.assign({ bodies: ["U1_USB", "U1_USB_Cable", "CAM1_USB", "CAM1_USB_Cable"], color: "#2b3138", opacity: 1, pbr: pbr(0.3, 0.5) });
appearance.assign({ bodies: ["U2_IMU", "U3_Mag"], color: "#3f4650", opacity: 1, pbr: pbr(0.25, 0.5) });
appearance.assign({ bodies: ["C1", "C2", "C3"], color: "#8a7a5c", opacity: 1 });
appearance.assign({ bodies: ["R1", "R2"], color: "#6b6253", opacity: 1 }); // DNP, muted
appearance.assign({ bodies: ["CAM1_PCB"], color: "#274060", opacity: 1, pbr: pbr(0.0, 0.55) });
appearance.assign({ bodies: ["CAM1_Lens"], color: "#050505", opacity: 1, pbr: pbr(0.1, 0.25) });
appearance.assign({ bodies: ["CAM1_Standoff_H5", "CAM1_Standoff_H6", "CAM1_Standoff_H7", "CAM1_Standoff_H8", "CAM1_Screw_H5", "CAM1_Screw_H6", "CAM1_Screw_H7", "CAM1_Screw_H8"], color: "#c8ccd0", opacity: 1, pbr: pbr(0.9, 0.25) });

inspect.measure({}).total;
