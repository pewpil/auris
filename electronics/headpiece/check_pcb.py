#!/usr/bin/env python3
"""Pre-fab checks for headpiece.kicad_pcb using the KiCad pcbnew Python API.

Run from any directory:

    python3 electronics/headpiece/check_pcb.py

Checks cover board outline/stack, placement and courtyards against the
canonical layout JSON, sides, U1 physical 30-pin pinout against the verified
DevKit V1 board view (all 30 pad coordinates, nets and silkscreen labels,
anchored to U1's Fab body/USB end and courtyard), mounting holes H1-H4 and
camera holes H5-H8, camera electrical isolation (no pads/nets, NPTH holes
only), camera H5-H8 2.5 mm copper-free rings on both copper layers, net
membership, track/via sizes, connectivity, GND pours, the antenna keep-out,
the camera mount zone, copper clearance in holes, and copper/pour-to-edge
clearance. Exits non-zero on any failed check.
"""
import json
import math
import os
import sys

import pcbnew

PROJ = os.path.dirname(os.path.abspath(__file__))
PCB = os.path.join(PROJ, "headpiece.kicad_pcb")
LAYOUT = os.path.join(PROJ, "layout", "headpiece-layout.json")
T = pcbnew.ToMM
b = pcbnew.LoadBoard(PCB)
fails = []


def chk(cond, msg):
    print(("PASS " if cond else "FAIL ") + msg)
    if not cond:
        fails.append(msg)


def inside(x, y, r):
    return r[0] <= x <= r[2] and r[1] <= y <= r[3]


def rect_dist(px, py, r):
    dx = max(r[0] - px, 0.0, px - r[2])
    dy = max(r[1] - py, 0.0, py - r[3])
    return math.hypot(dx, dy)


def bbox_overlap(bb, r):
    return bb[0] < r[2] and r[0] < bb[2] and bb[1] < r[3] and r[1] < bb[3]


def seg_dist(px, py, x1, y1, x2, y2):
    dx, dy = x2 - x1, y2 - y1
    n2 = dx * dx + dy * dy
    t = 0.0 if n2 == 0 else max(0.0, min(1.0, ((px - x1) * dx + (py - y1) * dy) / n2))
    return math.hypot(px - (x1 + t * dx), py - (y1 + t * dy))


# --- canonical layout -------------------------------------------------------
layout = None
if not os.path.isfile(LAYOUT):
    chk(False, f"layout JSON present ({LAYOUT})")
else:
    try:
        with open(LAYOUT) as f:
            layout = json.load(f)
    except (OSError, ValueError) as exc:
        chk(False, f"layout JSON readable and valid: {exc}")
if layout is None:
    print("Done; failures:", len(fails))
    sys.exit(1)

CAM = layout["camera"]
CAM_HOLES = {h["ref"]: h for h in CAM["mounting_holes"]}
MECH = {h["ref"] for h in layout.get("mounting_holes", [])}

_z = layout["zones"]
CAMZ = (_z["camera_mount"]["x1"], _z["camera_mount"]["y1"],
        _z["camera_mount"]["x2"], _z["camera_mount"]["y2"])
ANT = (_z["antenna_keepout"]["x1"], _z["antenna_keepout"]["y1"],
       _z["antenna_keepout"]["x2"], _z["antenna_keepout"]["y2"])

# --- outline and stack ------------------------------------------------------
xs, ys = [], []
for d in b.GetDrawings():
    if d.GetLayer() == pcbnew.Edge_Cuts and isinstance(d, pcbnew.PCB_SHAPE):
        for p in (d.GetStart(), d.GetEnd()):
            xs.append(T(p.x))
            ys.append(T(p.y))
w, h = max(xs) - min(xs), max(ys) - min(ys)
chk(abs(w - 96) < 1e-6 and abs(h - 48) < 1e-6 and abs(min(xs)) < 1e-6 and abs(min(ys)) < 1e-6,
    f"board outline {w:.2f} x {h:.2f} mm at ({min(xs):.2f},{min(ys):.2f})")
chk(b.GetDesignSettings().GetCopperLayerCount() == 2, "2 copper layers")
chk(abs(T(b.GetDesignSettings().GetBoardThickness()) - 1.6) < 1e-6, "board thickness 1.6 mm")

# --- footprints and courtyards ---------------------------------------------
def courtyard(fp):
    cxs, cys = [], []
    for g in fp.GraphicalItems():
        if "Courtyard" in g.GetLayerName():
            bb = g.GetBoundingBox()
            cxs += [T(bb.GetLeft()), T(bb.GetRight())]
            cys += [T(bb.GetTop()), T(bb.GetBottom())]
    return (min(cxs), min(cys), max(cxs), max(cys)) if cxs else None


all_fps = {fp.GetReference(): fp for fp in b.GetFootprints()}
cys = {}
print("\nFootprints:")
for ref in sorted(all_fps):
    fp = all_fps[ref]
    side = "B" if fp.GetLayer() == pcbnew.B_Cu else "F"
    cy = courtyard(fp)
    cys[ref] = (cy, side)
    print(f"  {ref:4s} {side} courtyard=({cy[0]:.3f},{cy[1]:.3f})-({cy[2]:.3f},{cy[3]:.3f})"
          f" dnp={fp.IsDNP()} value={fp.GetValue()}")

# placement against layout JSON
expected_refs = {c["ref"] for c in layout["components"]} | MECH | {CAM["ref"]}
chk(set(all_fps) == expected_refs,
    f"footprint set matches layout JSON components + camera + H1-H4 "
    f"(diff {sorted(set(all_fps) ^ expected_refs)})")

