#!/usr/bin/env python3
"""Programmatic checks for the provisional headpiece carrier layout and its mockup.

Run from anywhere:

    python3 electronics/headpiece/layout/check_layout.py

Checks, against headpiece-layout.json:
  * board outline 96 x 48 mm, 2-layer 1.6 mm FR4, zones (camera mount and
    antenna keep-out) inside the board;
  * every component courtyard inside the board, sides (U1 on B; all others on
    F), no same-side courtyard overlaps;
  * camera zone: CAM1 outline/courtyard 25 x 25 mm centered at (20,24), only
    CAM1 and its four camera holes H5-H8 in the zone, no electrical pads/nets,
    camera electrically isolated with direct USB to host, four 2.2 mm NPTH
    holes on a 20 x 20 mm grid and clear of other parts;
  * antenna keep-out clear of every component except U1 (the module whose
    antenna sets the zone); U1's pads are outside the zone in the PCB check;
  * four board mounting holes H1-H4 (2.8 mm NPTH) inside the board, clear of
    component courtyards and camera holes;
  * netlist membership for the four nets, DNP flags (R1/R2), height records;
  * the generated mockup SVG (A4 in real mm, 96 x 48 outlines, 25 x 25 camera
    outline, 50 mm scale bar, H1-H8 on both views, side profile 48 x 0.8) and
    the PDF page size and rendered scale.

When pcbnew and headpiece.kicad_pcb are available, the embedded courtyards and
camera holes are cross-checked against the real footprints.

Standard library only (pcbnew optional). Paths resolve relative to this file.
Exits non-zero on any failed check.
"""
from __future__ import annotations

import json
import math
import re
import shutil
import subprocess
import sys
import tempfile
import xml.etree.ElementTree as ET
import zlib
from pathlib import Path

HERE = Path(__file__).resolve().parent
LAYOUT_PATH = HERE / "headpiece-layout.json"
SVG_PATH = HERE / "headpiece-mockup.svg"
PDF_PATH = HERE / "headpiece-mockup.pdf"
PCB_PATH = HERE.parent / "headpiece.kicad_pcb"
SVG_NS = "http://www.w3.org/2000/svg"

# Must match generate_mockup.py
VIEW_FRONT = (30.0, 45.0)
VIEW_BACK = (30.0, 123.0)
PAGE_W, PAGE_H = 210.0, 297.0

fails: list[str] = []


def chk(cond: bool, msg: str) -> None:
    print(("PASS " if cond else "FAIL ") + msg)
    if not cond:
        fails.append(msg)


def inside(r: tuple[float, float, float, float], z: tuple[float, float, float, float]) -> bool:
    return r[0] >= z[0] and r[1] >= z[1] and r[2] <= z[2] and r[3] <= z[3]


def overlap(a: tuple[float, float, float, float], b: tuple[float, float, float, float]) -> bool:
    return a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]


def rect_dist(px: float, py: float, r: tuple[float, float, float, float]) -> float:
    dx = max(r[0] - px, 0.0, px - r[2])
    dy = max(r[1] - py, 0.0, py - r[3])
    return math.hypot(dx, dy)


def courtyard(c: dict) -> tuple[float, float, float, float]:
    ox, oy = c["origin"]
    x0, x1 = c["courtyard_offsets"]["x"]
    y0, y1 = c["courtyard_offsets"]["y"]
    if c["rotation_deg"] == 180:
        x0, x1 = -x1, -x0
        y0, y1 = -y1, -y0
    elif c["rotation_deg"] != 0:
        raise ValueError(f"unsupported rotation {c['rotation_deg']} for {c['ref']}")
    return (ox + x0, oy + y0, ox + x1, oy + y1)


