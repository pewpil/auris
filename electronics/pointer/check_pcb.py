#!/usr/bin/env python3
"""Pre-fab checks for pointer.kicad_pcb using the KiCad pcbnew Python API.

Run from any directory:

    python3 electronics/pointer/check_pcb.py

The checks cover board outline, copper stack, placement zones and courtyards,
placement against the canonical handheld layout, U1 physical 30-pin pinout
against the verified DevKit V1 board view (all 30 pad coordinates, nets and
silkscreen labels, anchored to U1's Fab body/USB end and courtyard), net
membership, track/via sizes, connectivity, GND pours, rule areas, and copper
inside the blue ToF zone and antenna keep-out. Exits non-zero on any failed
check.
"""
import json
import math
import os
import sys

import pcbnew

PROJ = os.path.dirname(os.path.abspath(__file__))
PCB = os.path.join(PROJ, "pointer.kicad_pcb")
LAYOUT = os.path.join(PROJ, "handheld", "handheld-layout.json")
T = pcbnew.ToMM
b = pcbnew.LoadBoard(PCB)
fails = []

U3_NETS = {"+3V3", "GND", "/I2C_SCL", "/I2C_SDA", "/TOF_XSHUT"}
U3_PAD_NETS = {"1": "+3V3", "2": "GND", "3": "/I2C_SCL", "4": "/I2C_SDA", "5": "/TOF_XSHUT"}


def chk(cond, msg):
    print(("PASS " if cond else "FAIL ") + msg)
    if not cond:
        fails.append(msg)


def inside(x, y, r):
    return r[0] <= x <= r[2] and r[1] <= y <= r[3]


# --- canonical handheld layout ---------------------------------------------
layout = None
if not os.path.isfile(LAYOUT):
    chk(False, f"handheld layout JSON present ({LAYOUT})")
else:
    try:
        with open(LAYOUT) as f:
            layout = json.load(f)
    except (OSError, ValueError) as exc:
        chk(False, f"handheld layout JSON readable and valid: {exc}")
if layout is None:
    print("Done; failures:", len(fails))
    sys.exit(1)

# Mechanical mounting holes are NPTH footprints, not electrical components:
# they are excluded from the component zone/placement rules but checked below.
MECH = {h["ref"] for h in layout.get("mounting_holes", [])}