placed = list(layout["components"]) + [{
    "ref": CAM["ref"], "value": CAM["value"], "footprint": CAM["footprint"],
    "side": CAM["side"], "origin": CAM["origin"], "rotation_deg": CAM["rotation_deg"],
    "dnp": False, "courtyard_offsets": CAM["courtyard_offsets"],
}]
bad_pos, bad_val, bad_dnp, bad_cy = [], [], [], []
for comp in placed:
    ref = comp["ref"]
    fp = all_fps.get(ref)
    if fp is None:
        bad_pos.append((ref, "missing"))
        continue
    pos = fp.GetPosition()
    side = "B" if fp.GetLayer() == pcbnew.B_Cu else "F"
    rot = fp.GetOrientationDegrees() % 360
    if (abs(T(pos.x) - comp["origin"][0]) > 0.01
            or abs(T(pos.y) - comp["origin"][1]) > 0.01
            or side != comp["side"] or abs(rot - comp["rotation_deg"]) > 0.01):
        bad_pos.append((ref, round(T(pos.x), 3), round(T(pos.y), 3), side, rot))
    if fp.GetValue() != comp["value"]:
        bad_val.append((ref, fp.GetValue(), comp["value"]))
    if fp.IsDNP() != comp["dnp"]:
        bad_dnp.append((ref, fp.IsDNP(), comp["dnp"]))
    # embedded courtyard extent vs JSON
    ox, oy = T(pos.x), T(pos.y)
    cy = cys[ref][0]
    got = {"x": [cy[0] - ox, cy[2] - ox], "y": [cy[1] - oy, cy[3] - oy]}
    exp = comp["courtyard_offsets"]
    if not all(abs(a - e) < 0.02 for ax in ("x", "y") for a, e in zip(got[ax], exp[ax])):
        bad_cy.append((ref, got, exp))
chk(not bad_pos, f"placement (origin, side, rotation) matches layout JSON ({bad_pos})")
chk(not bad_val, f"values match layout JSON ({bad_val})")
chk(not bad_dnp, f"DNP flags match layout JSON (R1/R2 DNP) ({bad_dnp})")
chk(not bad_cy, f"embedded courtyards match layout JSON courtyard offsets ({bad_cy})")

# sides and same-side overlaps (components + CAM1 + H1-H4; H5-H8 live in CAM1)
chk(cys["U1"][1] == "B", "U1 on B.Cu (head side)")
chk(all(cys[r][1] == "F" for r in expected_refs if r != "U1"),
    "all other footprints (CAM1, U2/U3, C1-C3, R1/R2, H1-H4) on F.Cu")
ov = []
refs = sorted(expected_refs)
for i in range(len(refs)):
    for j in range(i + 1, len(refs)):
        a, sa = cys[refs[i]]
        c, sc = cys[refs[j]]
        if sa != sc:
            continue
        if a[0] < c[2] and c[0] < a[2] and a[1] < c[3] and c[1] < a[3]:
            ov.append((refs[i], refs[j]))
chk(not ov, f"no same-side courtyard overlaps ({ov})")

# --- U1 physical 30-pin DevKit V1 pinout ------------------------------------
# Independent of the layout JSON: anchored to U1's Fab body rect, +X USB feature
# and courtyard, and the verified physical 30-pin pinout (antenna end -X, USB
# end +X, component-side view). Pad numbers and nets are unchanged.
PHYS_TOP = {  # pads 30..16 left->right (antenna -> USB), local -Y on F.Cu
    30: "D23", 29: "D22", 28: "TX0", 27: "RX0", 26: "D21", 25: "D19",
    24: "D18", 23: "D5", 22: "TX2", 21: "RX2", 20: "D4", 19: "D2",
    18: "D15", 17: "GND", 16: "3V3",
}
PHYS_BOT = {  # pads 15..1 left->right (antenna -> USB), local +Y on F.Cu
    15: "EN", 14: "VP", 13: "VN", 12: "D34", 11: "D35", 10: "D32",
    9: "D33", 8: "D25", 7: "D26", 6: "D27", 5: "D14", 4: "D12",
    3: "D13", 2: "GND", 1: "VIN",
}
PHYS_LABELS = {**PHYS_TOP, **PHYS_BOT}
U1_NETS = {16: "+3V3", 2: "GND", 17: "GND", 26: "/I2C_SDA", 29: "/I2C_SCL"}

u1 = all_fps["U1"]
u1x, u1y = T(u1.GetPosition().x), T(u1.GetPosition().y)
u1_side = "B" if u1.GetLayer() == pcbnew.B_Cu else "F"
u1_rot = u1.GetOrientationDegrees() % 360
chk(u1_side == "B" and abs(u1_rot) < 1e-6,
    f"U1 on B.Cu, rotation 0 deg (got {u1_side}, {u1_rot})")

fab_body = fab_usb = None
for g in u1.GraphicalItems():
    if not isinstance(g, pcbnew.PCB_SHAPE) or g.GetLayerName() not in ("F.Fab", "B.Fab"):
        continue
    bb = g.GetBoundingBox()
    bx1, by1, bx2, by2 = T(bb.GetLeft()), T(bb.GetTop()), T(bb.GetRight()), T(bb.GetBottom())
    if abs((bx2 - bx1) - 52.1) < 0.2 and abs((by2 - by1) - 29.1) < 0.2:
        fab_body = (bx1, by1, bx2, by2)
    if abs((bx2 - bx1) - 2.1) < 0.2 and abs((by2 - by1) - 8.1) < 0.2:
        fab_usb = (bx1, by1, bx2, by2)
