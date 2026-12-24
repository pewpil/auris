#!/usr/bin/env python3
"""Generate the 1:1 printable provisional mockup for the Auris headpiece carrier.

Run from anywhere:

    python3 electronics/headpiece/layout/generate_mockup.py

Reads headpiece-layout.json (same directory) and writes headpiece-mockup.svg and,
when rsvg-convert is available, headpiece-mockup.pdf next to it. The page is A4
portrait and every drawing unit is one millimetre (viewBox "0 0 210 297"), so the
96 x 48 mm board outline measures exactly 96 x 48 mm on paper at 100 %.

Standard library only. All paths resolve relative to this file (no absolute paths).
"""
from __future__ import annotations

import json
import math
import re
import shutil
import subprocess
import sys
import xml.etree.ElementTree as ET
import zlib
from pathlib import Path
from xml.sax.saxutils import escape

HERE = Path(__file__).resolve().parent
JSON_PATH = HERE / "headpiece-layout.json"
SVG_PATH = HERE / "headpiece-mockup.svg"
PDF_PATH = HERE / "headpiece-mockup.pdf"

PAGE_W, PAGE_H = 210.0, 297.0        # A4 portrait, mm
BOARD_W, BOARD_H = 96.0, 48.0        # board outline, mm
VIEW_FRONT = (30.0, 45.0)            # page position of the front view board origin, mm
VIEW_BACK = (30.0, 123.0)            # page position of the back view board origin, mm
SVG_NS = "http://www.w3.org/2000/svg"

INK = "#111111"
RED = "#cc2222"
BLUE = "#1f5fbf"
GREEN = "#0b6e4f"
ORANGE = "#d97706"
PURPLE = "#7c3aed"
GREY = "#8a8a8a"

_parts: list[str] = []


def _num(v: float) -> str:
    s = f"{v:.3f}".rstrip("0").rstrip(".")
    return s if s else "0"


def rect(x: float, y: float, w: float, h: float, *, fill="none", stroke=INK,
         sw=0.3, dash=None, opacity=None, rx=None, ident=None) -> None:
    attrs = [f'x="{_num(x)}"', f'y="{_num(y)}"', f'width="{_num(w)}"',
             f'height="{_num(h)}"', f'fill="{fill}"', f'stroke="{stroke}"',
             f'stroke-width="{_num(sw)}"']
    if dash:
        attrs.append(f'stroke-dasharray="{dash}"')
    if opacity is not None:
        attrs.append(f'fill-opacity="{_num(opacity)}"')
    if rx is not None:
        attrs.append(f'rx="{_num(rx)}"')
    if ident:
        attrs.append(f'id="{ident}"')
    _parts.append(f'<rect {" ".join(attrs)}/>')


def line(x1: float, y1: float, x2: float, y2: float, *, stroke=INK, sw=0.3,
         dash=None, ident=None) -> None:
    attrs = [f'x1="{_num(x1)}"', f'y1="{_num(y1)}"', f'x2="{_num(x2)}"',
             f'y2="{_num(y2)}"', f'stroke="{stroke}"', f'stroke-width="{_num(sw)}"']
    if dash:
        attrs.append(f'stroke-dasharray="{dash}"')
    if ident:
        attrs.append(f'id="{ident}"')
    _parts.append(f'<line {" ".join(attrs)}/>')


def polygon(points: list[tuple[float, float]], *, fill="none", stroke=INK,
            sw=0.3, dash=None, opacity=None) -> None:
    pts = " ".join(f"{_num(x)},{_num(y)}" for x, y in points)
    extra = f' fill-opacity="{_num(opacity)}"' if opacity is not None else ""
    dash_attr = f' stroke-dasharray="{dash}"' if dash else ""
    _parts.append(f'<polygon points="{pts}" fill="{fill}" stroke="{stroke}" '
                  f'stroke-width="{_num(sw)}"{dash_attr}{extra}/>')


def circle(cx: float, cy: float, r: float, *, fill="none", stroke=INK, sw=0.3,
           dash=None, ident=None) -> None:
    dash_attr = f' stroke-dasharray="{dash}"' if dash else ""
    id_attr = f' id="{ident}"' if ident else ""
    _parts.append(f'<circle cx="{_num(cx)}" cy="{_num(cy)}" r="{_num(r)}" '
                  f'fill="{fill}" stroke="{stroke}" stroke-width="{_num(sw)}"{dash_attr}{id_attr}/>')