def check_layout() -> None:
    layout = json.loads(LAYOUT_PATH.read_text(encoding="utf-8"))
    chk(layout.get("schema") == "auris.headpiece.layout/1", "schema auris.headpiece.layout/1")
    chk("PROVISIONAL" in str(layout.get("status", "")), f"status provisional: {layout.get('status')!r}")
    chk(layout.get("units") == "mm", "units are mm")

    board = layout["board"]["outline"]
    B = (board["x1"], board["y1"], board["x2"], board["y2"])
    chk(B == (0.0, 0.0, 96.0, 48.0) and board["width"] == 96.0 and board["height"] == 48.0,
        f"board outline 96.00 x 48.00 mm at (0,0): {B}")
    chk(layout["board"]["layers"] == 2 and layout["board"]["thickness"] == 1.6
        and layout["board"]["material"] == "FR4",
        "2 copper layers, 1.6 mm FR4")
    faces = layout["board"]["faces"]
    chk("camera" in faces["front"].lower() and "head" in faces["back"].lower(),
        "front face = camera/outward side, back face = head side")

    zones = layout["zones"]
    cam_zone_d = zones["camera_mount"]
    CZ = (cam_zone_d["x1"], cam_zone_d["y1"], cam_zone_d["x2"], cam_zone_d["y2"])
    ant_d = zones["antenna_keepout"]
    ANT = (ant_d["x1"], ant_d["y1"], ant_d["x2"], ant_d["y2"])
    chk(inside(CZ, B), f"camera zone inside board: {CZ}")
    chk(inside(ANT, B), f"antenna keep-out inside board: {ANT}")
    chk(CZ == (7.5, 11.5, 32.5, 36.5), f"camera zone x 7.5..32.5, y 11.5..36.5: {CZ}")
    chk(ANT == (37.0, 10.0, 46.5, 38.0), f"antenna keep-out x 37..46.5, y 10..38: {ANT}")
    chk(not overlap(CZ, ANT), "camera zone and antenna keep-out do not overlap")
    chk(set(ant_d.get("layers", [])) == {"F.Cu", "B.Cu"} and ant_d.get("side") == "both",
        "antenna keep-out applies to both F.Cu and B.Cu")

    comps = layout["components"]
    by_ref = {c["ref"]: c for c in comps}
    refs = list(by_ref)
    chk(len(refs) == len(comps) == 8 and set(refs) ==
        {"U1", "U2", "U3", "C1", "C2", "C3", "R1", "R2"},
        f"8 electrical components with unique refs: {sorted(refs)}")

    cy: dict[str, tuple[float, float, float, float]] = {}
    sides: dict[str, str] = {}
    for c in comps:
        r = courtyard(c)
        cy[c["ref"]] = r
        sides[c["ref"]] = c["side"]
        S = c["courtyard"]
        Sx = (S["x1"], S["y1"], S["x2"], S["y2"])
        chk(all(abs(a - b) < 1e-6 for a, b in zip(r, Sx)),
            f"{c['ref']:3s} courtyard matches stored bounds {Sx}")
        chk(inside(r, B), f"{c['ref']:3s} courtyard inside board (0..96,0..48): "
                          f"({r[0]:.3f},{r[1]:.3f})-({r[2]:.3f},{r[3]:.3f})")
        chk(isinstance(c.get("height_mm"), dict) and "z_min" in c["height_mm"]
            and "z_max" in c["height_mm"] and c["height_mm"]["z_min"] < c["height_mm"]["z_max"],
            f"{c['ref']:3s} height range recorded (assumed)")

    chk(sides["U1"] == "B", "U1 ESP32 on back side (B) = head side")
    others_f = [r for r in refs if r != "U1" and sides[r] == "F"]
    chk(len(others_f) == 7, f"all other electrical components on front side (F): {others_f}")

    overlaps = []
    for i in range(len(refs)):
        for j in range(i + 1, len(refs)):
            a, b = refs[i], refs[j]
            if sides[a] == sides[b] and overlap(cy[a], cy[b]):
                overlaps.append((a, b))
    chk(not overlaps, f"no same-side component courtyard overlaps ({overlaps})")

    # antenna keep-out: only U1 may overlap; no other component
    ant_hits = [r for r in refs if overlap(cy[r], ANT)]
    chk(ant_hits == ["U1"], f"only U1 overlaps the antenna keep-out (it carries the antenna): {ant_hits}")
    chk(by_ref["U1"]["origin"][0] - 26.275 < ANT[2] and by_ref["U1"]["origin"][0] + 26.275 > ANT[0],
        "U1's -x antenna end sits over the keep-out")
    # nearest U1 pad (pin 16/1 at x=48.22, half pad 0.85) is outside the keep-out
    chk(66.0 - 17.78 - 0.85 > ANT[2],
        f"U1 nearest pad edge x={66.0 - 17.78 - 0.85:.3f} > keep-out right edge {ANT[2]} "
        "(no U1 pad inside keep-out)")

    # U1 3D blockout body (F.Fab body 52 x 29) vs courtyard and USB feature
    u1 = by_ref["U1"]
    br = u1.get("body_rect")
    chk(isinstance(br, dict), "U1 body_rect (3D blockout Fab body) recorded")
    if isinstance(br, dict):
        BR = (br["x1"], br["y1"], br["x2"], br["y2"])
        chk(BR == (40.0, 9.5, 92.0, 38.5) and br["width"] == 52.0 and br["height"] == 29.0,
            f"U1 body_rect 52 x 29 mm at x 40..92, y 9.5..38.5: {BR}")
        chk(inside(BR, cy["U1"]),
            f"U1 body_rect inside the unchanged U1 courtyard {cy['U1']}")
        chk(abs((BR[0] + BR[2]) / 2 - u1["origin"][0]) < 1e-9
            and abs((BR[1] + BR[3]) / 2 - u1["origin"][1]) < 1e-9,
            "U1 body_rect centered on U1 origin (66,24)")
        z0 = u1["height_mm"]["z_min"]
        z1 = u1["height_mm"]["z_max"]
        chk(br["z_range"] == [z0, z1] and z0 == -11.0 and z1 == 0.0,
            f"U1 body_rect z range {br['z_range']} matches height_mm -11..0")
        chk(BR[2] <= 92.0 and "USB" in br.get("note", "")
            and "courtyard" in br.get("note", "").lower(),
            "U1 body_rect ends at x=92 before the USB feature x92..94; note explains body vs courtyard")

    # camera record
    cam = layout["camera"]
    chk(cam["ref"] == "CAM1" and cam["side"] == "F", "CAM1 on front side (F)")
    co = cam["outline"]
    CO = (co["x1"], co["y1"], co["x2"], co["y2"])
    chk(CO == CZ, f"CAM1 outline equals the camera mount zone {CZ}")
    chk(co["width"] == 25.0 and co["height"] == 25.0
        and cam["origin"] == [20.0, 24.0],
        "CAM1 25 x 25 mm outline centered at (20,24): x 7.5..32.5, y 11.5..36.5")
    cam_cy = courtyard(cam)
    chk(all(abs(a - b) < 1e-6 for a, b in zip(cam_cy, CO)),
        f"CAM1 courtyard (25x25) matches its outline: {cam_cy}")
    chk(cam["courtyard_offsets"]["x"] == [-12.5, 12.5]
        and cam["courtyard_offsets"]["y"] == [-12.5, 12.5],
        "CAM1 courtyard offsets +/-12.5 mm (25 x 25 mm)")

    cam_zone_hits = [r for r in refs if overlap(cy[r], CZ)]
    chk(not cam_zone_hits, f"no electrical component inside the camera zone ({cam_zone_hits})")
    chk(cam["electrical_connection"]["to_carrier"] == "none"
        and cam["electrical_connection"]["to_esp32"] == "none"
        and cam["electrical_connection"]["nets"] == [],
        "CAM1 electrical connection: none to carrier/ESP32, no nets")
    chk("direct usb" in cam["electrical_connection"]["to_host"].lower()
        and "pi" in cam["electrical_connection"]["to_host"].lower(),
        "CAM1 goes direct by its own USB cable to the Pi host")
    chk("no usb hub" in cam["electrical_connection"]["isolation_note"].lower()
        and "npth" in cam["electrical_connection"]["isolation_note"].lower(),
        "isolation note states mechanical-only mount, no hub, NPTH holes only")
    chk("ASSUME" in cam["mechanics"]["status"].upper()
        and "unmeasured" in cam["mechanics"]["status"].lower(),
        f"camera mechanics marked provisional/assumed: {cam['mechanics']['status'][:60]}...")

    # camera mounting holes H5-H8
    ch = cam["mounting_holes"]
    chk(len(ch) == 4 and {h["ref"] for h in ch} == {"H5", "H6", "H7", "H8"},
        f"four camera mounting holes H5-H8 recorded: {[h.get('ref') for h in ch]}")
    chk(all(abs(h["drill"] - 2.2) < 1e-9 and h["type"] == "NPTH" for h in ch),
        "camera holes are 2.2 mm NPTH (M2 clearance)")
    want_cam_holes = {"H5": (10.0, 14.0), "H6": (30.0, 14.0),
                      "H7": (10.0, 34.0), "H8": (30.0, 34.0)}
    chk(all(tuple(h["origin"]) == want_cam_holes[h["ref"]] for h in ch),
        "camera holes at (10,14),(30,14),(10,34),(30,34)")
    chk(len({tuple(h["origin"]) for h in ch}) == 4, "camera hole positions unique")
    chk(all(CO[0] + h["drill"] / 2 <= h["origin"][0] <= CO[2] - h["drill"] / 2
            and CO[1] + h["drill"] / 2 <= h["origin"][1] <= CO[3] - h["drill"] / 2
            for h in ch), "camera holes inside the camera outline")
    spacing = cam["mounting_hole_spacing"]
    xs = sorted({h["origin"][0] for h in ch})
    ys = sorted({h["origin"][1] for h in ch})
    chk(abs(xs[1] - xs[0] - spacing["x"]) < 1e-9
        and abs(ys[1] - ys[0] - spacing["y"]) < 1e-9
        and abs((xs[0] + xs[1]) / 2 - 20.0) < 1e-9
        and abs((ys[0] + ys[1]) / 2 - 24.0) < 1e-9,
        "camera holes form a 20 x 20 mm grid centered on (20,24)")

    # camera holes clear of all components (other than CAM1 itself) and of H1-H4
    cam_hole_bad = []
    for h in ch:
        x, y = h["origin"]
        rr = h["drill"] / 2
        for ref, r in cy.items():
            d = rect_dist(x, y, r)
            if d < rr:
                cam_hole_bad.append((h["ref"], ref, round(d, 3)))
    chk(not cam_hole_bad, f"camera mounting holes clear of all electrical component courtyards ({cam_hole_bad})")

    # camera mechanics blockout consistency
    mech = cam["mechanics"]
    th = layout["board"]["thickness"]
    stand = mech["standoff_height_mm"]
    mod_th = mech["module_board_thickness_mm"]
    lens_h = mech["lens"]["height_above_module_mm"]
    z_back = th + stand
    z_front = th + stand + mod_th
    z_lens = th + stand + mod_th + lens_h
    chk(mech.get("standoff_assumed") is True and mech["lens"].get("assumed") is True
        and mech["usb_connector"].get("assumed") is True,
        "standoff, lens and USB-C geometry are marked assumed")
    chk(abs(mech["module_board_z"][0] - z_back) < 1e-9
        and abs(mech["module_board_z"][1] - z_front) < 1e-9,
        f"camera module board z {mech['module_board_z']} = front face {th} + standoff {stand} .. +{mod_th}")
    chk(abs(mech["lens"]["z_range"][0] - z_front) < 1e-9
        and abs(mech["lens"]["z_range"][1] - z_lens) < 1e-9,
        f"lens z {mech['lens']['z_range']} consistent with module front {z_front} + {lens_h}")
    chk(mech["blockout"]["camera_assembly_z"] == [z_back, z_lens],
        f"camera assembly blockout z {mech['blockout']['camera_assembly_z']} = module board to lens top")
    uc = mech["usb_connector"]
    ux1, ux2 = uc.get("x_range", [None, None])
    uy1, uy2 = uc.get("y_range", [None, None])
    chk(uc["edge"] == "-x",
        "assumed USB-C connector sits on the camera module -x edge")
    chk(ux1 == 7.5 and ux2 == 11.0 and uy1 == 19.5 and uy2 == 28.5,
        f"USB-C footprint rect x_range {uc.get('x_range')} y_range {uc.get('y_range')} "
        "matches OV9281 Fab rect (x 7.5..11.0, y 19.5..28.5)")
    chk(ux1 is not None and uy1 is not None
        and abs((ux1 + ux2) / 2 - uc["center"][0]) < 1e-9
        and abs((uy1 + uy2) / 2 - uc["center"][1]) < 1e-9
        and uc["center"] == [9.25, 24.0],
        f"USB-C center {uc['center']} is the midpoint of x_range/y_range (9.25,24)")
    chk(ux1 is not None and uy1 is not None
        and abs((ux2 - ux1) - uc["body_mm"][0]) < 1e-9
        and abs((uy2 - uy1) - uc["body_mm"][1]) < 1e-9,
        "USB-C body_mm [3.5, 9.0] matches x_range/y_range spans")
    chk(ux1 == co["x1"] and co["x1"] <= ux1 <= ux2 <= co["x2"]
        and co["y1"] <= uy1 <= uy2 <= co["y2"],
        f"USB-C rect ({ux1},{uy1})-({ux2},{uy2}) starts on the camera outline -x edge "
        f"(x={co['x1']}) and stays inside the module outline")
    chk(abs(uc["z_range"][0] - z_front) < 1e-9
        and abs(uc["z_range"][1] - (z_front + uc["height_above_module_mm"])) < 1e-9,
        f"USB-C z_range {uc['z_range']} = module front {z_front} + height "
        f"{uc['height_above_module_mm']}")
    e = layout["ergonomics_or_mechanical"]
    wm = e.get("worn_mount", "").lower()
    chk("strap" in wm and "keeper" in wm and "open" in wm,
        "worn_mount uses integral side strap keepers (fit OPEN)")
    chk("no separate head fixture" in wm and "strap attachment" in wm,
        "worn_mount supersedes the separate head fixture with the integral strap loops")
    cs = e.get("casing", "").lower()
    chk("casing record" in cs and "provisional" in cs
        and "case_front" in cs and "case_back" in cs
        and "no casing" not in cs and "no enclosure" not in cs,
        "ergonomics casing references the provisional casing record (no stale no-casing text)")

    # board mounting holes H1-H4
    mh = layout.get("mounting_holes", [])
    chk(len(mh) == 4 and {h["ref"] for h in mh} == {"H1", "H2", "H3", "H4"},
        f"four board mounting holes H1-H4 recorded: {[h.get('ref') for h in mh]}")
    chk(len({tuple(h["origin"]) for h in mh}) == 4, "board mounting hole positions unique")
    want_mh = {"H1": (5.0, 5.0), "H2": (91.0, 5.0), "H3": (5.0, 43.0), "H4": (91.0, 43.0)}
    chk(all(tuple(h["origin"]) == want_mh[h["ref"]] for h in mh),
        "board mounting holes at (5,5),(91,5),(5,43),(91,43)")
    bad_mh = []
    for h in mh:
        x, y = h["origin"]
        r = h["drill"] / 2
        if h["type"] != "NPTH" or abs(h["drill"] - 2.8) > 1e-9:
            bad_mh.append((h["ref"], h["type"], h["drill"]))
        if not (r <= x <= B[2] - r and r <= y <= B[3] - r):
            bad_mh.append((h["ref"], "outside board edge", x, y))
        if not h.get("purpose"):
            bad_mh.append((h["ref"], "no purpose"))
    chk(not bad_mh, f"board mounting holes 2.8 mm NPTH, inside board, with purpose ({bad_mh})")
    edge_margin = min(min(h["origin"][0], h["origin"][1],
                          B[2] - h["origin"][0], B[3] - h["origin"][1]) - 1.4 for h in mh)
    chk(edge_margin >= 0.0, f"minimum board mounting-hole edge margin {edge_margin:.2f} mm (hole radius 1.4)")

    boss_hits = []
    for h in mh:
        x, y = h["origin"]
        for ref, r in cy.items():
            d = rect_dist(x, y, r)
            if d < 2.2:
                boss_hits.append((h["ref"], ref, round(d, 3)))
    chk(not boss_hits, f"Ø4.4 boss envelopes at H1-H4 clear of component courtyards ({boss_hits})")

    # camera holes vs board mounting holes
    hole_pair_bad = []
    for h1 in mh:
        for h2 in ch:
            d = math.hypot(h1["origin"][0] - h2["origin"][0],
                           h1["origin"][1] - h2["origin"][1])
            if d < (h1["drill"] + h2["drill"]) / 2 + 0.5:
                hole_pair_bad.append((h1["ref"], h2["ref"], round(d, 3)))
    chk(not hole_pair_bad, f"camera holes H5-H8 clear of board mounting holes H1-H4 ({hole_pair_bad})")

    # netlist membership
    nets = layout["netlist"]["nets"]
    want_nets = {
        "+3V3": {"U1.16", "U2.1", "U3.1", "C1.1", "C2.1", "C3.1", "R1.1", "R2.1"},
        "GND": {"U1.2", "U1.17", "U2.2", "U2.7", "U3.2", "C1.2", "C2.2", "C3.2"},
        "I2C_SDA": {"U1.26", "U2.4", "U3.4", "R1.2"},
        "I2C_SCL": {"U1.29", "U2.3", "U3.3", "R2.2"},
    }
    chk(set(nets) == set(want_nets), f"netlist has exactly the four nets: {sorted(nets)}")
    for n, pins in want_nets.items():
        chk(set(nets.get(n, [])) == pins, f"net {n} pins match: {sorted(pins)}")
    chk("R1.2" not in nets.get("GND", []) and "R2.2" not in nets.get("GND", []),
        "R1/R2 are not on GND (pull-ups from +3V3 to SDA/SCL only)")
    chk(by_ref["R1"]["dnp"] is True and by_ref["R2"]["dnp"] is True
        and all(by_ref[r]["dnp"] is False for r in refs if r not in ("R1", "R2")),
        "R1/R2 DNP by default; all other components fitted")
    chk(by_ref["C1"]["origin"] == [49.11, 24.25] and by_ref["C2"]["origin"] == [52.92, 45.5]
        and "U2" in by_ref["C1"]["role"] and "U3" in by_ref["C2"]["role"],
        "C1 at U2 (49.11,24.25) and C2 at U3 (52.92,45.5)")


