#!/usr/bin/env python3
"""Pre-fab checks for pointer.kicad_pcb using the KiCad pcbnew Python API.

Run from any directory:

    python3 electronics/pointer/check_pcb.py

The checks cover board outline, copper stack, placement zones and courtyards,
net membership, track/via sizes, connectivity, GND pours, rule areas, and
copper inside the blue ToF zone and antenna keep-out. Exits non-zero on any
failed check.
"""
import os
import sys

import pcbnew

PROJ = os.path.dirname(os.path.abspath(__file__))
PCB = os.path.join(PROJ, "pointer.kicad_pcb")
T = pcbnew.ToMM
b = pcbnew.LoadBoard(PCB)
fails = []

RED = (86.0, 2.0, 305.0, 87.0)
BLUE = (43.0, 30.0, 76.0, 59.0)
ANT = (245.0, 8.0, 254.5, 36.0)
U3_NETS = {"+3V3", "GND", "/I2C_SCL", "/I2C_SDA", "/TOF_XSHUT"}
U3_PAD_NETS = {"1": "+3V3", "2": "GND", "3": "/I2C_SCL", "4": "/I2C_SDA", "5": "/TOF_XSHUT"}


def chk(cond, msg):
    print(("PASS " if cond else "FAIL ") + msg)
    if not cond:
        fails.append(msg)


def inside(x, y, r):
    return r[0] <= x <= r[2] and r[1] <= y <= r[3]


# --- outline and stack ------------------------------------------------------
xs, ys = [], []
for d in b.GetDrawings():
    if d.GetLayer() == pcbnew.Edge_Cuts and isinstance(d, pcbnew.PCB_SHAPE):
        for p in (d.GetStart(), d.GetEnd()):
            xs.append(T(p.x))
            ys.append(T(p.y))
w, h = max(xs) - min(xs), max(ys) - min(ys)
chk(abs(w - 313) < 1e-6 and abs(h - 89) < 1e-6 and abs(min(xs)) < 1e-6 and abs(min(ys)) < 1e-6,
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
    f"U3 courtyard inside blue ToF zone (43..76, 30..59): "
    f"({u3cy[0]:.2f},{u3cy[1]:.2f})-({u3cy[2]:.2f},{u3cy[3]:.2f})")

c2cy, c2side = cys["C2"]
chk(c2side == "F", "C2 (ToF decoupling) on F.Cu")
chk(c2cy[0] >= RED[0] and c2cy[1] >= RED[1] and c2cy[2] <= RED[2] and c2cy[3] <= RED[3],
    f"C2 courtyard inside red zone (86..305, 2..87): "
    f"({c2cy[0]:.2f},{c2cy[1]:.2f})-({c2cy[2]:.2f},{c2cy[3]:.2f})")

bad_zone = []
for ref, (cy, side) in cys.items():
    if ref == "U3":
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


def filled_at(x, y):
    p = pcbnew.VECTOR2I(pcbnew.FromMM(x), pcbnew.FromMM(y))
    return any(z.HitTestFilledArea(z.GetLayer(), p) for z in gnd_zones)


chk(not filled_at(59.5, 35) and not filled_at(48, 55), "no GND pour inside blue ToF zone (samples)")
chk(not filled_at(250, 20), "no GND pour inside antenna keep-out (sample)")
chk(filled_at(150, 45) and filled_at(200, 75) and filled_at(150, 15),
    "GND pour present in open board areas")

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