def text(x: float, y: float, s: str, size: float = 3.0, *, anchor="start",
         weight="normal", fill=INK, style="normal", rot=None) -> None:
    tr = f' transform="rotate({_num(rot)} {_num(x)} {_num(y)})"' if rot is not None else ""
    _parts.append(
        f'<text x="{_num(x)}" y="{_num(y)}" font-family="DejaVu Sans, Helvetica, Arial, sans-serif" '
        f'font-size="{_num(size)}" text-anchor="{anchor}" font-weight="{weight}" '
        f'font-style="{style}" fill="{fill}"{tr}>{escape(s)}</text>')


def text_c(x: float, cy: float, s: str, size: float = 3.0, **kw) -> None:
    """Text centred vertically on cy (baseline approximation, no dominant-baseline)."""
    text(x, cy + size * 0.35, s, size, **kw)


def dim_h(x1: float, x2: float, y: float, label: str) -> None:
    line(x1, y, x2, y, sw=0.25)
    for x in (x1, x2):
        line(x, y - 1.2, x, y + 1.2, sw=0.25)
    text_c((x1 + x2) / 2, y - 2.6, label, 2.6, anchor="middle")


def dim_v(y1: float, y2: float, x: float, label: str) -> None:
    line(x, y1, x, y2, sw=0.25)
    for y in (y1, y2):
        line(x - 1.2, y, x + 1.2, y, sw=0.25)
    mid = (y1 + y2) / 2
    text(x - 2.0, mid, label, 2.6, anchor="middle", rot=-90)


def load_layout() -> dict:
    with JSON_PATH.open(encoding="utf-8") as fh:
        return json.load(fh)


def draw_hole(ox: float, oy: float, view: str, ref: str, x: float, y: float,
              drill: float, note: str = "") -> None:
    circle(ox + x, oy + y, drill / 2 + 0.35, stroke=INK, sw=0.3)
    circle(ox + x, oy + y, drill / 2, fill="#fbfbf6", stroke=INK, sw=0.4,
           ident=f"{view}-hole-{ref}")
    left = x < BOARD_W / 2
    text_c(ox + x + (2.6 if left else -2.6), oy + y, ref, 1.9,
           anchor="start" if left else "end", fill=INK)
    if note:
        text_c(ox + x + (5.4 if left else -5.4), oy + y + 1.8, note, 1.3,
               anchor="start" if left else "end", fill="#555555")


