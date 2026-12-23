#!/usr/bin/env python3
"""Generate the 1:1 printable ergonomic mockup for the provisional handheld pointer.

Run from anywhere:

    python3 electronics/pointer/handheld/generate_mockup.py

Reads handheld-layout.json (same directory) and writes handheld-mockup.svg and,
when rsvg-convert is available, handheld-mockup.pdf next to it. The page is A4
portrait and every drawing unit is one millimetre (viewBox "0 0 210 297"), so the
board outline measures exactly 160 x 55 mm on paper when printed at 100%.

Standard library only. All paths resolve relative to this file (no absolute paths).
"""
from __future__ import annotations

import json
import re
import shutil
import subprocess
import sys
import xml.etree.ElementTree as ET
import zlib
from pathlib import Path
from xml.sax.saxutils import escape

HERE = Path(__file__).resolve().parent
JSON_PATH = HERE / "handheld-layout.json"
SVG_PATH = HERE / "handheld-mockup.svg"
PDF_PATH = HERE / "handheld-mockup.pdf"

PAGE_W, PAGE_H = 210.0, 297.0      # A4 portrait, mm
BOARD_W, BOARD_H = 160.0, 55.0     # board outline, mm
VIEW_FRONT = (25.0, 41.5)          # page position of the front view's board origin, mm
VIEW_BACK = (25.0, 120.0)          # page position of the back view's board origin, mm
SVG_NS = "http://www.w3.org/2000/svg"

INK = "#111111"
RED = "#cc2222"
BLUE = "#1f5fbf"
GREEN = "#0b6e4f"
ORANGE = "#d97706"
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


def text_rot(x: float, y: float, s: str, size: float = 2.0, *, fill=INK,
             anchor="middle") -> None:
    """Text rotated -90 deg about (x, y): reads bottom-to-top, centred on y."""
    _parts.append(
        f'<text x="{_num(x)}" y="{_num(y)}" font-family="DejaVu Sans, Helvetica, Arial, sans-serif" '
        f'font-size="{_num(size)}" text-anchor="{anchor}" fill="{fill}" '
        f'transform="rotate(-90 {_num(x)} {_num(y)})">{escape(s)}</text>')


def text(x: float, y: float, s: str, size: float = 3.0, *, anchor="start",
         weight="normal", fill=INK, style="normal") -> None:
    _parts.append(
        f'<text x="{_num(x)}" y="{_num(y)}" font-family="DejaVu Sans, Helvetica, Arial, sans-serif" '
        f'font-size="{_num(size)}" text-anchor="{anchor}" font-weight="{weight}" '
        f'font-style="{style}" fill="{fill}">{escape(s)}</text>')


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
    _parts.append(
        f'<text x="{_num(x - 2.0)}" y="{_num(mid)}" font-family="DejaVu Sans, Helvetica, Arial, sans-serif" '
        f'font-size="2.6" text-anchor="middle" fill="{INK}" '
        f'transform="rotate(-90 {_num(x - 2.0)} {_num(mid)})">{escape(label)}</text>')


def load_layout() -> dict:
    with JSON_PATH.open(encoding="utf-8") as fh:
        return json.load(fh)


def arrow(x1: float, y1: float, x2: float, y2: float, *, stroke=ORANGE, sw=0.4,
          head=2.0) -> None:
    import math
    dx, dy = x2 - x1, y2 - y1
    n = math.hypot(dx, dy) or 1.0
    ux, uy = dx / n, dy / n
    px, py = -uy, ux
    bx, by = x2 - ux * head, y2 - uy * head
    line(x1, y1, x2, y2, stroke=stroke, sw=sw)
    polygon([(x2, y2), (bx + px * head * 0.45, by + py * head * 0.45),
             (bx - px * head * 0.45, by - py * head * 0.45)],
            fill=stroke, stroke=stroke, sw=0.15)