u1_anchor_ok = (
    fab_body is not None and fab_usb is not None
    and abs((fab_body[0] + fab_body[2]) / 2 - u1x) < 0.05
    and abs((fab_body[1] + fab_body[3]) / 2 - u1y) < 0.05
    and fab_usb[0] > u1x + 25.5 and fab_usb[2] < u1x + 28.5
    and abs((fab_usb[1] + fab_usb[3]) / 2 - u1y) < 0.05
    and abs(cys["U1"][0][0] - (u1x - 26.275)) < 0.05
    and abs(cys["U1"][0][2] - (u1x + 26.275)) < 0.05
    and abs(cys["U1"][0][1] - (u1y - 14.775)) < 0.05
    and abs(cys["U1"][0][3] - (u1y + 14.775)) < 0.05
)
chk(u1_anchor_ok,
    f"U1 Fab body/USB feature/courtyard anchor: body 52x29 centered at origin, "
    f"USB feature at +X end, courtyard +/-26.275 x +/-14.775 (body={fab_body}, usb={fab_usb})")

# Expected board coordinates from the physical row order and board side.
# F.Cu: top row (-Y) pads 30..16, bottom row (+Y) pads 15..1.
# B.Cu: KiCad mirrors local Y, so top row (-Y) pads 15..1, bottom (+Y) pads 30..16.
u1_expected = {}
if u1_side == "F":
    for p in range(16, 31):
        u1_expected[p] = (u1x - 17.78 + (30 - p) * 2.54, u1y - 11.43)
    for p in range(1, 16):
        u1_expected[p] = (u1x - 17.78 + (15 - p) * 2.54, u1y + 11.43)
else:
    for p in range(1, 16):
        u1_expected[p] = (u1x - 17.78 + (15 - p) * 2.54, u1y - 11.43)
    for p in range(16, 31):
        u1_expected[p] = (u1x - 17.78 + (30 - p) * 2.54, u1y + 11.43)

u1_pads = {int(p.GetNumber()): p for p in u1.Pads()}
u1_pos_bad, u1_net_bad = [], []
if sorted(u1_pads) != list(range(1, 31)) or len(list(u1.Pads())) != 30:
    u1_pos_bad.append(("pad set", sorted(u1_pads)))
for pnum in range(1, 31):
    p = u1_pads.get(pnum)
    if p is None:
        continue
    px, py = T(p.GetPosition().x), T(p.GetPosition().y)
    ex, ey = u1_expected[pnum]
    if abs(px - ex) > 0.01 or abs(py - ey) > 0.01:
        u1_pos_bad.append((pnum, round(px, 3), round(py, 3), (round(ex, 3), round(ey, 3))))
    got_net = p.GetNetname()
    want_net = U1_NETS.get(pnum)
    if want_net is not None:
        if got_net != want_net:
            u1_net_bad.append((pnum, want_net, got_net))
    elif not got_net.startswith("unconnected-"):
        u1_net_bad.append((pnum, "unconnected-*", got_net))
chk(not u1_pos_bad,
    f"U1 physical pinout: all 30 pad coordinates match verified DevKit V1 board view "
    f"(B.Cu top row y={u1y-11.43:.2f} pads 15..1, bottom row y={u1y+11.43:.2f} pads 30..16) ({u1_pos_bad[:6]})")
chk(not u1_net_bad,
    f"U1 physical pinout: pad nets match physical row mapping (16=+3V3, 2/17=GND, 26=SDA, 29=SCL; rest unconnected) ({u1_net_bad[:6]})")

u1_texts = []
for g in u1.GraphicalItems():
    if not isinstance(g, pcbnew.PCB_SHAPE) and hasattr(g, "GetText") and hasattr(g, "GetPosition"):
        u1_texts.append((g.GetText(), T(g.GetPosition().x), T(g.GetPosition().y)))
u1_label_bad = []
for pnum in range(1, 31):
    px, ey = u1_expected[pnum]
    ly = u1y - 13.33 if abs(ey - (u1y - 11.43)) < 1e-3 else u1y + 13.33
    label = PHYS_LABELS[pnum]
    found = [t for t in u1_texts if t[0] == label
             and abs(t[1] - px) < 0.05 and abs(t[2] - ly) < 0.05]
    if not found:
        u1_label_bad.append((pnum, label, round(px, 2), round(ly, 2)))
chk(not u1_label_bad
    and not any(t[0] == "VN" and abs(t[1] - u1_expected[1][0]) < 0.05
                and abs(t[2] - (u1y + 13.33)) < 0.05 for t in u1_texts),
    f"U1 physical pinout: all 30 silkscreen pin labels at physical row positions "
    f"(pad 1 VIN, pad 13 VN, pad 14 VP, pad 21 RX2, pad 22 TX2) ({u1_label_bad[:6]})")

# --- camera: electrical isolation and camera zone --------------------------
cam_fp = all_fps["CAM1"]
cam_pads = list(cam_fp.Pads())
chk(len(cam_pads) == 4,
    f"CAM1 footprint has exactly 4 pads (4 NPTH camera holes, no electrical pads): {len(cam_pads)}")