def draw_board(ox: float, oy: float, layout: dict, *, view: str) -> None:
    """Draw one 1:1 board view. (ox, oy) is the board origin on the page."""
    zones = layout["zones"]
    cam_zone = zones["camera_mount"]
    ant = zones["antenna_keepout"]
    cam = layout["camera"]
    comps = layout["components"]
    by_ref = {c["ref"]: c for c in comps}

    cas = layout.get("casing")

    # provisional casing outer outline (dashed, outside the board)
    if cas:
        o = cas["outer_shell"]
        rect(ox + o["x1"], oy + o["y1"], o["x2"] - o["x1"], o["y2"] - o["y1"],
             fill="none", stroke=GREY, sw=0.35, dash="2 1.2",
             ident=f"{view}-casing-outer-outline")
        if view == "front":
            ca = cas["camera_aperture"]
            circle(ox + ca["center"][0], oy + ca["center"][1], ca["radius"],
                   stroke=PURPLE, sw=0.4, dash="1.5 0.9",
                   ident="front-casing-camera-aperture")
            cu = cas["camera_usb_opening"]
            rect(ox + cu["x_range"][0], oy + cu["y_range"][0],
                 cu["x_range"][1] - cu["x_range"][0],
                 cu["y_range"][1] - cu["y_range"][0],
                 fill=PURPLE, opacity=0.25, stroke=PURPLE, sw=0.4,
                 ident="front-casing-camera-usb-opening")
        else:
            eu = cas["esp32_usb_opening"]
            rect(ox + eu["x_range"][0], oy + eu["y_range"][0],
                 eu["x_range"][1] - eu["x_range"][0],
                 eu["y_range"][1] - eu["y_range"][0],
                 fill=PURPLE, opacity=0.25, stroke=PURPLE, sw=0.4,
                 ident="back-casing-esp32-usb-opening")

    # board body
    rect(ox, oy, BOARD_W, BOARD_H, fill="#fbfbf6", stroke=INK, sw=0.45,
         ident=f"{view}-board-outline")

    # camera mechanical zone / CAM1 outline (front side; shown faint on back too)
    rect(ox + cam_zone["x1"], oy + cam_zone["y1"],
         cam_zone["x2"] - cam_zone["x1"], cam_zone["y2"] - cam_zone["y1"],
         fill=ORANGE, opacity=0.12, stroke=ORANGE, sw=0.35, dash="1.6 0.9",
         ident=f"{view}-camera-zone")

    # antenna keep-out on both layers
    rect(ox + ant["x1"], oy + ant["y1"],
         ant["x2"] - ant["x1"], ant["y2"] - ant["y1"],
         fill=BLUE, opacity=0.12, stroke=BLUE, sw=0.35, dash="1.6 0.9",
         ident=f"{view}-antenna-keepout")

    if view == "front":
        # CAM1 25 x 25 outline (same as camera zone bounds)
        co = cam["outline"]
        rect(ox + co["x1"], oy + co["y1"], co["width"], co["height"],
             fill="none", stroke=ORANGE, sw=0.55, ident="front-camera-outline")
        ccx, ccy = cam["mechanics"]["lens"]["center"]
        circle(ox + ccx, oy + ccy, cam["mechanics"]["lens"]["barrel_diameter_mm"] / 2,
               stroke=ORANGE, sw=0.35, dash="1.2 0.8", ident="front-camera-lens")
        circle(ox + ccx, oy + ccy, 1.0, fill=ORANGE, stroke=ORANGE, sw=0.1)
        line(ox + ccx - 2.5, oy + ccy, ox + ccx + 2.5, oy + ccy, stroke=ORANGE, sw=0.15)
        line(ox + ccx, oy + ccy - 2.5, ox + ccx, oy + ccy + 2.5, stroke=ORANGE, sw=0.15)
        # assumed USB-C connector on the module -x edge, from canonical bounds
        uc = cam["mechanics"]["usb_connector"]
        if "x_range" in uc and "y_range" in uc:
            ux1, ux2 = uc["x_range"]
            uy1, uy2 = uc["y_range"]
        else:
            bw, bh = uc["body_mm"]
            cx, cy = uc["center"]
            if uc.get("edge") == "-x":
                ux1, ux2 = co["x1"], co["x1"] + bw
            else:
                ux1, ux2 = cx - bw / 2, cx + bw / 2
            uy1, uy2 = cy - bh / 2, cy + bh / 2
        rect(ox + ux1, oy + uy1, ux2 - ux1, uy2 - uy1, fill=ORANGE, opacity=0.30,
             stroke=ORANGE, sw=0.3, ident="front-camera-usb-connector")
        text(ox + 20.0, oy + 39.2,
             "CAM1 OV9281 (FRONT, MECH ONLY)", 1.4,
             anchor="middle", fill=ORANGE)
        text(ox + 20.0, oy + 41.4, "assumed 25x25, lens (20,24)",
             1.25, anchor="middle", fill=ORANGE)
        text(ox + 20.0, oy + 9.3, "CAMERA MOUNT ZONE (front)", 1.7,
             anchor="middle", fill=ORANGE)
    else:
        text(ox + 20.0, oy + 9.3, "CAMERA MOUNT ZONE (behind here)", 1.6,
             anchor="middle", fill=ORANGE)

    # integral Case_Front strap keepers on the front view (outside the board)
    if view == "front" and cas:
        sk = cas["strap_keepers"]
        for side in ("left", "right"):
            inst = sk["instances"][side]["layout"]
            for part in ("bar", "top_strut", "bottom_strut"):
                r = inst[part]
                rect(ox + r["x"][0], oy + r["y"][0], r["x"][1] - r["x"][0],
                     r["y"][1] - r["y"][0], fill=GREY, opacity=0.30, stroke=INK,
                     sw=0.3, ident=f"front-casing-strap-{side}-{part}")
            op = inst["opening"]
            rect(ox + op["x"][0], oy + op["y"][0], op["x"][1] - op["x"][0],
                 op["y"][1] - op["y"][0], fill=GREEN, opacity=0.18, stroke=GREEN,
                 sw=0.3, dash="0.8 0.6", ident=f"front-casing-strap-{side}-opening")
            opcx = (op["x"][0] + op["x"][1]) / 2
            opcy = (op["y"][0] + op["y"][1]) / 2
            text(ox + opcx, oy + opcy, "STRAP", 1.0, anchor="middle", fill=GREEN, rot=-90)

    if view == "front":
        text(ox + (ant["x1"] + ant["x2"]) / 2, oy + 39.0, "ANTENNA", 1.6,
             anchor="middle", fill=BLUE)
        text(ox + (ant["x1"] + ant["x2"]) / 2, oy + 41.0, "KEEP-OUT", 1.6,
             anchor="middle", fill=BLUE)
    else:
        text(ox + (ant["x1"] + ant["x2"]) / 2, oy + 39.0, "ANTENNA", 1.6,
             anchor="middle", fill=BLUE)
        text(ox + (ant["x1"] + ant["x2"]) / 2, oy + 41.0, "KEEP-OUT", 1.6,
             anchor="middle", fill=BLUE)

    # components: current side solid, other side faint for reference
    for c in comps:
        cy = c["courtyard"]
        on_view = c["side"] == ("F" if view == "front" else "B")
        if not on_view:
            if view == "front" and c["side"] == "B":
                rect(ox + cy["x1"], oy + cy["y1"], cy["x2"] - cy["x1"],
                     cy["y2"] - cy["y1"], stroke=BLUE, sw=0.25, dash="1 1")
                text_c(ox + (cy["x1"] + cy["x2"]) / 2, oy + (cy["y1"] + cy["y2"]) / 2,
                       "U1 ESP32 (BACK)", 2.0, anchor="middle", fill=BLUE)
                text_c(ox + (cy["x1"] + cy["x2"]) / 2, oy + (cy["y1"] + cy["y2"]) / 2 + 2.4,
                       "USB at +x edge", 1.5, anchor="middle", fill=BLUE)
            continue
        main = c["ref"] in ("U1", "U2", "U3")
        rect(ox + cy["x1"], oy + cy["y1"], cy["x2"] - cy["x1"],
             cy["y2"] - cy["y1"],
             stroke=GREEN if c["side"] == "F" else BLUE,
             sw=0.45 if main else 0.3, dash=None if main else "1.4 0.7")
        cx = (cy["x1"] + cy["x2"]) / 2
        cyy = (cy["y1"] + cy["y2"]) / 2
        label = {
            "U1": "U1 ESP32 DevKit (BACK)",
            "U2": "U2 GY-521 IMU",
            "U3": "U3 GY-271 MAG",
            "C1": "C1 100nF",
            "C2": "C2 100nF",
            "C3": "C3 100uF",
            "R1": "R1 4.7k DNP",
            "R2": "R2 4.7k DNP",
        }.get(c["ref"], c["ref"])
        text_c(ox + cx, oy + cyy, label, 2.2 if main else 1.7, anchor="middle",
               fill=BLUE if c["side"] == "B" else INK)
        if c["ref"] in ("U1",):
            # USB connector at +x edge
            rect(ox + 92.0, oy + 20.5, 3.5, 7.0, fill=BLUE, opacity=0.25,
                 stroke=BLUE, sw=0.3)
            text(ox + 92.0, oy + 19.4, "USB", 1.5, fill=BLUE)

    # mounting holes H1-H4 (Ø2.8 NPTH) and camera holes H5-H8 (Ø2.2 NPTH)
    for mh in layout["mounting_holes"]:
        draw_hole(ox, oy, view, mh["ref"], mh["origin"][0], mh["origin"][1],
                  mh["drill"])
    for mh in cam["mounting_holes"]:
        draw_hole(ox, oy, view, mh["ref"], mh["origin"][0], mh["origin"][1],
                  mh["drill"])

    # dimensions (front view)
    if view == "front":
        text(ox + 1.0, oy + 2.6, "FRONT = camera / outward side (+z)", 1.8, fill=GREEN)
    else:
        text(ox + 1.0, oy + 2.6, "BACK = head side (board frame; +x right)", 1.8, fill=BLUE)