def draw_board(ox: float, oy: float, layout: dict, *, view: str) -> None:
    """Draw one 1:1 board view. (ox, oy) is the board origin on the page."""
    zones = layout["zones"]
    red, blue = zones["red"], zones["tof_blue"]
    comps = layout["components"]
    ergo = layout["ergonomics"]
    clear_mm = ergo["bottom_edge_margin"]["value"]
    u1_margin_mm = ergo["u1_bottom_edge_margin"]["value"]
    by_ref = {c["ref"]: c for c in comps}

    # board body
    rect(ox, oy, BOARD_W, BOARD_H, fill="#fbfbf6", stroke=INK, sw=0.45,
         ident=f"{view}-board-outline")

    # zones (board coordinates map 1:1, y down, no flip)
    rect(ox + red["x1"], oy + red["y1"], red["x2"] - red["x1"], red["y2"] - red["y1"],
         fill=RED, opacity=0.10, stroke=RED, sw=0.3, dash="1.6 0.9")
    rect(ox + blue["x1"], oy + blue["y1"], blue["x2"] - blue["x1"], blue["y2"] - blue["y1"],
         fill=BLUE, opacity=0.14, stroke=BLUE, sw=0.3, dash="1.6 0.9")
    text(ox + red["x1"] + 1.5, oy + red["y2"] - 1.1, "RED ZONE - all non-ToF (front)",
         2.0, fill=RED)
    text(ox + (blue["x1"] + blue["x2"]) / 2, oy + blue["y2"] - 0.7, "BLUE ZONE - ToF only",
         1.6, anchor="middle", fill=BLUE)

    # grip / hand region
    grip = ergo["grip"]
    rect(ox + grip["x1"], oy + grip["y1"], grip["x2"] - grip["x1"], grip["y2"] - grip["y1"],
         fill=GREY, opacity=0.16, stroke=GREY, sw=0.3, dash="2 1.2", rx=6)
    text_c(ox + 135, oy + 54.2, "GRIP / HAND (palm around ESP32)", 2.1, anchor="middle",
           fill="#555555")
    _parts.append(
        f'<ellipse cx="{_num(ox + 137)}" cy="{_num(oy + 40.5)}" rx="15" ry="8.5" '
        f'fill="{GREY}" fill-opacity="0.10" stroke="{GREY}" stroke-width="0.3" stroke-dasharray="1.5 1"/>')

    # thumb reach envelope (button is left of the ESP32; thumb reaches left from the grip)
    thumb = ergo["thumb_button_zone"]
    tcx, tcy = thumb["center"]
    circle(ox + tcx, oy + tcy, thumb["radius"], stroke=ORANGE, sw=0.35, dash="1.8 1.1")
    text(ox + tcx, oy + tcy - thumb["radius"] - 2.4, "THUMB REACH", 2.1,
         anchor="middle", fill=ORANGE)
    text(ox + tcx, oy + tcy - thumb["radius"] + 2.6, "SW1 LEFT OF ESP32", 1.8,
         anchor="middle", fill=ORANGE)
    sw_cy = by_ref["SW1"]["courtyard"]
    u1_cy = by_ref["U1"]["courtyard"]
    arrow(ox + 121.0, oy + 40.2, ox + sw_cy["x2"] + 2.3, oy + 36.2, stroke=ORANGE, sw=0.45, head=2.4)
    text(ox + (121.0 + sw_cy["x2"] + 2.3) / 2, oy + 43.2, "thumb reaches left", 1.8,
         anchor="middle", fill=ORANGE)

    # clear board below the button (hand support; not covered by the ESP32)
    cb = ergo["clear_below_button"]
    rect(ox + cb["x1"], oy + cb["y1"], cb["x2"] - cb["x1"], cb["y2"] - cb["y1"],
         fill=GREEN, opacity=0.08, stroke=GREEN, sw=0.35, dash="1.2 0.7")
    cbx = (cb["x1"] + cb["x2"]) / 2
    text_c(ox + cbx, oy + 46.0, "CLEAR", 1.9, anchor="middle", fill=GREEN)
    text_c(ox + cbx, oy + 48.7, f"{clear_mm:.1f} mm", 2.0, anchor="middle", fill=GREEN)
    text_c(ox + cbx, oy + 51.3, "hand support", 1.75, anchor="middle", fill=GREEN)

    # USB edge marker at +x
    rect(ox + BOARD_W - 4.0, oy + 30.5, 4.0, 8.0, fill=ORANGE, opacity=0.25,
         stroke=ORANGE, sw=0.35)
    if view == "front":
        text(ox + BOARD_W + 2.0, oy + 34.8, "USB (+x edge)", 2.0, fill=ORANGE)

    # components: current side solid, other side faint for reference
    for c in comps:
        cy = c["courtyard"]
        on_view = c["side"] == ("F" if view == "front" else "B")
        if not on_view:
            if view == "front" and c["side"] == "B":
                rect(ox + cy["x1"], oy + cy["y1"], cy["x2"] - cy["x1"], cy["y2"] - cy["y1"],
                     stroke=BLUE, sw=0.25, dash="1 1")
                text_c(ox + (cy["x1"] + cy["x2"]) / 2, oy + (cy["y1"] + cy["y2"]) / 2 - 1.5,
                       "U3 ToF (on back)", 2.0, anchor="middle", fill=BLUE)
                text_c(ox + (cy["x1"] + cy["x2"]) / 2, oy + (cy["y1"] + cy["y2"]) / 2 + 2.0,
                       "aperture faces back", 1.6, anchor="middle", fill=BLUE)
            else:
                rect(ox + cy["x1"], oy + cy["y1"], cy["x2"] - cy["x1"], cy["y2"] - cy["y1"],
                     stroke="#bbbbbb", sw=0.2, dash="1 1")
            continue
        main = c["ref"] in ("U1", "U2", "U3", "U4", "SW1")
        rect(ox + cy["x1"], oy + cy["y1"], cy["x2"] - cy["x1"], cy["y2"] - cy["y1"],
             stroke=GREEN if c["side"] == "F" else BLUE, sw=0.45 if main else 0.3,
             dash=None if main else "1.4 0.7")
        cx = (cy["x1"] + cy["x2"]) / 2
        cyy = (cy["y1"] + cy["y2"]) / 2
        label = {"U1": "U1 ESP32", "U2": "U2 GY-521", "U3": "U3 ToF", "U4": "U4 GY-271",
                 "SW1": "SW1 BTN"}.get(c["ref"], c["ref"] + (" DNP" if c["dnp"] else ""))
        if c["ref"] == "U3" and view == "back":
            # leave the centre free for the aperture (out-of-page) symbol
            text_c(ox + cx, oy + cy["y1"] + 2.3, label, 2.4, anchor="middle", fill=BLUE)
        else:
            text_c(ox + cx, oy + cyy, label, 2.5 if main else 2.0, anchor="middle",
                   fill=BLUE if c["side"] == "B" else INK)

    # NPTH mounting holes for the casing hex bolts (H1-H4): open hole with a ring
    for mh in layout.get("mounting_holes", []):
        hx, hy = mh["origin"]
        circle(ox + hx, oy + hy, mh["drill"] / 2 + 0.35, stroke=INK, sw=0.3)
        circle(ox + hx, oy + hy, mh["drill"] / 2, fill="#fbfbf6", stroke=INK, sw=0.4,
               ident=f"{view}-mount-{mh['ref']}")
        left = hx < BOARD_W / 2
        text_c(ox + hx + (2.6 if left else -2.6), oy + hy, mh["ref"], 2.0,
               anchor="start" if left else "end", fill=INK)

    # ToF aperture: beam exits along the board normal, out of the back face (-z).
    # In this plan view the beam is out of the page, so it is drawn as the
    # standard out-of-page symbol (circle with a dot), not an in-plane cone.
    if view == "back":
        beam = ergo["tof_beam"]
        ax, ay = beam["origin"]
        circle(ox + ax, oy + ay, 3.2, fill="#ffffff", stroke=BLUE, sw=0.4,
               ident="back-aperture-out-of-page")
        circle(ox + ax, oy + ay, 1.0, fill=BLUE, stroke=BLUE, sw=0.1)
        text(ox + 2.0, oy + 38.0,
             f"ToF APERTURE at ({beam['origin'][0]:g}, {beam['origin'][1]:g}): beam exits the back side,", 1.9, fill=BLUE)
        text(ox + 2.0, oy + 41.0, "normal to the board (out of page); circle+dot = aperture", 1.9, fill=BLUE)

    # ergonomic dimensions (front view)
    if view == "front":
        # clear board below the button (bottom_edge_margin.value)
        x = sw_cy["x1"] - 2.7
        line(ox + x, oy + sw_cy["y2"], ox + x, oy + BOARD_H, stroke=ORANGE, sw=0.3)
        for yy in (sw_cy["y2"], BOARD_H):
            line(ox + x - 1.0, oy + yy, ox + x + 1.0, oy + yy, stroke=ORANGE, sw=0.3)
        text(ox + x - 1.4, oy + 48.9, f"{clear_mm:.1f} mm", 1.9, anchor="end", fill=ORANGE)
        # gap SW1 -> U1, rotated in the clearance between them
        gap_x = (sw_cy["x2"] + u1_cy["x1"]) / 2
        gap_mm = ergo["button_to_esp32_gap"]["value"]
        text_rot(ox + gap_x, oy + 35.0, f"{gap_mm:g} mm gap", 1.6, fill=ORANGE)
        # U1 bottom-edge margin (u1_bottom_edge_margin.value)
        x = 108.0
        line(ox + x, oy + u1_cy["y2"], ox + x, oy + BOARD_H, stroke=ORANGE, sw=0.3)
        for yy in (u1_cy["y2"], BOARD_H):
            line(ox + x - 1.0, oy + yy, ox + x + 1.0, oy + yy, stroke=ORANGE, sw=0.3)
        text(ox + x - 1.4, oy + u1_cy["y2"] + 1.2,
             f"{u1_margin_mm:.1f} mm", 2.0, anchor="end", fill=ORANGE)