def check_casing() -> None:
    """Checks for the provisional casing record (shells, openings, keepers, fasteners)."""
    layout = json.loads(LAYOUT_PATH.read_text(encoding="utf-8"))
    raw = LAYOUT_PATH.read_text(encoding="utf-8").lower()
    stale = [p for p in ("no casing", "no enclosure", "not a casing",
                         "no casing is designed", "no enclosure is designed") if p in raw]
    chk(not stale, f"layout JSON contains no stale no-casing text ({stale})")

    C = layout.get("casing")
    chk(isinstance(C, dict), "casing record present")
    if not isinstance(C, dict):
        return
    chk("PROVISIONAL" in str(C.get("status", "")).upper(),
        f"casing status is provisional: {C.get('status')!r}")
    rn = str(C.get("record_note", ""))
    chk("Case_Front" in rn and "Case_Back" in rn and "not printed" in rn,
        "casing record names Case_Front/Case_Back and notes fasteners/strap not printed")
    fr = str(C.get("frame", ""))
    chk("X=x-48" in fr and "Y=24-y" in fr and "Z=z" in fr,
        "casing frame records SolidCraft X=x-48, Y=24-y, Z=z")

    def eq_list(a, b, tol=1e-9):
        return len(a) == len(b) and all(abs(x - y) < tol for x, y in zip(a, b))

    def eq_box(box, x, y, z):
        return bool(isinstance(box, dict)
                    and eq_list(box.get("x", []), x)
                    and eq_list(box.get("y", []), y)
                    and eq_list(box.get("z", []), z))

    def sc_x_from_layout(x):
        return [x[0] - 48.0, x[1] - 48.0]

    def sc_y_from_layout(y):
        return [24.0 - y[1], 24.0 - y[0]]

    def layout_y_from_sc(y):
        return [24.0 - y[1], 24.0 - y[0]]

    th = layout["board"]["thickness"]
    O = C.get("outer_shell", {})
    I = C.get("inner_cavity", {})
    chk(eq_list([O.get("x1"), O.get("y1"), O.get("x2"), O.get("y2"), O.get("z1"), O.get("z2")],
                [-3.0, -3.0, 99.0, 51.0, -14.0, 16.1])
        and O.get("width") == 102.0 and O.get("height") == 54.0 and O.get("depth") == 30.1,
        "casing outer shell layout x[-3,99], y[-3,51], z[-14.0,16.1] (102 x 54 x 30.1 mm)")
    chk(eq_list(O.get("solidcraft", {}).get("x", []), [-51.0, 51.0])
        and eq_list(O.get("solidcraft", {}).get("y", []), [-27.0, 27.0])
        and eq_list(sc_x_from_layout([O.get("x1"), O.get("x2")]), [-51.0, 51.0])
        and eq_list(sc_y_from_layout([O.get("y1"), O.get("y2")]), [-27.0, 27.0]),
        "outer shell SolidCraft X[-51,51], Y[-27,27] matches layout mapping")
    chk(eq_list([I.get("x1"), I.get("y1"), I.get("x2"), I.get("y2"), I.get("z1"), I.get("z2")],
                [-1.0, -1.0, 97.0, 49.0, -12.0, 14.1])
        and I.get("width") == 98.0 and I.get("height") == 50.0 and I.get("depth") == 26.1,
        "casing inner cavity layout x[-1,97], y[-1,49], z[-12.0,14.1] (98 x 50 x 26.1 mm)")
    chk(eq_list(I.get("solidcraft", {}).get("x", []), [-49.0, 49.0])
        and eq_list(I.get("solidcraft", {}).get("y", []), [-25.0, 25.0]),
        "inner cavity SolidCraft X[-49,49], Y[-25,25] matches layout mapping")

    wt = C.get("wall_thickness")
    chk(wt == 2.0, f"casing wall thickness 2.0 mm ({wt})")
    chk(abs((I["x1"] - O["x1"]) - wt) < 1e-9 and abs((O["x2"] - I["x2"]) - wt) < 1e-9
        and abs((I["y1"] - O["y1"]) - wt) < 1e-9 and abs((O["y2"] - I["y2"]) - wt) < 1e-9
        and abs((I["z1"] - O["z1"]) - wt) < 1e-9 and abs((O["z2"] - I["z2"]) - wt) < 1e-9,
        "cavity is the outer shell minus 2.0 mm on all six sides")
    clr = C.get("board_edge_clearance")
    chk(clr == 1.0
        and abs((0.0 - I["x1"]) - clr) < 1e-9 and abs((I["x2"] - 96.0) - clr) < 1e-9
        and abs((0.0 - I["y1"]) - clr) < 1e-9 and abs((I["y2"] - 48.0) - clr) < 1e-9,
        "board sits 1.0 mm inside the inner cavity on all four sides")

    split = C.get("split_plane_z")
    fs, bs = C.get("front_shell", {}), C.get("back_shell", {})
    chk(0.0 < split < th and abs(split - th / 2) < 1e-9,
        f"split plane Z={split} at the 1.6 mm PCB midplane")
    chk(fs.get("name") == "Case_Front" and bs.get("name") == "Case_Back",
        "shells named Case_Front and Case_Back")
    chk(eq_list([fs.get("z1"), fs.get("z2"), fs.get("cavity_z1"), fs.get("cavity_z2")],
                [0.8, 16.1, 0.8, 14.1])
        and eq_list(fs.get("outer_wall_z", []), [14.1, 16.1]),
        "Case_Front outer Z[0.8,16.1], cavity Z[0.8,14.1], outer front wall Z[14.1,16.1]")
    chk(eq_list([bs.get("z1"), bs.get("z2"), bs.get("cavity_z1"), bs.get("cavity_z2")],
                [-14.0, 0.8, -12.0, 0.8])
        and eq_list(bs.get("outer_wall_z", []), [-14.0, -12.0]),
        "Case_Back outer Z[-14.0,0.8], cavity Z[-12.0,0.8], outer back wall Z[-14.0,-12.0]")
    chk(fs.get("z1") == split == bs.get("z2")
        and fs.get("cavity_z1") == split and bs.get("cavity_z2") == split
        and abs((fs.get("z2") - fs.get("cavity_z2")) - wt) < 1e-9
        and abs((bs.get("cavity_z1") - bs.get("z1")) - wt) < 1e-9,
        "shells split at Z=0.8 with 2.0 mm front/back outer walls")

    ha = C.get("height_assumptions", {})
    tf = ha.get("tallest_front_part", {})
    tb = ha.get("tallest_back_part", {})
    chk(tf.get("top_z") == 12.2
        and abs((fs.get("cavity_z2") - tf.get("top_z")) - tf.get("clearance_to_front_cavity_top", 0)) < 1e-9
        and abs(tf.get("clearance_to_front_cavity_top", 0) - 1.9) < 1e-9,
        "front cavity top Z14.1 is 1.9 mm above assumed CAM1 lens top Z12.2")
    chk(tb.get("bottom_z") == -11.0
        and abs((tb.get("bottom_z") - bs.get("cavity_z1")) - tb.get("clearance_to_back_cavity_bottom", 0)) < 1e-9
        and abs(tb.get("clearance_to_back_cavity_bottom", 0) - 1.0) < 1e-9,
        "back cavity bottom Z-12.0 is 1.0 mm below assumed U1 blockout Z-11.0")

    # --- camera aperture and 120 deg cone arithmetic ------------------------
    ca = C.get("camera_aperture", {})
    chk(ca.get("center") == [20.0, 24.0] and ca.get("solidcraft_center") == [-28.0, 0.0],
        "camera aperture centred at layout (20,24) = SolidCraft (-28,0)")
    chk(ca.get("diameter") == 26.0 and ca.get("radius") == 13.0,
        "camera aperture diameter 26.0 mm (radius 13.0)")
    chk(ca.get("wall") == "front" and eq_list(ca.get("z", []), [14.1, 16.1])
        and eq_list(ca.get("z", []), fs.get("outer_wall_z", [])),
        "camera aperture through front wall Z14.1..16.1")
    lens = ca.get("lens", {})
    chk(ca.get("fov_deg") == 120.0 and ca.get("fov_half_angle_deg") == 60.0
        and "verify" in str(ca.get("fov_note", "")).lower(),
        "camera aperture 120 deg FOV treated as 60 deg half-angle with verify note")
    chk(lens.get("diameter_mm") == 10.0 and lens.get("radius_mm") == 5.0
        and lens.get("top_z") == 12.2 and lens.get("assumed") is True,
        "lens assumptions Ø10, top Z12.2 marked assumed")
    z_inner, z_outer = ca["z"][0], ca["z"][1]
    half = math.radians(ca["fov_half_angle_deg"])
    r_in = lens["radius_mm"] + (z_inner - lens["top_z"]) * math.tan(half)
    r_out = lens["radius_mm"] + (z_outer - lens["top_z"]) * math.tan(half)
    cone = ca.get("cone", {})
    chk(abs(cone.get("radius_at_inner_wall_z14_1", 0) - r_in) < 0.002
        and abs(cone.get("radius_at_outer_wall_z16_1", 0) - r_out) < 0.002,
        f"120 deg cone radii match arithmetic: inner {r_in:.3f} mm, outer {r_out:.3f} mm")
    chk(r_in < ca["radius"] and r_out < ca["radius"]
        and abs(cone.get("radial_clearance_inner", 0) - (ca["radius"] - r_in)) < 0.002
        and abs(cone.get("radial_clearance_outer", 0) - (ca["radius"] - r_out)) < 0.002
        and cone.get("clears_aperture") is True and cone.get("assumed") is True,
        f"120 deg cone inside Ø26 aperture: radial clearance inner {ca['radius'] - r_in:.3f} mm, "
        f"outer {ca['radius'] - r_out:.3f} mm (assumed lens/FOV)")
    chk(ca["center"][0] - ca["radius"] >= I["x1"] and ca["center"][0] + ca["radius"] <= I["x2"]
        and ca["center"][1] - ca["radius"] >= I["y1"] and ca["center"][1] + ca["radius"] <= I["y2"],
        "camera aperture circle lies within the front wall / cavity span")
    chk(0 < lens["top_z"] < z_inner, "assumed lens top Z12.2 is below the front cavity ceiling Z14.1")

    # --- camera USB-C wall opening ------------------------------------------
    cu = C.get("camera_usb_opening", {})
    cc = cu.get("clear", {})
    chk(eq_list(cu.get("x_range", []), [O["x1"], I["x1"]])
        and eq_list(cu.get("x_range", []), [-3.0, -1.0])
        and eq_list(cu.get("y_range", []), [19.0, 29.0])
        and eq_list(cu.get("z_range", []), [6.5, 11.0]),
        "camera USB-C opening through left wall: x[-3,-1], y[19,29], Z[6.5,11.0]")
    chk(eq_list(cu.get("solidcraft", {}).get("x", []), [-51.0, -49.0])
        and eq_list(cu.get("solidcraft", {}).get("y", []), [-5.0, 5.0])
        and eq_list(cu.get("solidcraft", {}).get("z", []), [6.5, 11.0]),
        "camera USB-C opening SolidCraft X[-51,-49], Y[-5,5], Z[6.5,11.0]")
    cam_usb = layout["camera"]["mechanics"]["usb_connector"]
    cable_z = [cc.get("cable_center_z", 0) - cc.get("cable_diameter_mm", 0) / 2,
               cc.get("cable_center_z", 0) + cc.get("cable_diameter_mm", 0) / 2]
    chk(cc.get("cable_diameter_mm") == 3.2 and cc.get("cable_center_z") == 8.8
        and eq_list(cc.get("cable_z_range", []), [7.2, 10.4])
        and eq_list(cc.get("cable_z_range", []), cam_usb.get("z_range", [])),
        "camera USB-C cable Ø3.2 centred Z8.8 (Z7.2..10.4) matches camera blockout")
    chk(eq_list(cable_z, [7.2, 10.4])
        and cu["z_range"][0] <= cable_z[0] and cu["z_range"][1] >= cable_z[1]
        and abs(cc.get("clearance_below_mm", 0) - (cable_z[0] - cu["z_range"][0])) < 1e-9
        and abs(cc.get("clearance_above_mm", 0) - (cu["z_range"][1] - cable_z[1])) < 1e-9,
        f"camera USB-C opening clears cable (below {cc.get('clearance_below_mm')} mm, "
        f"above {cc.get('clearance_above_mm')} mm)")
    plug_y = cam_usb.get("y_range", [])
    chk(eq_list(cc.get("plug_y_range", []), plug_y)
        and cu["y_range"][0] <= plug_y[0] and cu["y_range"][1] >= plug_y[1]
        and abs(cc.get("plug_clearance_y_each_side_mm", 0)
                - min(plug_y[0] - cu["y_range"][0], cu["y_range"][1] - plug_y[1])) < 1e-9,
        "camera USB-C opening y19..29 clears the 9 mm plug (y19.5..28.5) by 0.5 mm each side")

    # --- ESP32 USB wall opening ---------------------------------------------
    eu = C.get("esp32_usb_opening", {})
    ec = eu.get("clear", {})
    chk(eq_list(eu.get("x_range", []), [I["x2"], O["x2"]])
        and eq_list(eu.get("x_range", []), [97.0, 99.0])
        and eq_list(eu.get("y_range", []), [19.0, 29.0])
        and eq_list(eu.get("z_range", []), [-10.8, -6.5]),
        "ESP32 USB opening through right wall: x[97,99], y[19,29], Z[-10.8,-6.5]")
    chk(eq_list(eu.get("solidcraft", {}).get("x", []), [49.0, 51.0])
        and eq_list(eu.get("solidcraft", {}).get("y", []), [-5.0, 5.0])
        and eq_list(eu.get("solidcraft", {}).get("z", []), [-10.8, -6.5]),
        "ESP32 USB opening SolidCraft X[49,51], Y[-5,5], Z[-10.8,-6.5]")
    ec_z = [ec.get("cable_center_z", 0) - ec.get("cable_diameter_mm", 0) / 2,
            ec.get("cable_center_z", 0) + ec.get("cable_diameter_mm", 0) / 2]
    chk(ec.get("cable_diameter_mm") == 3.2 and ec.get("cable_center_z") == -8.6
        and eq_list(ec.get("cable_z_range", []), [-10.2, -7.0])
        and eq_list(ec_z, [-10.2, -7.0])
        and eu["z_range"][0] <= ec_z[0] and eu["z_range"][1] >= ec_z[1]
        and abs(ec.get("clearance_below_mm", 0) - (ec_z[0] - eu["z_range"][0])) < 1e-9
        and abs(ec.get("clearance_above_mm", 0) - (eu["z_range"][1] - ec_z[1])) < 1e-9,
        f"ESP32 USB opening clears Ø3.2 cable at Z-8.6 (below {ec.get('clearance_below_mm')} mm, "
        f"above {ec.get('clearance_above_mm')} mm)")
    u1y = ec.get("u1_usb_feature_y_range", [])
    chk(eq_list(u1y, [20.0, 28.0])
        and eu["y_range"][0] <= u1y[0] and eu["y_range"][1] >= u1y[1]
        and abs(ec.get("u1_usb_feature_clearance_y_each_side_mm", 0)
                - min(u1y[0] - eu["y_range"][0], eu["y_range"][1] - u1y[1])) < 1e-9,
        "ESP32 USB opening y19..29 clears U1 USB feature y20..28 by 1 mm each side")

    # --- integrated strap keepers -------------------------------------------
    sk = C.get("strap_keepers", {})
    chk(sk.get("integral_with") == "Case_Front" and sk.get("integral") is True
        and sk.get("separate_printed_hardware") is False
        and sk.get("strap_modeled") is False
        and "PROVISIONAL" in str(sk.get("status", "")).upper(),
        "strap keepers integral with Case_Front, no separate printed strap hardware, strap not modelled")
    strap = sk.get("strap", {})
    chk(strap.get("width_mm") == 20.0 and strap.get("thickness_max_mm") == 4.0
        and "OPEN" in str(strap.get("fit", "")).upper(),
        "strap record ~20 mm x <=4 mm elastic head strap, fit OPEN")
    od = sk.get("opening_dimensions", {})
    chk(od.get("depth_x_mm") == 4.0 and od.get("height_y_mm") == 22.0
        and od.get("thickness_z_mm") == 4.0,
        "strap opening dimensions 4 mm deep x 22 mm tall x 4 mm (Z)")

    exp = {
        "left": {
            "layout": {
                "bar": ([-9.0, -7.0], [-6.0, 20.0], [2.0, 6.0]),
                "top_strut": ([-9.0, -3.0], [-6.0, -4.0], [2.0, 6.0]),
                "bottom_strut": ([-9.0, -3.0], [18.0, 20.0], [2.0, 6.0]),
                "opening": ([-7.0, -3.0], [-4.0, 18.0], [2.0, 6.0]),
            },
            "solidcraft": {
                "bar": ([-57.0, -55.0], [4.0, 30.0], [2.0, 6.0]),
                "top_strut": ([-57.0, -51.0], [28.0, 30.0], [2.0, 6.0]),
                "bottom_strut": ([-57.0, -51.0], [4.0, 6.0], [2.0, 6.0]),
                "opening": ([-55.0, -51.0], [6.0, 28.0], [2.0, 6.0]),
            },
        },
        "right": {
            "layout": {
                "bar": ([103.0, 105.0], [-6.0, 20.0], [2.0, 6.0]),
                "top_strut": ([99.0, 105.0], [-6.0, -4.0], [2.0, 6.0]),
                "bottom_strut": ([99.0, 105.0], [18.0, 20.0], [2.0, 6.0]),
                "opening": ([99.0, 103.0], [-4.0, 18.0], [2.0, 6.0]),
            },
            "solidcraft": {
                "bar": ([55.0, 57.0], [4.0, 30.0], [2.0, 6.0]),
                "top_strut": ([51.0, 57.0], [28.0, 30.0], [2.0, 6.0]),
                "bottom_strut": ([51.0, 57.0], [4.0, 6.0], [2.0, 6.0]),
                "opening": ([51.0, 55.0], [6.0, 28.0], [2.0, 6.0]),
            },
        },
    }
    inst = sk.get("instances", {})
    for side in ("left", "right"):
        for frame in ("layout", "solidcraft"):
            for part, (ex, ey, ez) in exp[side][frame].items():
                got = inst.get(side, {}).get(frame, {}).get(part)
                chk(eq_box(got, ex, ey, ez),
                    f"strap keeper {side} {frame} {part} = x{ex} y{ey} z{ez}")
        for part in ("bar", "top_strut", "bottom_strut", "opening"):
            lay = inst[side]["layout"][part]
            sc = inst[side]["solidcraft"][part]
            chk(eq_list(sc["x"], sc_x_from_layout(lay["x"]))
                and eq_list(sc["y"], sc_y_from_layout(lay["y"]))
                and eq_list(sc["z"], lay["z"]),
                f"strap keeper {side} {part} layout/SolidCraft mapping consistent")
            op = inst[side]["layout"].get("opening")
    # opening/symmetry/dimension checks
    lop = inst["left"]["layout"]["opening"]
    rop = inst["right"]["layout"]["opening"]
    lbar = inst["left"]["layout"]["bar"]
    rbar = inst["right"]["layout"]["bar"]
    lstr = inst["left"]["layout"]["top_strut"]
    rstr = inst["right"]["layout"]["top_strut"]
    lbot = inst["left"]["layout"]["bottom_strut"]
    rbot = inst["right"]["layout"]["bottom_strut"]
    chk(abs((lop["x"][1] - lop["x"][0]) - od["depth_x_mm"]) < 1e-9
        and abs((lop["y"][1] - lop["y"][0]) - od["height_y_mm"]) < 1e-9
        and abs((lop["z"][1] - lop["z"][0]) - od["thickness_z_mm"]) < 1e-9
        and abs((rbar["x"][1] - rbar["x"][0]) - 2.0) < 1e-9
        and abs((lbar["y"][1] - lbar["y"][0]) - 26.0) < 1e-9
        and abs((lstr["y"][1] - lstr["y"][0]) - 2.0) < 1e-9
        and abs((lbot["y"][1] - lbot["y"][0]) - 2.0) < 1e-9,
        "strap keeper bar 2 x 26 mm, struts 2 mm tall, opening 4 x 22 x 4 mm (Z)")
    chk(all(inst[s]["layout"][p]["z"] == [2.0, 6.0]
            for s in ("left", "right")
            for p in ("bar", "top_strut", "bottom_strut", "opening")),
        "all strap keeper features are Z2..6 (4 mm thick in Z)")
    chk(eq_list([rop["x"][0], rop["x"][1]], [96.0 - lop["x"][1], 96.0 - lop["x"][0]])
        and eq_list([rbar["x"][0], rbar["x"][1]], [96.0 - lbar["x"][1], 96.0 - lbar["x"][0]])
        and eq_list([rstr["x"][0], rstr["x"][1]], [96.0 - lstr["x"][1], 96.0 - lstr["x"][0]])
        and eq_list([rbot["x"][0], rbot["x"][1]], [96.0 - lbot["x"][1], 96.0 - lbot["x"][0]]),
        "left/right strap keepers are mirror-symmetric about layout x=48")
    for part in ("bar", "top_strut", "bottom_strut", "opening"):
        ls = inst["left"]["solidcraft"][part]
        rs = inst["right"]["solidcraft"][part]
        chk(eq_list(rs["x"], [-ls["x"][1], -ls["x"][0]])
            and eq_list(rs["y"], ls["y"]) and eq_list(rs["z"], ls["z"]),
            f"strap keeper solidcraft {part} mirror-symmetric about X=0")
    chk(abs((O["x1"] - lbar["x"][0]) - 6.0) < 1e-9
        and abs((rbar["x"][1] - O["x2"]) - 6.0) < 1e-9
        and abs((O["y1"] - lstr["y"][0]) - 3.0) < 1e-9,
        "strap keepers extend 6 mm beyond each side and 3 mm above the casing top")
    ext = sk.get("extent_layout", {})
    chk(eq_list(ext.get("x", []), [-9.0, 105.0])
        and eq_list(ext.get("y", []), [-6.0, 51.0]),
        "strap keeper extent layout x[-9,105], y[-6,51]")

    # --- bosses at H1-H4 ----------------------------------------------------
    boss = C.get("bosses", {})
    mh = layout.get("mounting_holes", [])
    mh_by_ref = {h["ref"]: h for h in mh}
    chk(boss.get("count") == 4 and set(boss.get("refs", [])) == {"H1", "H2", "H3", "H4"}
        and boss.get("diameter") == 4.4 and boss.get("through_hole") == 2.8,
        "casing bosses: 4x Ø4.4 at H1-H4 with Ø2.8 through-holes")
    bpos_bad = []
    for p in boss.get("positions", []):
        ref = p.get("ref")
        rec = mh_by_ref.get(ref)
        if rec is None or p.get("layout") != rec["origin"]:
            bpos_bad.append((ref, "layout", p.get("layout")))
            continue
        sc_exp = [rec["origin"][0] - 48.0, 24.0 - rec["origin"][1]]
        if not eq_list(p.get("solidcraft", []), sc_exp):
            bpos_bad.append((ref, "solidcraft", p.get("solidcraft")))
        if abs(rec["drill"] - boss.get("through_hole", 0)) > 1e-9:
            bpos_bad.append((ref, "drill", rec["drill"]))
    chk(not bpos_bad,
        f"boss positions match layout mounting holes H1-H4 and SolidCraft mapping ({bpos_bad})")
    chk(eq_list(boss.get("front_z", []), [th, fs.get("cavity_z2")])
        and eq_list(boss.get("back_z", []), [bs.get("cavity_z1"), 0.0])
        and eq_list(boss.get("front_bolt_hole_z", []), [th, fs.get("z2")])
        and eq_list(boss.get("back_bolt_hole_z", []), [bs.get("z1"), 0.0]),
        "bosses: front Z1.6..14.1, back Z-12..0; front bolt holes Z1.6..16.1, back Z-14..0")

    # --- fasteners ----------------------------------------------------------
    F = C.get("fasteners", {})
    bolt, nut = F.get("bolt", {}), F.get("nut", {})
    chk(F.get("type") == "hex_bolts" and F.get("count") == 4 and F.get("printed") is False,
        "4x M2.5 hex bolts + nuts, standard hardware not printed")
    chk(bolt.get("thread") == "M2.5" and bolt.get("head") == "hex"
        and bolt.get("head_height") == 1.6 and bolt.get("across_flats") == 4.0
        and bolt.get("shank_diameter") == 2.5
        and eq_list(bolt.get("head_face_z", []), [O["z1"] - 1.6, O["z1"]])
        and eq_list(bolt.get("shank_z_range", []), [O["z1"], nut.get("face_z", [0, 0])[1]]),
        "M2.5 hex bolt head Z[-15.6,-14.0] on back outer face; shank Z[-14.0,18.1]")
    chk(bolt.get("shank_length_under_head") == 32.1
        and abs(bolt.get("shank_length_under_head", 0)
                - (bolt["shank_z_range"][1] - bolt["shank_z_range"][0])) < 1e-9
        and bool(nut.get("face_z"))
        and abs(bolt["shank_z_range"][1] - nut["face_z"][1]) < 1e-9,
        "bolt shank modelled 32.1 mm under head, flush with nut top Z18.1")
    chk(nut.get("thread") == "M2.5" and nut.get("across_flats") == 4.0
        and nut.get("height") == 2.0 and nut.get("bore_diameter") == 2.6
        and eq_list(nut.get("face_z", []), [O["z2"], O["z2"] + 2.0]),
        "M2.5 hex nut AF4.0, height 2.0, bore Ø2.6, Z[16.1,18.1] on front outer face")
    chk(bolt.get("shank_diameter", 99) < boss.get("through_hole", 0)
        and bolt.get("across_flats", 99) <= boss.get("diameter", 0)
        and nut.get("across_flats", 99) <= boss.get("diameter", 0),
        "bolt shank Ø2.5 fits Ø2.8 holes; bolt/nut AF4.0 fit Ø4.4 boss face")

    # --- outer/lug/bolt envelopes and printing -----------------------------
    E = C.get("envelopes", {})
    chk(eq_list(E.get("printed_outer", {}).get("x", []), [O["x1"], O["x2"]])
        and eq_list(E.get("printed_outer", {}).get("y", []), [O["y1"], O["y2"]])
        and eq_list(E.get("printed_outer", {}).get("z", []), [O["z1"], O["z2"]]),
        "printed_outer envelope matches outer shell [-3,99] x [-3,51] x [-14.0,16.1]")
    chk(eq_list(E.get("printed_with_lugs", {}).get("x", []), [-9.0, 105.0])
        and eq_list(E.get("printed_with_lugs", {}).get("y", []), [-6.0, 51.0])
        and eq_list(E.get("printed_with_lugs", {}).get("z", []), [O["z1"], O["z2"]]),
        "printed_with_lugs envelope x[-9,105], y[-6,51], z[-14.0,16.1]")
    chk(eq_list(E.get("with_fasteners", {}).get("x", []), [-9.0, 105.0])
        and eq_list(E.get("with_fasteners", {}).get("y", []), [-6.0, 51.0])
        and eq_list(E.get("with_fasteners", {}).get("z", []),
                    [bolt["head_face_z"][0], nut["face_z"][1]]),
        "with_fasteners envelope x[-9,105], y[-6,51], z[-15.6,18.1]")
    pp = C.get("print_parts", [])
    npr = " ".join(C.get("not_printed", [])).lower()
    mat = str(C.get("material", "")).upper()
    chk(pp == ["Case_Front", "Case_Back"],
        f"only Case_Front and Case_Back are printed ({pp})")
    chk("m2.5 hex bolts" in npr and "m2.5 hex nuts" in npr and "strap" in npr,
        "not_printed lists bolts, nuts and head strap")
    chk("3D PRINTED" in mat and "CASE_FRONT" in mat and "CASE_BACK" in mat
        and "INTEGRAL" in mat and "NOT PRINTED" in mat,
        "material states only the shells are 3D printed, keepers integral, fasteners/strap not printed")
    pn = C.get("print_notes", [])
    chk(isinstance(pn, list) and len(pn) >= 5 and all(isinstance(x, str) and x.strip() for x in pn),
        f"casing print_notes recorded ({len(pn)} non-empty notes)")
    joined = " ".join(pn).lower()
    chk("case_front" in joined and "case_back" in joined and "strap" in joined
        and "aperture" in joined and "reat" in joined,
        "print_notes cover printed parts, strap keepers, aperture and reaming/clearances")
    chk(bool(C.get("open_items")), "casing open items recorded")