def draw_side_profile(sx: float, sy: float, layout: dict) -> None:
    """Schematic side profile at 1:2: front/camera side up, back/head side down."""
    k = 0.5
    cam = layout["camera"]
    mech = cam["mechanics"]
    comps = {c["ref"]: c for c in layout["components"]}
    th = 1.6 * k                         # 0.8 mm at 1:2
    top = sy                             # front face
    back = sy + th                       # back face

    # board edge (48 x 0.8 mm at 1:2)
    rect(sx, top, BOARD_W * k, th, fill="#deded6", stroke=INK, sw=0.35,
         ident="side-board-outline")
    text(sx, top - 10.5, "FRONT (camera / outward, +z)", 1.7, fill=GREEN)
    text(sx, back + 9.5, "BACK (head side)", 1.7, fill=BLUE)

    # camera assembly on the front at x 7.5..32.5, z 5.6..12.2
    co = cam["outline"]
    cam_x1 = sx + co["x1"] * k
    cam_x2 = sx + co["x2"] * k
    stand = mech["standoff_height_mm"] * k
    mod_th = mech["module_board_thickness_mm"] * k
    mod_back = top - stand
    mod_front = mod_back - mod_th
    lens_h = mech["lens"]["height_above_module_mm"] * k
    lens_w = mech["lens"]["barrel_diameter_mm"] * k
    # standoffs (two shown)
    for fx in (0.25, 0.75):
        x = cam_x1 + (cam_x2 - cam_x1) * fx
        line(x, top, x, mod_back, stroke=ORANGE, sw=0.6)
    rect(cam_x1, mod_front, cam_x2 - cam_x1, mod_th, fill=ORANGE, opacity=0.25,
         stroke=ORANGE, sw=0.35, ident="side-camera-board")
    ccx = sx + cam["mechanics"]["lens"]["center"][0] * k
    rect(ccx - lens_w / 2, mod_front - lens_h, lens_w, lens_h,
         fill=ORANGE, opacity=0.18, stroke=ORANGE, sw=0.3, ident="side-camera-lens")
    # lens centerline pointing +z
    line(ccx, mod_front - lens_h - 1.5, ccx, mod_front - lens_h - 4.0,
         stroke=ORANGE, sw=0.3, dash="1.2 0.8")
    polygon([(ccx, mod_front - lens_h - 4.0),
             (ccx - 0.9, mod_front - lens_h - 2.6),
             (ccx + 0.9, mod_front - lens_h - 2.6)],
            fill=ORANGE, stroke=ORANGE, sw=0.15)
    text(sx + 44.0, mod_front - lens_h + 0.8,
         "CAM1: 4.0 mm standoffs, 1.6 mm board,", 1.5, fill=ORANGE)
    text(sx + 44.0, mod_front - lens_h + 3.2,
         "~5 mm lens; looks +z (all assumed)", 1.5, fill=ORANGE)

    # U1 on the back: Fab body 52 x 29 mm (layout x 40..92), protruding ~11 mm
    u1 = comps["U1"].get("body_rect") or comps["U1"]["courtyard"]
    ux1 = sx + u1["x1"] * k
    ux2 = sx + u1["x2"] * k
    uh = 11.0 * k
    rect(ux1, back, ux2 - ux1, uh, fill=BLUE, opacity=0.15, stroke=BLUE, sw=0.35,
         ident="side-u1-blockout")
    text_c((ux1 + ux2) / 2, back + 2.4, "U1 Fab body 52x29 on back (~11 mm, assumed)",
           1.7, anchor="middle", fill=BLUE)

    # camera holes through the board (H5/H7 and H6/H8 overlap in side view)
    for hx in (10.0, 30.0):
        line(sx + hx * k, top - 1.2, sx + hx * k, back + 1.2, stroke=INK, sw=0.35)

    # legend
    lx = sx + 86.0  # clear of the side-profile camera/USB annotation
    lines = [
        ("SIDE PROFILE (schematic, 1:2)", True),
        ("board 1.6 mm thick (0.8 mm at 1:2)", False),
        ("CAM1 on front: 4.0 mm standoffs,", False),
        ("module board 1.6 mm, lens ~5 mm;", False),
        ("blockout z 5.6..12.2 (assumed)", False),
        ("U1 on back, protrudes ~11 mm;", False),
        ("blockout z -11.0..0 (assumed)", False),
        ("camera is mechanically mounted only;", False),
        ("its own USB-C cable goes to the host", False),
    ]
    for i, (s, b) in enumerate(lines):
        text(lx, sy - 12.0 + i * 3.3, s, 1.85, weight="bold" if b else "normal")