cam_pad_bad = []
for p in cam_pads:
    if p.GetAttribute() != pcbnew.PAD_ATTRIB_NPTH:
        cam_pad_bad.append((p.GetNumber(), "not NPTH"))
    if p.GetNetCode() != 0 or p.GetNetname():
        cam_pad_bad.append((p.GetNumber(), f"net {p.GetNetname()!r}"))
    if abs(T(p.GetDrillSize().x) - 2.2) > 1e-3 or abs(T(p.GetDrillSize().y) - 2.2) > 1e-3:
        cam_pad_bad.append((p.GetNumber(), f"drill {T(p.GetDrillSize().x):.2f}"))
    if abs(T(p.GetSize().x) - 2.2) > 1e-3 or abs(T(p.GetSize().y) - 2.2) > 1e-3:
        cam_pad_bad.append((p.GetNumber(), f"size {T(p.GetSize().x):.2f} (copper?)"))
chk(not cam_pad_bad,
    f"CAM1 pads are NPTH 2.2 mm, no net, no copper (camera electrically isolated) ({cam_pad_bad})")

# map camera pads to H5-H8 by position
cam_pad_pos = [(T(p.GetPosition().x), T(p.GetPosition().y)) for p in cam_pads]
hole_bad = []
for ref, rec in CAM_HOLES.items():
    x, y = rec["origin"]
    match = [pp for pp in cam_pad_pos if abs(pp[0] - x) < 0.01 and abs(pp[1] - y) < 0.01]
    if not match:
        hole_bad.append((ref, "no CAM1 NPTH pad at recorded position", rec["origin"]))
    if abs(rec["drill"] - 2.2) > 1e-9 or rec["type"] != "NPTH":
        hole_bad.append((ref, "record not 2.2 NPTH"))
    if not inside(x, y, CAMZ):
        hole_bad.append((ref, "outside camera zone"))
chk(not hole_bad,
    f"camera holes H5-H8 present as CAM1 NPTH pads at (10,14),(30,14),(10,34),(30,34) ({hole_bad})")
chk(cys["CAM1"][0] == CAMZ,
    f"CAM1 courtyard equals camera zone {CAMZ}: {cys['CAM1'][0]}")

# only CAM1 + its NPTH holes inside camera zone; no electrical pad/net or track/via
cam_zone_bad = []
for fp in b.GetFootprints():
    ref = fp.GetReference()
    for p in fp.Pads():
        bb = p.GetBoundingBox()
        pb = (T(bb.GetLeft()), T(bb.GetTop()), T(bb.GetRight()), T(bb.GetBottom()))
        if bbox_overlap(pb, CAMZ):
            if ref != "CAM1":
                cam_zone_bad.append((ref, p.GetNumber(), "pad in camera zone"))
            elif p.GetAttribute() != pcbnew.PAD_ATTRIB_NPTH or p.GetNetname():
                cam_zone_bad.append((ref, p.GetNumber(), "electrical pad in camera zone"))
chk(not cam_zone_bad,
    f"camera zone contains only CAM1 NPTH holes (no electrical pads/nets) ({cam_zone_bad})")

cam_tv_bad = []
for t in b.GetTracks():
    if isinstance(t, pcbnew.PCB_VIA):
        x, y = T(t.GetPosition().x), T(t.GetPosition().y)
        if inside(x, y, CAMZ):
            cam_tv_bad.append(("via", t.GetNetname(), round(x, 2), round(y, 2)))
        continue
    x1, y1, x2, y2 = T(t.GetStart().x), T(t.GetStart().y), T(t.GetEnd().x), T(t.GetEnd().y)
    pts = [(x1 + (x2 - x1) * k / 100, y1 + (y2 - y1) * k / 100) for k in range(101)]
    if any(inside(x, y, CAMZ) for x, y in pts):
        cam_tv_bad.append((t.GetLayerName(), t.GetNetname(),
                           (round(x1, 2), round(y1, 2)), (round(x2, 2), round(y2, 2))))
chk(not cam_tv_bad, f"no tracks or vias inside camera mount zone ({cam_tv_bad})")

# --- mounting holes H1-H4 ---------------------------------------------------
MH = layout.get("mounting_holes", [])
BO = layout["board"]["outline"]
chk(len(MH) == 4 and {h["ref"] for h in MH} == {"H1", "H2", "H3", "H4"},
    f"layout JSON records H1-H4 mounting holes ({[h.get('ref') for h in MH]})")
bad_hole = []
for h in MH:
    ref, (x, y), r = h["ref"], h["origin"], h["drill"] / 2
    fp = all_fps.get(ref)
    if fp is None:
        bad_hole.append((ref, "missing footprint"))
        continue
    pads = list(fp.Pads())
    if len(pads) != 1:
        bad_hole.append((ref, f"{len(pads)} pads"))
        continue
    p = pads[0]
    px, py = T(p.GetPosition().x), T(p.GetPosition().y)
    if abs(px - x) > 0.01 or abs(py - y) > 0.01:
        bad_hole.append((ref, f"pad at ({px:.3f},{py:.3f}) != ({x},{y})"))
    if p.GetAttribute() != pcbnew.PAD_ATTRIB_NPTH:
        bad_hole.append((ref, "not NPTH"))
    if abs(T(p.GetDrillSize().x) - h["drill"]) > 1e-3 or abs(T(p.GetDrillSize().y) - h["drill"]) > 1e-3:
        bad_hole.append((ref, f"drill {T(p.GetDrillSize().x):.3f} != {h['drill']}"))
    if abs(T(p.GetSize().x) - h["drill"]) > 1e-3 or abs(T(p.GetSize().y) - h["drill"]) > 1e-3:
        bad_hole.append((ref, "pad copper size != drill (NPTH must have no copper)"))
    if p.GetNetCode() != 0 or p.GetNetname():
        bad_hole.append((ref, f"carries net {p.GetNetname()!r}"))
    if h["type"] != "NPTH":
        bad_hole.append((ref, f"JSON type {h['type']!r}"))
    if not (r <= px <= BO["width"] - r and r <= py <= BO["height"] - r):
        bad_hole.append((ref, "not inside board edge"))