def check_svg() -> None:
    if not SVG_PATH.exists():
        chk(False, f"mockup SVG exists ({SVG_PATH.name})")
        return
    root = ET.fromstring(SVG_PATH.read_text(encoding="utf-8"))
    layout = json.loads(LAYOUT_PATH.read_text(encoding="utf-8"))
    chk(root.get("width") == "210mm" and root.get("height") == "297mm",
        f"SVG page A4 in real units: {root.get('width')} x {root.get('height')}")
    chk(root.get("viewBox") == "0 0 210 297",
        f"SVG viewBox maps 1 unit = 1 mm: {root.get('viewBox')}")
    rects = {r.get("id"): r for r in root.iter(f"{{{SVG_NS}}}rect") if r.get("id")}
    for view in ("front", "back"):
        r = rects.get(f"{view}-board-outline")
        ok = (r is not None and float(r.get("width")) == 96.0
              and float(r.get("height")) == 48.0)
        chk(ok, f"{view} board outline drawn 96 x 48 mm at 1:1")

    fx, fy = VIEW_FRONT
    cam = layout["camera"]
    co = rects.get("front-camera-outline")
    ok = (co is not None and float(co.get("x")) == fx + cam["outline"]["x1"]
          and float(co.get("y")) == fy + cam["outline"]["y1"]
          and float(co.get("width")) == 25.0 and float(co.get("height")) == 25.0)
    chk(ok, "front camera outline drawn 25 x 25 mm at board (7.5,11.5)..(32.5,36.5)")

    uc = cam["mechanics"]["usb_connector"]
    ur = rects.get("front-camera-usb-connector")
    ok = (ur is not None
          and abs(float(ur.get("x")) - (fx + uc["x_range"][0])) < 1e-6
          and abs(float(ur.get("y")) - (fy + uc["y_range"][0])) < 1e-6
          and abs(float(ur.get("width")) - uc["body_mm"][0]) < 1e-6
          and abs(float(ur.get("height")) - uc["body_mm"][1]) < 1e-6)
    chk(ok, f"front camera USB-C connector rect drawn at board x {uc['x_range'][0]}.."
            f"{uc['x_range'][1]}, y {uc['y_range'][0]}..{uc['y_range'][1]} "
            f"({uc['body_mm'][0]} x {uc['body_mm'][1]} mm)")

    cas = layout["casing"]
    o = cas["outer_shell"]
    for view, (vx, vy) in (("front", VIEW_FRONT), ("back", VIEW_BACK)):
        r = rects.get(f"{view}-casing-outer-outline")
        ok = (r is not None and abs(float(r.get("x")) - (vx + o["x1"])) < 1e-6
              and abs(float(r.get("y")) - (vy + o["y1"])) < 1e-6
              and abs(float(r.get("width")) - o["width"]) < 1e-6
              and abs(float(r.get("height")) - o["height"]) < 1e-6
              and bool(r.get("stroke-dasharray")))
        chk(ok, f"{view} dashed casing outer outline drawn 102 x 54 mm at layout x[-3,99], y[-3,51]")

    ca = cas["camera_aperture"]
    ap = next((c for c in root.iter(f"{{{SVG_NS}}}circle")
               if c.get("id") == "front-casing-camera-aperture"), None)
    chk(ap is not None and abs(float(ap.get("cx")) - (fx + ca["center"][0])) < 1e-6
        and abs(float(ap.get("cy")) - (fy + ca["center"][1])) < 1e-6
        and abs(float(ap.get("r")) - ca["radius"]) < 1e-6,
        f"front view draws Ø26 camera aperture circle at board ({ca['center'][0]:g},{ca['center'][1]:g})")

    cu = cas["camera_usb_opening"]
    r = rects.get("front-casing-camera-usb-opening")
    ok = (r is not None and abs(float(r.get("x")) - (fx + cu["x_range"][0])) < 1e-6
          and abs(float(r.get("y")) - (fy + cu["y_range"][0])) < 1e-6
          and abs(float(r.get("width")) - (cu["x_range"][1] - cu["x_range"][0])) < 1e-6
          and abs(float(r.get("height")) - (cu["y_range"][1] - cu["y_range"][0])) < 1e-6)
    chk(ok, "front view draws camera USB-C casing wall opening (left wall x[-3,-1], y[19,29])")

    eu = cas["esp32_usb_opening"]
    r = rects.get("back-casing-esp32-usb-opening")
    ok = (r is not None and abs(float(r.get("x")) - (VIEW_BACK[0] + eu["x_range"][0])) < 1e-6
          and abs(float(r.get("y")) - (VIEW_BACK[1] + eu["y_range"][0])) < 1e-6
          and abs(float(r.get("width")) - (eu["x_range"][1] - eu["x_range"][0])) < 1e-6
          and abs(float(r.get("height")) - (eu["y_range"][1] - eu["y_range"][0])) < 1e-6)
    chk(ok, "back view draws ESP32 USB casing wall opening (right wall x[97,99], y[19,29])")

    for side in ("left", "right"):
        inst = cas["strap_keepers"]["instances"][side]["layout"]
        for part in ("bar", "top_strut", "bottom_strut", "opening"):
            b = inst[part]
            exp_id = f"front-casing-strap-{side}-{'opening' if part == 'opening' else part}"
            r = rects.get(exp_id)
            ok = (r is not None
                  and abs(float(r.get("x")) - (fx + b["x"][0])) < 1e-6
                  and abs(float(r.get("y")) - (fy + b["y"][0])) < 1e-6
                  and abs(float(r.get("width")) - (b["x"][1] - b["x"][0])) < 1e-6
                  and abs(float(r.get("height")) - (b["y"][1] - b["y"][0])) < 1e-6)
            chk(ok, f"front view draws casing strap keeper {side} {part} at layout "
                    f"x{b['x']} y{b['y']} ({b['x'][1] - b['x'][0]:g} x {b['y'][1] - b['y'][0]:g} mm)")

    ant = layout["zones"]["antenna_keepout"]
    for view, (vx, vy) in (("front", VIEW_FRONT), ("back", VIEW_BACK)):
        r = rects.get(f"{view}-antenna-keepout")
        ok = (r is not None and abs(float(r.get("x")) - (vx + ant["x1"])) < 1e-6
              and abs(float(r.get("y")) - (vy + ant["y1"])) < 1e-6
              and float(r.get("width")) == ant["x2"] - ant["x1"]
              and float(r.get("height")) == ant["y2"] - ant["y1"])
        chk(ok, f"{view} antenna keep-out drawn 9.5 x 28 mm at board (37,10)")

    bars = [g for g in root.iter(f"{{{SVG_NS}}}line") if g.get("id") == "scale-bar-50mm"]
    ok = bool(bars) and abs(abs(float(bars[0].get("x2")) - float(bars[0].get("x1"))) - 50.0) < 1e-9
    chk(ok, "50 mm scale bar is exactly 50 mm long")

    side = rects.get("side-board-outline")
    ok = side is not None and float(side.get("width")) == 48.0 and float(side.get("height")) == 0.8
    chk(ok, "side profile board outline drawn 48 x 0.8 mm (1:2 of 96 x 1.6)")

    circles = {c.get("id"): c for c in root.iter(f"{{{SVG_NS}}}circle") if c.get("id")}
    holes = list(layout["mounting_holes"]) + list(layout["camera"]["mounting_holes"])
    for view, (vx, vy) in (("front", VIEW_FRONT), ("back", VIEW_BACK)):
        for h in holes:
            c = circles.get(f"{view}-hole-{h['ref']}")
            ok = (c is not None
                  and abs(float(c.get("cx")) - (vx + h["origin"][0])) < 1e-6
                  and abs(float(c.get("cy")) - (vy + h["origin"][1])) < 1e-6)
            chk(ok, f"{view} view draws hole {h['ref']} at board "
                    f"({h['origin'][0]:g}, {h['origin'][1]:g})")