def build_svg(layout: dict) -> str:
    _parts.clear()
    cam = layout["camera"]

    # page frame
    rect(6, 6, PAGE_W - 12, PAGE_H - 12, stroke="#cccccc", sw=0.3)

    text(14, 15, "AURIS HEADPIECE - PROVISIONAL CARRIER LAYOUT (96 x 48 mm)", 3.9, weight="bold")
    text(14, 21.5,
         "PROVISIONAL - not fabrication. 96 x 48 mm headpiece carrier, 2-layer 1.6 mm FR4.",
         3.2, fill=RED, weight="bold")
    text(14, 27.5,
         "PRINT AT 100% / ACTUAL SIZE - A4 portrait - do not use 'fit to page' or any scaling.",
         3.0)
    text(14, 31.6,
         "After printing, measure the 50 mm scale bar at the top right; it must read exactly 50 mm.",
         3.0)

    # 50 mm scale bar, top right
    sbx, sby = 145.0, 19.0
    text(sbx, 14.8, "50 mm SCALE BAR", 2.6, weight="bold")
    line(sbx, sby, sbx + 50, sby, sw=0.5, ident="scale-bar-50mm")
    for i in range(6):
        x = sbx + i * 10
        line(x, sby - (2.0 if i % 5 == 0 else 1.2), x, sby + 2.0, sw=0.4)
        text(x, sby + 5.2, str(i * 10), 2.2, anchor="middle")
    rect(sbx, sby - 0.9, 10, 1.8, fill=INK, stroke="none")
    rect(sbx + 20, sby - 0.9, 10, 1.8, fill=INK, stroke="none")
    rect(sbx + 40, sby - 0.9, 10, 1.8, fill=INK, stroke="none")

    # front view
    fx, fy = VIEW_FRONT
    text(14, 36.8, "FRONT VIEW  (camera / outward side, +z out of page)", 3.2, weight="bold")
    draw_board(fx, fy, layout, view="front")
    dim_h(fx, fx + BOARD_W, fy + BOARD_H + 8.0, "96 mm")
    dim_v(fy, fy + BOARD_H, fx - 15.0, "48 mm")
    text(140.0, 48.0, "CAM1 OV9281 USB camera:", 2.5, weight="bold", fill=ORANGE)
    text(140.0, 52.2, "front side, 25x25 mm (assumed),", 2.2, fill=ORANGE)
    text(140.0, 56.0, "4x M2 NPTH H5-H8 (20x20).", 2.2, fill=ORANGE)
    text(140.0, 61.2, "Mechanical only: NO pads/nets", 2.2, weight="bold", fill=ORANGE)
    text(140.0, 65.0, "to ESP32/carrier. Own USB-C", 2.2, fill=ORANGE)
    text(140.0, 68.8, "cable direct to the Pi host.", 2.2, fill=ORANGE)

    casing_lines = [
        "CASING (PROVISIONAL): Case_Front + Case_Back",
        "Outer 102 x 54 mm, layout x -3..99, y -3..51",
        "2 mm wall, 1 mm board clearance, split Z=0.8",
        "Dashed = outer outline; strap keepers on Case_Front:",
        "L/R 22 x 4 mm openings (Z2..6), x[-7,-3]/[99,103]",
        "y[-4,18], for ~20 mm wide x <=4 mm elastic strap",
        "Camera aperture Ø26 at (20,24), front wall Z14.1..16.1",
        "Cam USB-C opening -X x[-3,-1] y[19,29] Z[6.5,11]",
        "ESP32 USB opening +X x[97,99] y[19,29] Z[-10.8,-6.5]",
        "4x M2.5 hex bolts/nuts at H1-H4 (not printed)",
    ]
    for i, ln in enumerate(casing_lines):
        text(140.0, 75.0 + i * 3.0, ln, 1.75,
             weight="bold" if i == 0 else "normal", fill="#444444" if i else RED)

    text(14, 106.0,
         "Front: CAM1 (left) mechanically mounted only; U2 head IMU and U3 magnetometer in the centre-right column;",
         2.5)
    text(14, 109.4,
         "C1/C2 decouple U2/U3, C3 bulk near U1 3V3, R1/R2 I2C pull-ups (DNP). Dashed grey = provisional casing outer outline and integral strap keepers.",
         2.5)

    # back view
    bx, by = VIEW_BACK
    text(14, 114.5, "BACK VIEW  (head side; board frame, +x right as in front view)", 3.2, weight="bold")
    draw_board(bx, by, layout, view="back")
    dim_h(bx, bx + BOARD_W, by + BOARD_H + 8.0, "96 mm")
    dim_v(by, by + BOARD_H, bx - 15.0, "48 mm")
    text(140.0, 126.0, "U1 ESP32 DevKit V1 (30-pin):", 2.5, weight="bold", fill=BLUE)
    text(140.0, 130.2, "back side (head side), rot 0,", 2.2, fill=BLUE)
    text(140.0, 134.0, "origin (66,24); USB feature 92..94", 2.2, fill=BLUE)
    text(140.0, 137.8, "at +x edge (board edge x=96).", 2.2, fill=BLUE)
    text(140.0, 143.0, "Antenna keep-out x 37..46.5,", 2.2, fill=BLUE)
    text(140.0, 146.8, "y 10..38: no copper either layer.", 2.2, fill=BLUE)
    text(14, 184.0,
         "Back: U1 ESP32 on the head side; its USB connector exits the +x edge through the Case_Back wall opening. Antenna keep-out spans both layers.",
         2.5)
    text(14, 187.4,
         "H1-H4 (Ø2.8 NPTH) take 4x M2.5 casing bolts through Case_Front/Case_Back bosses; integral side strap keepers are on Case_Front. H5-H8 mount the camera.",
         2.5)

    # side profile
    text(14, 197.0, "SIDE PROFILE  (front/camera side up, back/head side down)", 3.0, weight="bold")
    draw_side_profile(26.0, 212.0, layout)

    # component coordinate table
    ty = 232.0
    text(14, ty,
         "COMPONENT COORDINATES (mm, board frame: origin upper-left, +x right, +y down)", 2.5,
         weight="bold")
    tx = 14.0
    ty += 4.4
    text(tx, ty, "REF", 2.1, weight="bold")
    text(tx + 13, ty, "SIDE", 2.1, weight="bold")
    text(tx + 25, ty, "ORIGIN (x,y)", 2.1, weight="bold")
    text(tx + 54, ty, "COURTYARD (x1,y1)-(x2,y2)", 2.1, weight="bold")
    rows: list[tuple[str, str, tuple[float, float], dict]] = []
    for c in layout["components"]:
        rows.append((c["ref"], c["side"], tuple(c["origin"]), c["courtyard"]))
    cam_cy = cam["courtyard"]
    rows.append(("CAM1", cam["side"], tuple(cam["origin"]), cam_cy))
    rows.sort(key=lambda r: r[0])
    for i, (ref, side, origin, cy) in enumerate(rows):
        y = ty + 4.2 + i * 3.1
        text(tx, y, ref, 2.0)
        text(tx + 13, y, side, 2.0)
        text(tx + 25, y, f"({origin[0]:g}, {origin[1]:g})", 2.0)
        text(tx + 54, y, f"({cy['x1']:.2f},{cy['y1']:.2f})-({cy['x2']:.2f},{cy['y2']:.2f})", 2.0)
    ytab = ty + 4.2 + len(rows) * 3.1 + 2.0
    text(14, ytab,
         "Holes: H1-H4 Ø2.8 NPTH at (5,5),(91,5),(5,43),(91,43); H5-H8 Ø2.2 NPTH (CAM1 pads) at "
         "(10,14),(30,14),(10,34),(30,34).", 2.1)
    text(14, ytab + 3.4,
         "Casing: Case_Front + Case_Back provisional; strap keepers integral with Case_Front; 22 x 4 mm strap openings; M2.5 fasteners not printed.",
         2.1)
    text(14, ytab + 6.8,
         "Two direct host USB links only: CAM1 own USB-C cable + U1 DevKit USB cable. No hub, no camera net on this board.",
         2.1, weight="bold", fill=RED)

    body = "\n  ".join(_parts)
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        f'<svg xmlns="{SVG_NS}" width="{_num(PAGE_W)}mm" height="{_num(PAGE_H)}mm" '
        f'viewBox="0 0 {_num(PAGE_W)} {_num(PAGE_H)}">\n'
        f'  <title>Auris headpiece - provisional carrier layout mockup (1:1)</title>\n'
        f'  <desc>1:1 printable mockup, 96 x 48 mm carrier; front camera side and back head side; provisional casing outline and strap keepers. Units are millimetres.</desc>\n'
        f'  {body}\n</svg>\n'
    )