chk(not bad_hole,
    f"mounting holes H1-H4: 2.8 mm NPTH, no net, no copper, exact recorded positions, inside board ({bad_hole})")

# --- nets -------------------------------------------------------------------
WANT = {
    "+3V3": {("U1", "16"), ("U2", "1"), ("U3", "1"), ("C1", "1"), ("C2", "1"),
             ("C3", "1"), ("R1", "1"), ("R2", "1")},
    "GND": {("U1", "2"), ("U1", "17"), ("U2", "2"), ("U2", "7"), ("U3", "2"),
            ("C1", "2"), ("C2", "2"), ("C3", "2")},
    "/I2C_SDA": {("U1", "26"), ("U2", "4"), ("U3", "4"), ("R1", "2")},
    "/I2C_SCL": {("U1", "29"), ("U2", "3"), ("U3", "3"), ("R2", "2")},
}
got = {}
unconn = {}
for fp in b.GetFootprints():
    for p in fp.Pads():
        n = p.GetNetname()
        if not n:
            continue
        if n.startswith("unconnected-"):
            unconn.setdefault(n, set()).add((fp.GetReference(), p.GetNumber()))
        else:
            got.setdefault(n, set()).add((fp.GetReference(), p.GetNumber()))
for net, pins in WANT.items():
    chk(got.get(net) == pins, f"net {net}: {len(pins)} pins match schematic")
extra = set(got) - set(WANT)
chk(not extra, f"no unexpected connected nets ({sorted(extra)})")
chk(len(unconn) == 29,
    f"29 unconnected pin nets for all unused U1/U2/U3 pins ({len(unconn)})")
chk(all((fp.GetReference(), p.GetNumber()) not in pins
        for fp in b.GetFootprints() if fp.GetReference() in ("CAM1", "H1", "H2", "H3", "H4")
        for p in fp.Pads() for pins in list(got.values()) + list(unconn.values())),
    "CAM1/H1-H4 pads carry no net")
# specifically no camera or mounting-hole pad has a net
chk(all(not p.GetNetname() for r in ("CAM1", "H1", "H2", "H3", "H4")
        for p in all_fps[r].Pads()),
    "CAM1 and H1-H4 pads have no net assignment")

# --- tracks and vias --------------------------------------------------------
by_net = {}
for t in b.GetTracks():
    if isinstance(t, pcbnew.PCB_VIA):
        by_net.setdefault(t.GetNetname(), []).append(("via", T(t.GetWidth(pcbnew.F_Cu)), T(t.GetDrill())))
    else:
        by_net.setdefault(t.GetNetname(), []).append((t.GetLayerName(), T(t.GetWidth()), 0))
ok_widths = True
routed_nets = {"+3V3", "/I2C_SDA", "/I2C_SCL", "GND"}
chk(set(by_net) <= routed_nets, f"only routed nets have tracks/vias ({sorted(by_net)})")
for net, items in by_net.items():
    if net == "GND":
        continue
    widths = sorted({round(it[1], 3) for it in items if it[0] != "via"})
    vias = sorted({(round(it[1], 3), round(it[2], 3)) for it in items if it[0] == "via"})
    print(f"  route {net:12s} widths={widths} vias={vias}")
    if net == "+3V3":
        ok_widths &= widths == [0.5]
    else:
        ok_widths &= widths == [0.25]
    for v in vias:
        ok_widths &= v == (0.6, 0.3)
chk(ok_widths, "I2C tracks 0.25 mm, +3V3 tracks 0.5 mm, vias 0.6/0.3 mm")
vias = [t for t in b.GetTracks() if isinstance(t, pcbnew.PCB_VIA)]
chk(all(round(T(v.GetWidth(pcbnew.F_Cu)), 3) == 0.6 and round(T(v.GetDrill()), 3) == 0.3 for v in vias),
    f"all {len(vias)} vias 0.6/0.3 mm")

# --- connectivity -----------------------------------------------------------
conn = b.GetConnectivity()
conn.RecalculateRatsnest()
unconn_items = conn.GetUnconnectedCount(False)
chk(unconn_items == 0, f"unconnected items / airwires = {unconn_items}")

# --- zones and rule areas ---------------------------------------------------
gnd_zones = [z for z in b.Zones() if not z.GetIsRuleArea()]
keepouts = [z for z in b.Zones() if z.GetIsRuleArea()]
print("\nZones:")
for z in gnd_zones:
    lay = "F.Cu" if z.GetLayer() == pcbnew.F_Cu else "B.Cu"
    print(f"  pour {z.GetZoneName():8s} {lay} net={z.GetNetname()} "
          f"filled_area={z.CalculateFilledArea() / 1e12:.1f} mm2")
for z in keepouts:
    ls = [name for name, lid in (("F.Cu", pcbnew.F_Cu), ("B.Cu", pcbnew.B_Cu)) if z.IsOnLayer(lid)]
    print(f"  rule {z.GetZoneName():18s} layers={ls} no_pour={z.GetDoNotAllowZoneFills()} "
          f"no_tracks={z.GetDoNotAllowTracks()} no_vias={z.GetDoNotAllowVias()} "
          f"no_pads={z.GetDoNotAllowPads()} no_fp={z.GetDoNotAllowFootprints()}")