def check_pdf() -> None:
    if not PDF_PATH.exists():
        chk(False, f"mockup PDF exists ({PDF_PATH.name})")
        return
    data = PDF_PATH.read_bytes()
    pat = rb"/MediaBox\s*\[\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\]"
    m = re.search(pat, data)
    if not m:
        for chunk in re.findall(rb"stream\r?\n(.*?)endstream", data, re.S):
            try:
                dec = zlib.decompress(chunk)
            except zlib.error:
                continue
            m = re.search(pat, dec)
            if m:
                break
    chk(m is not None, "PDF has a /MediaBox")
    if m:
        x0, y0, x1, y1 = (float(v) for v in m.groups())
        w, h = x1 - x0, y1 - y0
        ew, eh = PAGE_W / 25.4 * 72, PAGE_H / 25.4 * 72
        chk(abs(w - ew) < 1.0 and abs(h - eh) < 1.0,
            f"PDF page {w:.2f} x {h:.2f} pt = {w / 72 * 25.4:.2f} x {h / 72 * 25.4:.2f} mm (A4)")


def _read_pgm(path: Path) -> tuple[int, int, bytes]:
    data = path.read_bytes()
    fields: list[bytes] = []
    i = 0
    while len(fields) < 4:
        while i < len(data) and data[i:i + 1].isspace():
            i += 1
        if data[i:i + 1] == b"#":
            while i < len(data) and data[i:i + 1] != b"\n":
                i += 1
            continue
        j = i
        while j < len(data) and not data[j:j + 1].isspace():
            j += 1
        fields.append(data[i:j])
        i = j
    i += 1
    w, h = int(fields[1]), int(fields[2])
    return w, h, data[i:]