def verify_svg(svg_text: str) -> list[str]:
    errs: list[str] = []
    root = ET.fromstring(svg_text)
    if root.get("width") != "210mm" or root.get("height") != "297mm":
        errs.append(f"SVG size not A4 mm: {root.get('width')} x {root.get('height')}")
    if root.get("viewBox") != "0 0 210 297":
        errs.append(f"SVG viewBox not mm-mapped: {root.get('viewBox')}")
    rects = {r.get("id"): r for r in root.iter(f"{{{SVG_NS}}}rect") if r.get("id")}
    for view in ("front", "back"):
        r = rects.get(f"{view}-board-outline")
        if r is None:
            errs.append(f"missing {view} board outline")
        elif not (float(r.get("width")) == BOARD_W and float(r.get("height")) == BOARD_H):
            errs.append(f"{view} outline {r.get('width')} x {r.get('height')} != 96 x 48")
    bars = [g for g in root.iter(f"{{{SVG_NS}}}line") if g.get("id") == "scale-bar-50mm"]
    if not bars:
        errs.append("missing 50 mm scale bar")
    else:
        length = abs(float(bars[0].get("x2")) - float(bars[0].get("x1")))
        if abs(length - 50.0) > 1e-6:
            errs.append(f"scale bar is {length} mm, not 50")
    co = rects.get("front-camera-outline")
    if co is None:
        errs.append("missing front camera outline")
    elif not (float(co.get("width")) == 25.0 and float(co.get("height")) == 25.0):
        errs.append("front camera outline is not 25 x 25 mm")
    side = rects.get("side-board-outline")
    if side is None:
        errs.append("missing side-profile board outline")
    elif float(side.get("width")) != BOARD_W / 2 or float(side.get("height")) != 1.6 / 2:
        errs.append(f"side profile board is {side.get('width')} x {side.get('height')} mm, "
                    "expected 48 x 0.8 (1:2)")
    return errs