# The zone bounds are canonical geometry: read them, never hard-code them.
_z = layout["zones"]
RED = (_z["red"]["x1"], _z["red"]["y1"], _z["red"]["x2"], _z["red"]["y2"])
BLUE = (_z["tof_blue"]["x1"], _z["tof_blue"]["y1"], _z["tof_blue"]["x2"], _z["tof_blue"]["y2"])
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
chk(abs(w - 160) < 1e-6 and abs(h - 55) < 1e-6 and abs(min(xs)) < 1e-6 and abs(min(ys)) < 1e-6,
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
    return (min(cxs), min(cys), max(cxs), max(cys))


cys = {}
print("\nFootprints:")
for fp in sorted(b.GetFootprints(), key=lambda f: f.GetReference()):
    ref = fp.GetReference()
    side = "B" if fp.GetLayer() == pcbnew.B_Cu else "F"
    cy = courtyard(fp)
    cys[ref] = (cy, side)
    print(f"  {ref:4s} {side} courtyard=({cy[0]:.2f},{cy[1]:.2f})-({cy[2]:.2f},{cy[3]:.2f})"
          f" dnp={fp.IsDNP()} value={fp.GetValue()}")

u3cy, u3side = cys["U3"]
chk(u3side == "B", "U3 (CJMCU-531 ToF) on B.Cu")
chk(u3cy[0] >= BLUE[0] and u3cy[1] >= BLUE[1] and u3cy[2] <= BLUE[2] and u3cy[3] <= BLUE[3],
    f"U3 courtyard inside blue ToF zone (10..36, 18..36): "
    f"({u3cy[0]:.2f},{u3cy[1]:.2f})-({u3cy[2]:.2f},{u3cy[3]:.2f})")

c2cy, c2side = cys["C2"]
chk(c2side == "F", "C2 (ToF decoupling) on F.Cu")
chk(c2cy[0] >= RED[0] and c2cy[1] >= RED[1] and c2cy[2] <= RED[2] and c2cy[3] <= RED[3],
    f"C2 courtyard inside red zone (38..157, 2..53): "
    f"({c2cy[0]:.2f},{c2cy[1]:.2f})-({c2cy[2]:.2f},{c2cy[3]:.2f})")

bad_zone = []
for ref, (cy, side) in cys.items():
    if ref == "U3" or ref in MECH:
        continue
    inside_red = cy[0] >= RED[0] and cy[1] >= RED[1] and cy[2] <= RED[2] and cy[3] <= RED[3]
    if not (side == "F" and inside_red):
        bad_zone.append((ref, side, cy))
chk(not bad_zone, f"all non-ToF footprints on F.Cu with courtyards inside red zone ({bad_zone})")

ov = []
refs = list(cys)
for i in range(len(refs)):
    for j in range(i + 1, len(refs)):
        (a, sa), (bcy, sb) = cys[refs[i]], cys[refs[j]]
        if sa != sb:
            continue
        if a[0] < bcy[2] and bcy[0] < a[2] and a[1] < bcy[3] and bcy[1] < a[3]:
            ov.append((refs[i], refs[j]))
chk(not ov, f"no same-side courtyard overlaps ({ov})")

# --- U1 physical 30-pin DevKit V1 pinout ------------------------------------
# Independent of layout JSON/schematic: anchored to U1's Fab body rect, +X USB
# feature and courtyard, and the verified physical 30-pin pinout (antenna end
# -X, USB end +X, component-side view). Pad numbers and nets unchanged.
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
U1_NETS = {16: "+3V3", 2: "GND", 17: "GND", 26: "/I2C_SDA", 29: "/I2C_SCL",
           6: "/TOF_XSHUT", 24: "/BUTTON"}

fps = {fp.GetReference(): fp for fp in b.GetFootprints()}
u1 = fps["U1"]
u1x, u1y = T(u1.GetPosition().x), T(u1.GetPosition().y)
u1_side = "B" if u1.GetLayer() == pcbnew.B_Cu else "F"
u1_rot = u1.GetOrientationDegrees() % 360
chk(u1_side == "F" and abs(u1_rot) < 1e-6,
    f"U1 on F.Cu, rotation 0 deg (got {u1_side}, {u1_rot})")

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
u1cy = cys["U1"][0]
u1_anchor_ok = (
    fab_body is not None and fab_usb is not None
    and abs((fab_body[0] + fab_body[2]) / 2 - u1x) < 0.05
    and abs((fab_body[1] + fab_body[3]) / 2 - u1y) < 0.05
    and fab_usb[0] > u1x + 25.5 and fab_usb[2] < u1x + 28.5
    and abs((fab_usb[1] + fab_usb[3]) / 2 - u1y) < 0.05
    and abs(u1cy[0] - (u1x - 26.275)) < 0.05
    and abs(u1cy[2] - (u1x + 26.275)) < 0.05
    and abs(u1cy[1] - (u1y - 14.775)) < 0.05
    and abs(u1cy[3] - (u1y + 14.775)) < 0.05
)
chk(u1_anchor_ok,
    f"U1 Fab body/USB feature/courtyard anchor: body 52x29 centered at origin, "
    f"USB feature at +X end, courtyard +/-26.275 x +/-14.775 (body={fab_body}, usb={fab_usb})")

# F.Cu: top row (-Y) pads 30..16 left->right, bottom row (+Y) pads 15..1.
u1_expected = {}
for p in range(16, 31):
    u1_expected[p] = (u1x - 17.78 + (30 - p) * 2.54, u1y - 11.43)
for p in range(1, 16):
    u1_expected[p] = (u1x - 17.78 + (15 - p) * 2.54, u1y + 11.43)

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
    f"(F.Cu top row y={u1y-11.43:.2f} pads 30..16, bottom row y={u1y+11.43:.2f} pads 15..1) ({u1_pos_bad[:6]})")
chk(not u1_net_bad,
    f"U1 physical pinout: pad nets match physical row mapping (16=+3V3, 2/17=GND, 26=SDA, 29=SCL, "
    f"6=TOF_XSHUT, 24=BUTTON; rest unconnected) ({u1_net_bad[:6]})")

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