def draw_side_profile(sx: float, sy: float, layout: dict) -> None:
    """Schematic 1:2 side profile: front (hand side) up, back (beam side) down."""
    k = 0.5
    z = layout["zones"]
    red, blue = z["red"], z["tof_blue"]
    comps = {c["ref"]: c for c in layout["components"]}
    u3 = comps["U3"]["courtyard"]
    grip = layout["ergonomics"]["grip"]
    beam = layout["ergonomics"]["tof_beam"]
    th = 1.6 * k          # 0.8 mm at 1:2
    top = sy              # front (F) face
    back = sy + th        # back (B) face

    # board edge
    rect(sx, top, BOARD_W * k, th, fill="#deded6", stroke=INK, sw=0.35,
         ident="side-board-outline")
    text(sx + 22.0, top - 1.2, "FRONT (hand side)", 1.9, fill="#555555")
    text(sx + 50.0, back + 4.2, "BACK (beam side)", 1.9, fill="#555555")

    # hand / grip region on the front side at the right end
    gx1, gx2 = sx + grip["x1"] * k, sx + grip["x2"] * k
    rect(gx1, top - 5.5, gx2 - gx1, 5.5, fill=GREY, opacity=0.16, stroke=GREY,
         sw=0.3, dash="1.5 1", rx=2)
    _parts.append(
        f'<ellipse cx="{_num((gx1 + gx2) / 2 - 4)}" cy="{_num(top - 3.0)}" rx="13" ry="3.2" '
        f'fill="{GREY}" fill-opacity="0.16" stroke="{GREY}" stroke-width="0.3" stroke-dasharray="1.2 0.8"/>')
    text_c((gx1 + gx2) / 2 - 4, top - 3.0, "HAND / GRIP", 1.8, anchor="middle", fill="#555555")

    # U3 body on the back side at the far left + cone out the back (normal)
    ux1, ux2 = sx + u3["x1"] * k, sx + u3["x2"] * k
    ubottom = back + 3.0
    rect(ux1, back, ux2 - ux1, 3.0, fill=BLUE, opacity=0.15, stroke=BLUE, sw=0.35)
    text_c((ux1 + ux2) / 2, back + 1.5, "U3 ToF", 1.7, anchor="middle", fill=BLUE)
    ax, ay = sx + beam["origin"][0] * k, ubottom
    tip_y = ay + beam["length"] * k
    half = beam["length"] * k * (0.2217)  # tan(12.5 deg) * length
    polygon([(ax, ay), (ax - half, tip_y), (ax + half, tip_y)],
            fill=BLUE, stroke=BLUE, sw=0.35, dash="1.5 0.9", opacity=0.16)
    line(ax, ay, ax, tip_y + 0.8, stroke=BLUE, sw=0.25, dash="1.5 0.9")
    circle(ax, ay, 0.9, fill=BLUE, stroke=BLUE, sw=0.1)
    arrow(ax, tip_y + 0.6, ax, tip_y + 2.6, stroke=BLUE, sw=0.3, head=1.4)
    text(ax + 4.5, tip_y + 3.2, "beam (out the back, normal to board)", 1.8, fill=BLUE)

    # legend (right of the profile)
    lx = sx + BOARD_W * k + 6.0
    lines = [
        ("SIDE PROFILE (schematic, 1:2)", True),
        ("board 1.6 mm thick (0.8 mm at 1:2)", False),
        (f"U3 ToF on the back face, far left at x = {comps['U3']['origin'][0]:g}", False),
        ("beam exits the back-side aperture,", False),
        ("normal to the board (perpendicular),", False),
        ("away from the front/hand side", False),
        ("hand/grip at the right end, clear of the cone", False),
    ]
    for i, (s, b) in enumerate(lines):
        text(lx, sy - 5.5 + i * 3.5, s, 2.0, weight="bold" if b else "normal")