chk(len(gnd_zones) == 2 and {z.GetLayer() for z in gnd_zones} == {pcbnew.F_Cu, pcbnew.B_Cu}
    and all(z.GetNetname() == "GND" for z in gnd_zones),
    "GND pours on F.Cu and B.Cu")
ant_keepouts = [z for z in keepouts if z.GetZoneName() == "ANTENNA_KEEPOUT"]
ring_keepouts = {z.GetZoneName(): z for z in keepouts
                 if z.GetZoneName().startswith("CAM_RING_")}
chk(len(keepouts) == 5 and len(ant_keepouts) == 1
    and sorted(ring_keepouts) == ["CAM_RING_H5", "CAM_RING_H6", "CAM_RING_H7", "CAM_RING_H8"],
    f"5 rule areas: ANTENNA_KEEPOUT + CAM_RING_H5..H8 copper-free rings ({sorted(z.GetZoneName() for z in keepouts)})")
ka = ant_keepouts[0] if ant_keepouts else None
if ka is not None:
    chk(ka.GetZoneName() == "ANTENNA_KEEPOUT", f"rule area named ANTENNA_KEEPOUT")
    chk(ka.IsOnLayer(pcbnew.F_Cu) and ka.IsOnLayer(pcbnew.B_Cu),
        "antenna keep-out on F.Cu and B.Cu")
    chk(ka.GetDoNotAllowZoneFills() and ka.GetDoNotAllowTracks()
        and ka.GetDoNotAllowVias() and ka.GetDoNotAllowPads(),
        "antenna keep-out bans pour, tracks, vias and pads")
    bb = ka.GetBoundingBox()
    kbb = (T(bb.GetLeft()), T(bb.GetTop()), T(bb.GetRight()), T(bb.GetBottom()))
    chk(all(abs(g - e) < 0.01 for g, e in zip(kbb, ANT)),
        f"antenna keep-out outline matches layout JSON {ANT} (got {kbb})")

RINGCLR = 2.5
ring_bad = []
for ref, rec in CAM_HOLES.items():
    z = ring_keepouts.get("CAM_RING_" + ref)
    if z is None:
        ring_bad.append((ref, "missing rule area"))
        continue
    if not (z.IsOnLayer(pcbnew.F_Cu) and z.IsOnLayer(pcbnew.B_Cu)):
        ring_bad.append((ref, "not on both copper layers"))
    if not (z.GetDoNotAllowZoneFills() and z.GetDoNotAllowTracks() and z.GetDoNotAllowVias()):
        ring_bad.append((ref, "does not ban pour/tracks/vias"))
    outline = z.Outline()
    if outline.OutlineCount() != 1:
        ring_bad.append((ref, f"outline count {outline.OutlineCount()}"))
        continue
    chain = outline.COutline(0)
    pts = [(T(chain.CPoint(i).x), T(chain.CPoint(i).y)) for i in range(chain.PointCount())]
    hx, hy = rec["origin"]
    radii = [math.hypot(px - hx, py - hy) for px, py in pts]
    min_edge = min(seg_dist(hx, hy, pts[i][0], pts[i][1], pts[(i + 1) % len(pts)][0], pts[(i + 1) % len(pts)][1])
                   for i in range(len(pts))) if len(pts) >= 3 else 0.0
    if min_edge < RINGCLR - 1e-6:
        ring_bad.append((ref, f"rule area only encloses r={min_edge:.3f} mm"))
    if max(radii) > RINGCLR + 0.25:
        ring_bad.append((ref, f"rule area circumradius {max(radii):.3f} mm too large"))
    print(f"  {ref} ring rule area: {len(pts)}-gon min edge distance={min_edge:.4f} mm, "
          f"vertex radius {min(radii):.4f}..{max(radii):.4f} mm")
chk(not ring_bad,
    f"CAM_RING_H5..H8 rule areas enclose >= {RINGCLR} mm radius around each camera hole on F.Cu+B.Cu "
    f"and ban pour/tracks/vias ({ring_bad})")

gnd_area_ok = all(z.CalculateFilledArea() > 0 for z in gnd_zones)
chk(gnd_area_ok, "GND pours have filled copper on both layers")


def filled_at(x, y):
    p = pcbnew.VECTOR2I(pcbnew.FromMM(x), pcbnew.FromMM(y))
    return any(z.HitTestFilledArea(z.GetLayer(), p) for z in gnd_zones)


for (sx, sy) in ((41, 12), (45, 36), (38, 20), (42, 30)):
    chk(not filled_at(sx, sy), f"no GND pour inside antenna keep-out at ({sx},{sy})")
chk(not filled_at(38, 20) and not filled_at(44, 20) and not filled_at(44, 36),
    "antenna keep-out is copper-free at multiple sample points")
chk(filled_at(20, 44) and filled_at(10, 42) and filled_at(60, 46),
    "GND pour present in open board areas (20,44), (10,42), (60,46)")
# GND pour under the camera zone is acceptable; check it is present around it
chk(filled_at(30, 20) or filled_at(30, 18),
    "GND pour exists under the camera zone (allowed)")