# --- placement against the canonical handheld layout ------------------------
if layout is not None:
    fps = {fp.GetReference(): fp for fp in b.GetFootprints()}
    bad_pos = []
    bad_dnp = []
    for comp in layout["components"]:
        fp = fps.get(comp["ref"])
        if fp is None:
            bad_pos.append((comp["ref"], "missing"))
            continue
        pos = fp.GetPosition()
        dx = abs(T(pos.x) - comp["origin"][0])
        dy = abs(T(pos.y) - comp["origin"][1])
        side = "B" if fp.GetLayer() == pcbnew.B_Cu else "F"
        rot = fp.GetOrientationDegrees() % 360
        if dx > 0.01 or dy > 0.01 or side != comp["side"] or abs(rot - comp["rotation_deg"]) > 0.01:
            bad_pos.append((comp["ref"], round(dx, 3), round(dy, 3), side, rot))
        if fp.IsDNP() != comp["dnp"]:
            bad_dnp.append((comp["ref"], fp.IsDNP(), comp["dnp"]))
    chk(not bad_pos, f"placement (origin, side, rotation) matches handheld-layout.json ({bad_pos})")
    chk(not bad_dnp, f"DNP flags match handheld-layout.json ({bad_dnp})")
    chk(set(fps) == {c["ref"] for c in layout["components"]} | MECH,
        f"footprint set matches handheld-layout.json components + mounting holes "
        f"({sorted(set(fps) ^ ({c['ref'] for c in layout['components']} | MECH))})")
    bo = layout["board"]["outline"]
    chk(abs(w - bo["width"]) < 1e-6 and abs(h - bo["height"]) < 1e-6,
        f"outline matches handheld-layout.json ({bo['width']} x {bo['height']} mm)")

# --- mounting holes (mechanical NPTH, from handheld-layout.json) ------------
MH = layout.get("mounting_holes", [])
BO = layout["board"]["outline"]
chk(len(MH) == 4 and {h["ref"] for h in MH} == {"H1", "H2", "H3", "H4"},
    f"handheld-layout.json records exactly H1-H4 ({[h.get('ref') for h in MH]})")
bad_hole = []
for h in MH:
    ref, (x, y), r = h["ref"], h["origin"], h["drill"] / 2
    fp = fps.get(ref)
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
        bad_hole.append((ref, f"pad attribute {p.GetAttribute()} is not NPTH"))
    if abs(T(p.GetDrillSize().x) - h["drill"]) > 1e-3 or abs(T(p.GetDrillSize().y) - h["drill"]) > 1e-3:
        bad_hole.append((ref, f"drill {T(p.GetDrillSize().x):.3f}x{T(p.GetDrillSize().y):.3f} != {h['drill']}"))
    if abs(T(p.GetSize().x) - h["drill"]) > 1e-3 or abs(T(p.GetSize().y) - h["drill"]) > 1e-3:
        bad_hole.append((ref, f"pad copper size {T(p.GetSize().x):.3f}x{T(p.GetSize().y):.3f} != drill (NPTH has no copper)"))
    if p.GetNetCode() != 0 or p.GetNetname():
        bad_hole.append((ref, f"pad carries net {p.GetNetname()!r}"))
    if h["type"] != "NPTH":
        bad_hole.append((ref, f"JSON type {h['type']!r} != 'NPTH'"))
    if not (r <= px <= BO["width"] - r and r <= py <= BO["height"] - r):
        bad_hole.append((ref, f"hole not inside the board edge: ({px},{py}) r={r}"))
chk(not bad_hole,
    f"mounting holes: 4x NPTH Ø{MH[0]['drill'] if MH else 2.8} mm, no net, exact recorded positions, inside the board ({bad_hole})")

# --- net assignment ---------------------------------------------------------
WANT = {
    "+3V3": {("U1", "16"), ("U2", "1"), ("U3", "1"), ("U4", "1"), ("R1", "1"), ("R2", "1"),
             ("C1", "1"), ("C2", "1"), ("C3", "1"), ("C4", "1")},
    "GND": {("U1", "2"), ("U1", "17"), ("U2", "2"), ("U2", "7"), ("U3", "2"), ("U4", "2"),
            ("SW1", "3"), ("SW1", "4"), ("C1", "2"), ("C2", "2"), ("C3", "2"), ("C4", "2")},
    "/I2C_SDA": {("U1", "26"), ("U2", "4"), ("U3", "4"), ("U4", "4"), ("R1", "2")},
    "/I2C_SCL": {("U1", "29"), ("U2", "3"), ("U3", "3"), ("U4", "3"), ("R2", "2")},
    "/TOF_XSHUT": {("U1", "6"), ("U3", "5")},
    "/BUTTON": {("U1", "24"), ("SW1", "1"), ("SW1", "2")},
}
got = {}
for fp in b.GetFootprints():
    for p in fp.Pads():
        n = p.GetNetname()
        if n and not n.startswith("unconnected-"):
            got.setdefault(n, set()).add((fp.GetReference(), p.GetNumber()))
for net, pins in WANT.items():
    chk(got.get(net) == pins, f"net {net}: {len(pins)} pins match schematic")