def build_svg(layout: dict) -> str:
    _parts.clear()
    # page frame
    rect(6, 6, PAGE_W - 12, PAGE_H - 12, stroke="#cccccc", sw=0.3)

    text(14, 15, "AURIS POINTER - PROVISIONAL HANDHELD LAYOUT", 5.0, weight="bold")
    text(14, 21.5, "PROVISIONAL - not fabrication. 160 x 55 mm handheld board, 2-layer 1.6 mm FR4.",
         3.3, fill=RED, weight="bold")
    text(14, 27.5, "PRINT AT 100% / ACTUAL SIZE - A4 portrait - do not use 'fit to page' or any scaling.",
         3.0)
    text(14, 31.6, "After printing, measure the 50 mm scale bar at the top right; it must read exactly 50 mm.",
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
    text(14, 37.5, "FRONT VIEW  (component side / faces the user)", 3.2, weight="bold")
    draw_board(fx, fy, layout, view="front")
    dim_h(fx, fx + BOARD_W, fy + BOARD_H + 5.0, "160 mm")
    dim_v(fy, fy + BOARD_H, fx - 5.0, "55 mm")
    gap_mm = layout["ergonomics"]["button_to_esp32_gap"]["value"]
    text(14, 106.8, f"Front: button SW1 is LEFT of the ESP32 ({gap_mm:g} mm gap); thumb reaches left from the grip;", 2.6)
    text(14, 110.4, f"{layout['ergonomics']['bottom_edge_margin']['value']:.1f} mm of clear board below the button for hand support; ESP32 at the grip, USB at +x.", 2.6)
    text(14, 113.8, "H1-H4: Ø2.8 mm NPTH mounting holes for the M2.5 hex bolts of the two-shell casing (Ø4.4 bosses).", 2.3)

    # back view
    bx, by = VIEW_BACK
    text(14, 117.0, "BACK VIEW  (faces away from the user; ToF optical side)", 3.2, weight="bold")
    draw_board(bx, by, layout, view="back")
    dim_h(bx, bx + BOARD_W, by + BOARD_H + 5.0, "160 mm")
    dim_v(by, by + BOARD_H, bx - 5.0, "55 mm")
    text(14, 185.3, "Back: U3 ToF far left on B.Cu, forward of the grip. Its aperture faces out the back, so the", 2.6)
    text(14, 188.9, "beam exits along the board normal (out of the page), perpendicular to the board plane.", 2.6)

    # side profile inset
    text(14, 194.8, "SIDE PROFILE  (front/hand side up, back/beam side down)", 3.0, weight="bold")
    draw_side_profile(26.0, 206.0, layout)

    # coordinate table
    ty = 233.0
    text(14, ty, "COMPONENT COORDINATES (mm, board frame, origin at upper-left, +x right, +y down)", 2.6,
         weight="bold")
    tx = 14.0
    ty += 4.6
    text(tx, ty, "REF", 2.2, weight="bold")
    text(tx + 11, ty, "SIDE", 2.2, weight="bold")
    text(tx + 26, ty, "ORIGIN (x,y)", 2.2, weight="bold")
    text(tx + 57, ty, "COURTYARD (x1,y1)-(x2,y2)", 2.2, weight="bold")
    comps = sorted(layout["components"], key=lambda c: c["ref"])
    for i, c in enumerate(comps):
        y = ty + 4.2 + i * 3.4
        cy = c["courtyard"]
        ox_, oy_ = c["origin"]
        text(tx, y, c["ref"], 2.1)
        text(tx + 11, y, c["side"], 2.1)
        text(tx + 26, y, f"({ox_:g}, {oy_:g})", 2.1)
        text(tx + 57, y, f"({cy['x1']:.2f},{cy['y1']:.2f})-({cy['x2']:.2f},{cy['y2']:.2f})", 2.1)
    text(14, 283.5, "Board outline 160 x 55 mm. ToF = time-of-flight (U3, back side). DNP = do not populate (R1, R2).",
         2.2, fill="#555555")

    body = "\n  ".join(_parts)
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        f'<svg xmlns="{SVG_NS}" width="{_num(PAGE_W)}mm" height="{_num(PAGE_H)}mm" '
        f'viewBox="0 0 {_num(PAGE_W)} {_num(PAGE_H)}">\n'
        f'  <title>Auris pointer - provisional handheld ergonomic mockup (1:1)</title>\n'
        f'  <desc>1:1 printable mockup, 160 x 55 mm board. Units are millimetres.</desc>\n'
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
            errs.append(f"{view} outline {r.get('width')} x {r.get('height')} != 160 x 55")
    bars = [g for g in root.iter(f"{{{SVG_NS}}}line") if g.get("id") == "scale-bar-50mm"]
    if not bars:
        errs.append("missing 50 mm scale bar")
    else:
        b = bars[0]
        length = abs(float(b.get("x2")) - float(b.get("x1")))
        if abs(length - 50.0) > 1e-6:
            errs.append(f"scale bar is {length} mm, not 50")
    side = rects.get("side-board-outline")
    if side is None:
        errs.append("missing side-profile board outline")
    elif float(side.get("width")) != BOARD_W / 2 or float(side.get("height")) != 1.6 / 2:
        errs.append(f"side profile board is {side.get('width')} x {side.get('height')} mm, "
                    "expected 80 x 0.8 (1:2)")
    ap = [c for c in root.iter(f"{{{SVG_NS}}}circle") if c.get("id") == "back-aperture-out-of-page"]
    if not ap:
        errs.append("missing out-of-page ToF aperture symbol")
    else:
        want_x, want_y = VIEW_BACK[0] + 23.0, VIEW_BACK[1] + 27.0
        if abs(float(ap[0].get("cx")) - want_x) > 1e-6 or abs(float(ap[0].get("cy")) - want_y) > 1e-6:
            errs.append(f"ToF aperture symbol is not at back-view (23, 27) = page ({want_x}, {want_y})")
    return errs


def _find_mediabox(data: bytes) -> "re.Match[bytes] | None":
    """Find /MediaBox in the PDF, decompressing object streams if needed."""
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
    if layout["board"]["outline"]["width"] != BOARD_W or layout["board"]["outline"]["height"] != BOARD_H:
        print("JSON board outline is not 160 x 55 mm", file=sys.stderr)
        return 1
    svg = build_svg(layout)
    SVG_PATH.write_text(svg, encoding="utf-8")
    errs = verify_svg(svg)
    print(f"wrote {SVG_PATH.relative_to(HERE.parent.parent.parent)}")
    print(f"SVG: 210 x 297 mm page, board outline 160 x 55 mm, 50 mm scale bar -> "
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