def _find_mediabox(data: bytes):
    pat = rb"/MediaBox\s*\[\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\]"
    m = re.search(pat, data)
    if m:
        return m
    for chunk in re.findall(rb"stream\r?\n(.*?)endstream", data, re.S):
        try:
            dec = zlib.decompress(chunk)
        except zlib.error:
            continue
        m = re.search(pat, dec)
        if m:
            return m
    return None


def verify_pdf(pdf_path: Path) -> list[str]:
    data = pdf_path.read_bytes()
    m = _find_mediabox(data)
    if not m:
        return ["no /MediaBox in PDF (even after decompressing object streams)"]
    x0, y0, x1, y1 = (float(v) for v in m.groups())
    w_pt, h_pt = x1 - x0, y1 - y0
    exp_w, exp_h = PAGE_W / 25.4 * 72, PAGE_H / 25.4 * 72
    errs = []
    if abs(w_pt - exp_w) > 1.0 or abs(h_pt - exp_h) > 1.0:
        errs.append(f"PDF MediaBox {w_pt:.2f} x {h_pt:.2f} pt != A4 {exp_w:.2f} x {exp_h:.2f}")
    return errs


def main() -> int:
    layout = load_layout()
    bo = layout["board"]["outline"]
    if bo["width"] != BOARD_W or bo["height"] != BOARD_H:
        print("JSON board outline is not 96 x 48 mm", file=sys.stderr)
        return 1
    svg = build_svg(layout)
    SVG_PATH.write_text(svg, encoding="utf-8")
    errs = verify_svg(svg)
    print(f"wrote {SVG_PATH.relative_to(HERE.parent.parent.parent)}")
    print("SVG: 210 x 297 mm page, board outline 96 x 48 mm, 50 mm scale bar -> "
          f"{'OK' if not errs else 'FAIL'}")

    converter = shutil.which("rsvg-convert")
    if converter:
        subprocess.run([converter, "-f", "pdf", "-o", str(PDF_PATH), str(SVG_PATH)], check=True)
        perrs = verify_pdf(PDF_PATH)
        errs += perrs
        print(f"wrote {PDF_PATH.relative_to(HERE.parent.parent.parent)} (rsvg-convert)")
        print(f"PDF: A4 page in mm -> {'OK' if not perrs else 'FAIL'}")
    else:
        print("rsvg-convert not found; SVG written, PDF skipped")

    for e in errs:
        print("FAIL " + e, file=sys.stderr)
    return 1 if errs else 0


if __name__ == "__main__":
    raise SystemExit(main())