# --- camera H5-H8 galvanic isolation: >=2.5 mm copper-free around each hole --
# Camera screw heads (dia 3.8/radius 1.9) and standoffs (dia 4.0/radius 2.0):
# no copper of any kind (pour, tracks, vias, copper pads) within 2.5 mm of each
# H5-H8 centre on F.Cu and B.Cu (holes themselves are 2.2 mm NPTH).
def pour_dist(layer, x, y):
    p = pcbnew.VECTOR2I(pcbnew.FromMM(x), pcbnew.FromMM(y))
    best = 1e9
    for z in gnd_zones:
        if z.GetLayer() != layer:
            continue
        fps = z.GetFilledPolysList(layer)
        if fps.Contains(p):
            return 0.0
        for oi in range(fps.OutlineCount()):
            chain = fps.COutline(oi)
            n = chain.PointCount()
            pts = [(T(chain.CPoint(i).x), T(chain.CPoint(i).y)) for i in range(n)]
            for i in range(n):
                d = seg_dist(x, y, pts[i][0], pts[i][1],
                             pts[(i + 1) % n][0], pts[(i + 1) % n][1])
                if d < best:
                    best = d
    return best


ring_copper_bad = []
ring_clearance = {}
for ref, rec in CAM_HOLES.items():
    hx, hy = rec["origin"]
    for layer, lname in ((pcbnew.F_Cu, "F.Cu"), (pcbnew.B_Cu, "B.Cu")):
        min_d = pour_dist(layer, hx, hy)
        for t in b.GetTracks():
            if isinstance(t, pcbnew.PCB_VIA):
                d = math.hypot(T(t.GetPosition().x) - hx, T(t.GetPosition().y) - hy) \
                    - T(t.GetWidth(pcbnew.F_Cu)) / 2
                if d < RINGCLR - 1e-6:
                    ring_copper_bad.append((ref, lname, "via", t.GetNetname(), round(d, 3)))
                min_d = min(min_d, d)
                continue
            if t.GetLayer() != layer:
                continue
            d = seg_dist(hx, hy, T(t.GetStart().x), T(t.GetStart().y),
                         T(t.GetEnd().x), T(t.GetEnd().y)) - T(t.GetWidth()) / 2
            if d < RINGCLR - 1e-6:
                ring_copper_bad.append((ref, lname, "track", t.GetNetname(), round(d, 3)))
            min_d = min(min_d, d)
        for fp in b.GetFootprints():
            for p in fp.Pads():
                if p.GetAttribute() == pcbnew.PAD_ATTRIB_NPTH:
                    continue
                bb = p.GetBoundingBox()
                dx = max(T(bb.GetLeft()) - hx, 0.0, hx - T(bb.GetRight()))
                dy = max(T(bb.GetTop()) - hy, 0.0, hy - T(bb.GetBottom()))
                d = math.hypot(dx, dy)
                if d < RINGCLR - 1e-6:
                    ring_copper_bad.append((ref, lname, f"pad {fp.GetReference()}.{p.GetNumber()}",
                                            p.GetNetname(), round(d, 3)))
                min_d = min(min_d, d)
        ring_clearance[(ref, lname)] = min_d
    print(f"  {ref} camera ring copper-free radius: F.Cu min={ring_clearance[(ref, 'F.Cu')]:.4f} mm, "
          f"B.Cu min={ring_clearance[(ref, 'B.Cu')]:.4f} mm (required >= {RINGCLR} mm)")
chk(not ring_copper_bad,
    f"H5-H8 camera rings: no copper (pour/tracks/vias/copper pads) within {RINGCLR} mm on either layer "
    f"({ring_copper_bad[:8]})")
chk(all(v >= RINGCLR - 1e-6 for v in ring_clearance.values()),
    f"H5-H8 measured minimum copper clearance >= {RINGCLR} mm "
    f"(min={min(ring_clearance.values()):.4f} mm across 8 hole-layer rings)")

# --- copper in antenna keep-out and pads in it ------------------------------
ant_bad = []
for t in b.GetTracks():
    if isinstance(t, pcbnew.PCB_VIA):
        x, y = T(t.GetPosition().x), T(t.GetPosition().y)
        if inside(x, y, ANT):
            ant_bad.append(("via", t.GetNetname(), round(x, 2), round(y, 2)))
        continue
    x1, y1, x2, y2 = T(t.GetStart().x), T(t.GetStart().y), T(t.GetEnd().x), T(t.GetEnd().y)
    pts = [(x1 + (x2 - x1) * k / 100, y1 + (y2 - y1) * k / 100) for k in range(101)]
    if any(inside(x, y, ANT) for x, y in pts):
        ant_bad.append((t.GetLayerName(), t.GetNetname(),
                        (round(x1, 2), round(y1, 2)), (round(x2, 2), round(y2, 2))))
chk(not ant_bad, f"no tracks or vias inside antenna keep-out ({ant_bad})")

ant_pads = []
ant_fps = set()
for fp in b.GetFootprints():
    for p in fp.Pads():
        bb = p.GetBoundingBox()
        pb = (T(bb.GetLeft()), T(bb.GetTop()), T(bb.GetRight()), T(bb.GetBottom()))
        if bbox_overlap(pb, ANT):
            ant_pads.append((fp.GetReference(), p.GetNumber(), pb))
            ant_fps.add(fp.GetReference())
chk(not ant_pads, f"no footprints' pads inside antenna keep-out ({ant_pads})")
overlap_fps = []
for ref in all_fps:
    cy = cys[ref][0]
    if cy is not None and cy[0] < ANT[2] and ANT[0] < cy[2] and cy[1] < ANT[3] and ANT[1] < cy[3]:
        overlap_fps.append(ref)