def _dark_span(px: bytes, w: int, h: int, band: range, span: range, *,
               horizontal: bool, threshold: int = 100) -> int:
    lo, hi = None, None
    for fixed in band:
        for t in span:
            v = px[fixed * w + t] if horizontal else px[t * w + fixed]
            if v < threshold:
                lo = t if lo is None else min(lo, t)
                hi = t if hi is None else max(hi, t)
    return 0 if lo is None or hi is None else hi - lo


def check_pdf_physical() -> None:
    """Render the PDF headlessly and measure real distances in pixels (10 px/mm)."""
    if not PDF_PATH.exists() or not shutil.which("pdftoppm"):
        print("SKIP pdftoppm or PDF missing; physical PDF measurement skipped")
        return
    with tempfile.TemporaryDirectory(prefix="auris-headpiece-") as tmp:
        prefix = Path(tmp) / "page"
        subprocess.run(["pdftoppm", "-r", "254", "-gray", "-singlefile",
                        "-f", "1", "-l", "1", str(PDF_PATH), str(prefix)],
                       check=True)
        pgm = prefix.with_suffix(".pgm")
        w, h, px = _read_pgm(pgm)
        chk(abs(w - 2100) <= 2 and abs(h - 2970) <= 2,
            f"rendered PDF is {w} x {h} px at 254 dpi (nominal 2100 x 2970)")
        px_per_mm = w / 210.0
        fx, fy = VIEW_FRONT
        # 50 mm scale bar at page (145..195, 19) mm
        bar = _dark_span(px, w, h, range(int(18.5 * px_per_mm), int(19.6 * px_per_mm)),
                         range(int(144.0 * px_per_mm), int(196.5 * px_per_mm)), horizontal=True)
        chk(abs(bar - 50 * px_per_mm) <= 3,
            f"50 mm scale bar spans {bar} px = {bar / px_per_mm:.2f} mm")
        # front board outline top edge at y = fy (42 mm), x 25..121 mm
        width = _dark_span(px, w, h,
                           range(int((fy - 0.5) * px_per_mm), int((fy + 0.6) * px_per_mm)),
                           range(int((fx - 0.5) * px_per_mm), int((fx + 96.5) * px_per_mm)),
                           horizontal=True)
        chk(abs(width - 96 * px_per_mm) <= 4,
            f"front board width spans {width} px = {width / px_per_mm:.2f} mm")
        # left board edge at x = fx (25 mm), y 42..90 mm
        height = _dark_span(px, w, h,
                            range(int((fx - 0.5) * px_per_mm), int((fx + 0.6) * px_per_mm)),
                            range(int((fy - 0.5) * px_per_mm), int((fy + 48.5) * px_per_mm)),
                            horizontal=False)
        chk(abs(height - 48 * px_per_mm) <= 4,
            f"front board height spans {height} px = {height / px_per_mm:.2f} mm")