extra = set(got) - set(WANT)
chk(not extra, f"no unexpected connected nets ({sorted(extra)})")

# --- tracks and vias --------------------------------------------------------
by_net = {}
for t in b.GetTracks():
    if isinstance(t, pcbnew.PCB_VIA):
        by_net.setdefault(t.GetNetname(), []).append(("via", T(t.GetWidth(pcbnew.F_Cu)), T(t.GetDrill())))
    else:
        by_net.setdefault(t.GetNetname(), []).append((t.GetLayerName(), T(t.GetWidth()), 0))
ok_widths = True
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
chk(ok_widths, "signal tracks 0.25 mm, +3V3 0.5 mm, vias 0.6/0.3 mm")
vias = [t for t in b.GetTracks() if isinstance(t, pcbnew.PCB_VIA)]
chk(all(round(T(v.GetWidth(pcbnew.F_Cu)), 3) == 0.6 and round(T(v.GetDrill()), 3) == 0.3 for v in vias),
    f"all {len(vias)} vias 0.6/0.3 mm")

# --- connectivity -----------------------------------------------------------
conn = b.GetConnectivity()
conn.RecalculateRatsnest()
unconn = conn.GetUnconnectedCount(False)
chk(unconn == 0, f"unconnected items / airwires = {unconn}")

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
          f"no_pads={z.GetDoNotAllowPads()}")
chk(len(gnd_zones) == 2 and {z.GetLayer() for z in gnd_zones} == {pcbnew.F_Cu, pcbnew.B_Cu},
    "GND pours on F.Cu and B.Cu")
chk(len(keepouts) == 2 and all(
        z.IsOnLayer(pcbnew.F_Cu) and z.IsOnLayer(pcbnew.B_Cu) and z.GetDoNotAllowZoneFills()
        and not z.GetDoNotAllowTracks() and not z.GetDoNotAllowVias() and not z.GetDoNotAllowPads()
        for z in keepouts),
    "2 rule areas (blue zone + antenna): pour banned, tracks/vias/pads allowed")

# rule-area outlines must be exactly the JSON zone boxes
rule_by_name = {z.GetZoneName(): z for z in keepouts}
for name, box in (("TOF_ZONE_KEEPOUT", BLUE), ("ANTENNA_KEEPOUT", ANT)):
    z = rule_by_name.get(name)
    if z is None:
        chk(False, f"rule area {name} present")
        continue
    bb = z.GetBoundingBox()
    got = (T(bb.GetLeft()), T(bb.GetTop()), T(bb.GetRight()), T(bb.GetBottom()))
    chk(all(abs(g - e) < 0.01 for g, e in zip(got, box)),
        f"rule area {name} outline matches handheld-layout.json {box} (got {got})")


def filled_at(x, y):
    p = pcbnew.VECTOR2I(pcbnew.FromMM(x), pcbnew.FromMM(y))
    return any(z.HitTestFilledArea(z.GetLayer(), p) for z in gnd_zones)


chk(not filled_at(14, 22) and not filled_at(32, 32), "no GND pour inside blue ToF zone (samples)")
chk(not filled_at(105, 35), "no GND pour inside antenna keep-out (sample)")
chk(filled_at(80, 8) and filled_at(80, 45) and filled_at(140, 52),
    "GND pour present in open board areas")

# --- copper around the mounting holes ---------------------------------------
def seg_dist(px, py, x1, y1, x2, y2):
    dx, dy = x2 - x1, y2 - y1
    n2 = dx * dx + dy * dy
    t = 0.0 if n2 == 0 else max(0.0, min(1.0, ((px - x1) * dx + (py - y1) * dy) / n2))
    return math.hypot(px - (x1 + t * dx), py - (y1 + t * dy))