chk(overlap_fps == ["U1"],
    f"only U1's courtyard overlaps the keep-out (the module antenna sets the zone): {overlap_fps}")

# --- copper clearance around all mounting holes H1-H8 -----------------------
def seg_dist(px, py, x1, y1, x2, y2):
    dx, dy = x2 - x1, y2 - y1
    n2 = dx * dx + dy * dy
    t = 0.0 if n2 == 0 else max(0.0, min(1.0, ((px - x1) * dx + (py - y1) * dy) / n2))
    return math.hypot(px - (x1 + t * dx), py - (y1 + t * dy))


ALL_HOLES = [(h["ref"], h["origin"], h["drill"]) for h in MH] + \
            [(h["ref"], h["origin"], h["drill"]) for h in CAM_HOLES.values()]
HOLECLR = 0.25
copper_hits = []
for ref, (x, y), drill in ALL_HOLES:
    reach = drill / 2 + HOLECLR
    for t in b.GetTracks():
        if isinstance(t, pcbnew.PCB_VIA):
            d = math.hypot(T(t.GetPosition().x) - x, T(t.GetPosition().y) - y) \
                - T(t.GetWidth(pcbnew.F_Cu)) / 2
            if d < reach:
                copper_hits.append((ref, "via", t.GetNetname(), round(d, 3)))
            continue
        d = seg_dist(x, y, T(t.GetStart().x), T(t.GetStart().y),
                     T(t.GetEnd().x), T(t.GetEnd().y)) - T(t.GetWidth()) / 2
        if d < reach:
            copper_hits.append((ref, "track", t.GetNetname(), round(d, 3)))
    for fp in b.GetFootprints():
        for p in fp.Pads():
            if p.GetAttribute() == pcbnew.PAD_ATTRIB_NPTH:
                continue
            bb = p.GetBoundingBox()
            dx = max(T(bb.GetLeft()) - x, 0.0, x - T(bb.GetRight()))
            dy = max(T(bb.GetTop()) - y, 0.0, y - T(bb.GetBottom()))
            # use the pad distance (circle approx via bbox is conservative)
            d = math.hypot(dx, dy)
            if d < reach:
                copper_hits.append((ref, f"pad {fp.GetReference()}.{p.GetNumber()}",
                                    p.GetNetname(), round(d, 3)))
    if filled_at(x, y):
        copper_hits.append((ref, "pour", "", 0.0))
    for frac in (0.5, 0.8, 0.98):
        for k in range(16):
            a = k * math.pi / 8
            if filled_at(x + reach * frac * math.cos(a), y + reach * frac * math.sin(a)):
                copper_hits.append((ref, "pour", "", round(reach * frac, 3)))
chk(not copper_hits,
    f"no copper (tracks/vias/pads/pour) inside H1-H8 holes or their {HOLECLR} mm clearance "
    f"({copper_hits[:8]})")

# --- copper to board edge ---------------------------------------------------
ECLR = 0.3
edge_bad = []
for t in b.GetTracks():
    if isinstance(t, pcbnew.PCB_VIA):
        x, y = T(t.GetPosition().x), T(t.GetPosition().y)
        rr = T(t.GetWidth(pcbnew.F_Cu)) / 2
        m = min(x, 96 - x, y, 48 - y) - rr
        if m < ECLR - 1e-6:
            edge_bad.append(("via", t.GetNetname(), round(m, 3)))
        continue
    x1, y1, x2, y2 = T(t.GetStart().x), T(t.GetStart().y), T(t.GetEnd().x), T(t.GetEnd().y)
    rr = T(t.GetWidth()) / 2
    m = min(x1, x2, 96 - x1, 96 - x2, y1, y2, 48 - y1, 48 - y2) - rr
    if m < ECLR - 1e-6:
        edge_bad.append(("track", t.GetNetname(), round(m, 3)))
for fp in b.GetFootprints():
    for p in fp.Pads():
        if p.GetAttribute() == pcbnew.PAD_ATTRIB_NPTH:
            continue
        bb = p.GetBoundingBox()
        m = min(T(bb.GetLeft()), 96 - T(bb.GetRight()),
                T(bb.GetTop()), 48 - T(bb.GetBottom()))
        if m < ECLR - 1e-6:
            edge_bad.append((f"{fp.GetReference()}.{p.GetNumber()}", "pad", round(m, 3)))
chk(not edge_bad, f"copper-to-board-edge clearance >= {ECLR} mm ({edge_bad[:8]})")

# GND pour copper-to-board-edge clearance (all filled polygon vertices)
pour_edge_bad = []
pour_edge_min = 1e9
for z in gnd_zones:
    fps = z.GetFilledPolysList(z.GetLayer())
    for oi in range(fps.OutlineCount()):
        chain = fps.COutline(oi)
        for i in range(chain.PointCount()):
            pt = chain.CPoint(i)
            x, y = T(pt.x), T(pt.y)
            m = min(x, 96 - x, y, 48 - y)
            pour_edge_min = min(pour_edge_min, m)
            if m < ECLR - 1e-6:
                pour_edge_bad.append((z.GetZoneName(), round(x, 3), round(y, 3), round(m, 3)))
print(f"  min filled GND pour to board edge = {pour_edge_min:.4f} mm (required >= {ECLR} mm)")
chk(not pour_edge_bad,
    f"GND pour copper-to-board-edge clearance >= {ECLR} mm ({pour_edge_bad[:8]})")

print("\nDone; failures:", len(fails))
sys.exit(1 if fails else 0)