def check_against_kicad() -> None:
    try:
        import pcbnew  # type: ignore
    except Exception:
        print("SKIP pcbnew not importable; KiCad footprint cross-check skipped")
        return
    if not PCB_PATH.exists():
        print(f"SKIP {PCB_PATH.name} not found; KiCad footprint cross-check skipped")
        return
    layout = json.loads(LAYOUT_PATH.read_text(encoding="utf-8"))
    wanted = {c["ref"]: c["courtyard_offsets"] for c in layout["components"]}
    wanted["CAM1"] = layout["camera"]["courtyard_offsets"]
    b = pcbnew.LoadBoard(str(PCB_PATH))
    T = pcbnew.ToMM
    seen = set()
    for fp in b.GetFootprints():
        ref = fp.GetReference()
        if ref not in wanted:
            continue
        seen.add(ref)
        ox, oy = T(fp.GetPosition().x), T(fp.GetPosition().y)
        xs, ys = [], []
        for g in fp.GraphicalItems():
            if "Courtyard" in g.GetLayerName():
                bb = g.GetBoundingBox()
                xs += [T(bb.GetLeft()), T(bb.GetRight())]
                ys += [T(bb.GetTop()), T(bb.GetBottom())]
        got = {"x": [min(xs) - ox, max(xs) - ox], "y": [min(ys) - oy, max(ys) - oy]}
        exp = wanted[ref]
        ok = all(abs(a - e) < 0.02 for ax in ("x", "y")
                 for a, e in zip(got[ax], exp[ax]))
        chk(ok, f"{ref:4s} courtyard offsets match headpiece.kicad_pcb ({got} vs {exp})")
    chk(seen == set(wanted),
        f"every component + CAM1 found in headpiece.kicad_pcb ({sorted(set(wanted) - seen)} missing)")

    # Fab geometry cross-checks: camera USB-C rect and U1 body vs USB feature
    def fab_rects(fp):
        out = []
        for g in fp.GraphicalItems():
            if isinstance(g, pcbnew.PCB_SHAPE) and "Fab" in g.GetLayerName():
                bb = g.GetBoundingBox()
                half = T(g.GetWidth()) / 2
                out.append((T(bb.GetLeft()) + half, T(bb.GetTop()) + half,
                            T(bb.GetRight()) - half, T(bb.GetBottom()) - half))
        return out

    by_ref = {fp.GetReference(): fp for fp in b.GetFootprints()}
    uc = layout["camera"]["mechanics"]["usb_connector"]
    rects_cam = fab_rects(by_ref["CAM1"])
    usb_r = next((r for r in rects_cam
                  if abs((r[2] - r[0]) - uc["body_mm"][0]) < 0.03
                  and abs((r[3] - r[1]) - uc["body_mm"][1]) < 0.03), None)
    chk(usb_r is not None
        and abs(usb_r[0] - uc["x_range"][0]) < 0.03
        and abs(usb_r[2] - uc["x_range"][1]) < 0.03
        and abs(usb_r[1] - uc["y_range"][0]) < 0.03
        and abs(usb_r[3] - uc["y_range"][1]) < 0.03,
        f"CAM1 footprint USB-C Fab rect {usb_r} matches layout JSON x_range "
        f"{uc['x_range']} / y_range {uc['y_range']} (center {uc['center']})")

    u1 = next(c for c in layout["components"] if c["ref"] == "U1")
    br = u1["body_rect"]
    rects_u1 = fab_rects(by_ref["U1"])
    body_r = next((r for r in rects_u1
                   if abs((r[2] - r[0]) - br["width"]) < 0.03
                   and abs((r[3] - r[1]) - br["height"]) < 0.03), None)
    usb_feat = next((r for r in rects_u1
                     if abs((r[2] - r[0]) - 2.0) < 0.03
                     and abs((r[3] - r[1]) - 8.0) < 0.03), None)
    chk(body_r is not None
        and all(abs(a - b) < 0.03 for a, b in zip(body_r,
                (br["x1"], br["y1"], br["x2"], br["y2"]))),
        f"U1 footprint Fab body rect {body_r} matches layout JSON body_rect "
        f"({br['x1']},{br['y1']})-({br['x2']},{br['y2']})")
    chk(usb_feat is not None
        and all(abs(a - b) < 0.03 for a, b in zip(usb_feat, (92.0, 20.0, 94.0, 28.0))),
        f"U1 footprint USB feature rect {usb_feat} is x 92..94, y 20..28")
    chk(body_r is not None and usb_feat is not None
        and body_r[2] <= usb_feat[0] + 1e-6,
        "U1 Fab body (ends at x=92) does not overlap the USB feature (starts at x=92)")


def main() -> int:
    print("== layout ==")
    check_layout()
    print("\n== casing ==")
    check_casing()
    print("\n== mockup SVG ==")
    check_svg()
    print("\n== mockup PDF ==")
    check_pdf()
    print("\n== mockup PDF physical scale (headless render) ==")
    check_pdf_physical()
    print("\n== KiCad footprint cross-check ==")
    check_against_kicad()
    print(f"\nDone; failures: {len(fails)}")
    return 1 if fails else 0


if __name__ == "__main__":
    raise SystemExit(main())