HOLECLR = 0.25  # hole clearance
copper_hits = []
for h in MH:
    x, y = h["origin"]
    reach = h["drill"] / 2 + HOLECLR
    for t in b.GetTracks():
        if isinstance(t, pcbnew.PCB_VIA):
            d = math.hypot(T(t.GetPosition().x) - x, T(t.GetPosition().y) - y) \
                - T(t.GetWidth(pcbnew.F_Cu)) / 2
            if d < reach:
                copper_hits.append((h["ref"], "via", t.GetNetname(), round(d, 3)))
            continue
        d = seg_dist(x, y, T(t.GetStart().x), T(t.GetStart().y),
                     T(t.GetEnd().x), T(t.GetEnd().y)) - T(t.GetWidth()) / 2
        if d < reach:
            copper_hits.append((h["ref"], "track", t.GetNetname(), round(d, 3)))
    for fp in b.GetFootprints():
        if fp.GetReference() == h["ref"]:
            continue
        for p in fp.Pads():
            bb = p.GetBoundingBox()
            dx = max(T(bb.GetLeft()) - x, 0.0, x - T(bb.GetRight()))
            dy = max(T(bb.GetTop()) - y, 0.0, y - T(bb.GetBottom()))
            d = math.hypot(dx, dy)
            if d < reach:
                copper_hits.append((h["ref"], f"pad {fp.GetReference()}.{p.GetNumber()}",
                                    p.GetNetname(), round(d, 3)))
    if filled_at(x, y):
        copper_hits.append((h["ref"], "pour", "", 0.0))
    for frac in (0.5, 0.8, 0.98):
        for k in range(16):
            a = k * math.pi / 8
            if filled_at(x + reach * frac * math.cos(a), y + reach * frac * math.sin(a)):
                copper_hits.append((h["ref"], "pour", "", round(reach * frac, 3)))
chk(not copper_hits,
    f"no copper (tracks/vias/pads/pour) inside the mounting holes or their {HOLECLR} mm clearance ({copper_hits})")

# --- copper inside blue zone and antenna keep-out ---------------------------
u3 = next(fp for fp in b.GetFootprints() if fp.GetReference() == "U3")
u3_pads = [(T(p.GetPosition().x), T(p.GetPosition().y), p.GetNetname()) for p in u3.Pads()]

blue_tracks, ant_copper, blue_vias = [], [], []
for t in b.GetTracks():
    if isinstance(t, pcbnew.PCB_VIA):
        x, y = T(t.GetPosition().x), T(t.GetPosition().y)
        if inside(x, y, BLUE):
            blue_vias.append((t.GetNetname(), round(x, 2), round(y, 2)))
        if inside(x, y, ANT):
            ant_copper.append(("via", t.GetNetname(), round(x, 2), round(y, 2)))
        continue
    x1, y1, x2, y2 = T(t.GetStart().x), T(t.GetStart().y), T(t.GetEnd().x), T(t.GetEnd().y)
    pts = [(x1 + (x2 - x1) * k / 100, y1 + (y2 - y1) * k / 100) for k in range(101)]
    if any(inside(x, y, BLUE) for x, y in pts):
        blue_tracks.append((t.GetLayerName(), t.GetNetname(), (round(x1, 2), round(y1, 2)),
                            (round(x2, 2), round(y2, 2))))
    if any(inside(x, y, ANT) for x, y in pts):
        ant_copper.append((t.GetLayerName(), t.GetNetname(), (round(x1, 2), round(y1, 2)),
                           (round(x2, 2), round(y2, 2))))

print("\nCopper inside blue zone (tracks/vias; U3 pads excluded):")
for it in blue_tracks:
    print("  ", it)
bad_blue = []
for layer, net, a, e in blue_tracks:
    touches_pad = any(
        net == pn and (abs(a[0] - px) < 0.05 and abs(a[1] - py) < 0.05
                       or abs(e[0] - px) < 0.05 and abs(e[1] - py) < 0.05)
        for px, py, pn in u3_pads)
    if layer != "B.Cu" or net not in U3_NETS or not touches_pad:
        bad_blue.append((layer, net, a, e))
chk(not blue_vias, f"no vias inside blue ToF zone ({blue_vias})")
chk(not bad_blue, f"blue zone tracks only B.Cu U3-pad stubs ({bad_blue})")

# U3 pads must be the only pads inside the blue zone
bad_pads = []
for fp in b.GetFootprints():
    for p in fp.Pads():
        x, y = T(p.GetPosition().x), T(p.GetPosition().y)
        if inside(x, y, BLUE) and fp.GetReference() != "U3":
            bad_pads.append((fp.GetReference(), p.GetNumber(), round(x, 2), round(y, 2)))
chk(not bad_pads, f"no non-U3 pads inside blue ToF zone ({bad_pads})")

# U3 pads must carry their expected nets
u3_net_ok = all(
    (pnum, pnet) in [(p.GetNumber(), p.GetNetname()) for p in u3.Pads()]
    for pnum, pnet in U3_PAD_NETS.items())
chk(u3_net_ok, "U3 pads 1..5 carry +3V3, GND, SCL, SDA, XSHUT")

print("Copper inside antenna keep-out:")
for it in ant_copper:
    print("  ", it)
chk(not ant_copper, "no tracks/vias in antenna keep-out")

print("Done; failures:", len(fails))
sys.exit(1 if fails else 0)
