#!/usr/bin/env python3
"""Programmatic checks for the provisional handheld pointer layout and its mockup.

Run from anywhere:

    python3 electronics/pointer/handheld/check_layout.py

Checks, against handheld-layout.json:
  * board outline 160 x 55 mm and zone geometry;
  * every courtyard inside the board, U3 inside the blue zone on the back,
    every other part on the front inside the red zone;
  * no same-side courtyard overlaps;
  * ergonomic assertions (button left of the ESP32, 13.7 mm clear board below
    the button, USB at +x, ToF clear of the grip, antenna keep-out clear of
    non-U1 parts);
  * ToF beam along the board normal out of the back face (direction [0,0,-1])
    from the back-side aperture at U3;
  * the generated mockup: A4 page in real millimetres, board outlines drawn
    160 x 55, 50 mm scale bar, out-of-page aperture symbol, 1:2 side-profile
    board, and the PDF page size and rendered scale.

When the KiCad pcbnew module and pointer.kicad_pcb are available, the embedded
courtyard extents are also cross-checked against the real footprints.

Standard library only (pcbnew is optional). Paths resolve relative to this file.
Exits non-zero on any failed check.
"""
from __future__ import annotations

import json
import re
import shutil
import subprocess
import sys
import tempfile
import xml.etree.ElementTree as ET
import zlib
from pathlib import Path

HERE = Path(__file__).resolve().parent
LAYOUT_PATH = HERE / "handheld-layout.json"
SVG_PATH = HERE / "handheld-mockup.svg"
PDF_PATH = HERE / "handheld-mockup.pdf"
PCB_PATH = HERE.parent / "pointer.kicad_pcb"
SVG_NS = "http://www.w3.org/2000/svg"

fails: list[str] = []


def chk(cond: bool, msg: str) -> None:
    print(("PASS " if cond else "FAIL ") + msg)
    if not cond:
        fails.append(msg)


def inside(r: tuple[float, float, float, float], z: tuple[float, float, float, float]) -> bool:
    return r[0] >= z[0] and r[1] >= z[1] and r[2] <= z[2] and r[3] <= z[3]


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


def overlap(a: tuple[float, float, float, float], b: tuple[float, float, float, float]) -> bool:
    return a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]


def check_layout() -> None:
    layout = json.loads(LAYOUT_PATH.read_text(encoding="utf-8"))
    board = layout["board"]["outline"]
    B = (board["x1"], board["y1"], board["x2"], board["y2"])
    red = layout["zones"]["red"]
    blue = layout["zones"]["tof_blue"]
    R = (red["x1"], red["y1"], red["x2"], red["y2"])
    U = (blue["x1"], blue["y1"], blue["x2"], blue["y2"])

    chk(B == (0.0, 0.0, 160.0, 55.0) and board["width"] == 160.0 and board["height"] == 55.0,
        f"board outline 160.00 x 55.00 mm at (0,0): {B}")
    chk(layout["board"]["layers"] == 2 and layout["board"]["thickness"] == 1.6,
        "2 copper layers, 1.6 mm thickness")
    chk(inside(U, B) and inside(R, B), f"zones inside board: blue {U}, red {R}")
    chk(not overlap(U, R), "blue and red zones do not overlap")
    chk(red["side"] == "F" and blue["side"] == "B", "red zone on front (F), blue zone on back (B)")

    comps = layout["components"]
    refs = [c["ref"] for c in comps]
    chk(len(refs) == len(set(refs)), f"unique references: {len(refs)} components")

    cy: dict[str, tuple[float, float, float, float]] = {}
    sides: dict[str, str] = {}
    for c in comps:
        r = courtyard(c)
        cy[c["ref"]] = r
        sides[c["ref"]] = c["side"]
        stored = c["courtyard"]
        S = (stored["x1"], stored["y1"], stored["x2"], stored["y2"])
        chk(all(abs(a - b) < 1e-6 for a, b in zip(r, S)),
            f"{c['ref']:3s} courtyard matches stored bounds {S}")

    for ref, r in cy.items():
        chk(inside(r, B), f"{ref:3s} courtyard inside board (0..160, 0..55): "
                         f"({r[0]:.3f},{r[1]:.3f})-({r[2]:.3f},{r[3]:.3f})")

    chk(sides["U3"] == "B" and inside(cy["U3"], U),
        f"U3 ToF on B, courtyard inside blue zone {U}: {cy['U3']}")
    bad_zone = [ref for ref in refs if ref != "U3"
                and not (sides[ref] == "F" and inside(cy[ref], R))]
    chk(not bad_zone, f"all non-ToF footprints on F inside red zone {R} ({bad_zone})")

    front_in_blue = [ref for ref in refs if sides[ref] == "F" and overlap(cy[ref], U)]
    chk(not front_in_blue, f"no front-side courtyard reaches into the blue ToF zone ({front_in_blue})")

    overlaps = []
    for i in range(len(refs)):
        for j in range(i + 1, len(refs)):
            a, b = refs[i], refs[j]
            if sides[a] == sides[b] and overlap(cy[a], cy[b]):
                overlaps.append((a, b))
    chk(not overlaps, f"no same-side courtyard overlaps ({overlaps})")

    # ergonomic assertions
    u1, sw, u3 = cy["U1"], cy["SW1"], cy["U3"]
    ergo = layout["ergonomics"]
    grip = ergo["grip"]
    gap = u1[0] - sw[2]
    chk(sw[2] < u1[0] and sw[1] >= u1[1] and sw[3] <= u1[3],
        f"button SW1 left of ESP32 U1: SW1 right {sw[2]:.3f} < U1 left {u1[0]:.3f} "
        f"(gap {gap:.3f} mm); their vertical ranges overlap")
    chk(abs(gap - ergo["button_to_esp32_gap"]["value"]) < 1e-6,
        f"button_to_esp32_gap matches the drawing ({gap:.3f} mm)")
    below = B[3] - sw[3]
    chk(abs(below - ergo["bottom_edge_margin"]["value"]) < 1e-6,
        f"clear board below the button {below:.3f} mm (SW1 bottom {sw[3]:.3f} to board edge {B[3]})")
    cb = ergo["clear_below_button"]
    CBR = (cb["x1"], cb["y1"], cb["x2"], cb["y2"])
    chk(abs(CBR[0] - sw[0]) < 1e-6 and abs(CBR[1] - sw[3]) < 1e-6
        and abs(CBR[2] - sw[2]) < 1e-6 and abs(CBR[3] - B[3]) < 1e-6,
        "clear_below_button region is the full button width, from SW1 bottom to the board edge")
    blockers = [r for r in refs if overlap(cy[r], CBR)]
    chk(not blockers, f"area below the button is clear of components ({blockers})")
    u1_margin = B[3] - u1[3]
    chk(abs(u1_margin - ergo["u1_bottom_edge_margin"]["value"]) < 1e-6,
        f"U1 bottom-edge margin {u1_margin:.3f} mm")
    chk(B[2] - u1[2] < 5.0, f"U1 +x end near the board's USB edge: {B[2] - u1[2]:.3f} mm margin")
    tcx, tcy = ergo["thumb_button_zone"]["center"]
    chk(sw[0] <= tcx <= sw[2] and sw[1] <= tcy <= sw[3],
        f"thumb zone centre ({tcx}, {tcy}) sits on SW1")
    chk(sw[0] >= grip["x1"] and sw[1] >= grip["y1"] and sw[3] <= grip["y2"],
        "SW1 thumb button inside the grip region")
    chk(u3[2] < grip["x1"], f"ToF U3 right edge {u3[2]:.3f} < grip start {grip['x1']:.3f} (forward of the grip)")
    beam = ergo["tof_beam"]
    body = (u3[0], u3[1], u3[2], u3[3])
    bx, by = beam["origin"]
    chk(body[0] <= bx <= body[2] and body[1] <= by <= body[3], "ToF beam origin inside U3")
    chk(beam.get("origin_face") == "back" and beam.get("side") == "back",
        "ToF beam originates on the back face at U3")
    d = beam["direction"]
    chk(len(d) == 3 and abs(d[0]) < 1e-9 and abs(d[1]) < 1e-9 and d[2] == -1.0,
        f"ToF beam is the board normal out of the back face: direction {d} (not in-plane -x)")
    usb = ergo["usb_edge"]
    chk(usb["edge"] == "+x" and usb["x"] == B[2], "USB edge is +x at the board's right edge")

    # top-right strip above U1 (C4/R1/R2) vs U1 and the antenna keep-out
    ant = layout["zones"].get("antenna_keepout")
    chk(ant is not None, "antenna_keepout zone recorded")
    if ant:
        A = (ant["x1"], ant["y1"], ant["x2"], ant["y2"])
        chk(inside(A, B), f"antenna keep-out inside board: {A}")
        strip = ("C4", "R1", "R2")
        chk(all(not overlap(cy[r], A) for r in strip),
            "C4/R1/R2 clear of the antenna keep-out")
        chk(all(not overlap(cy[r], u1) for r in strip),
            "C4/R1/R2 clear of the U1 courtyard")
        chk(all(cy[r][3] < u1[1] for r in strip),
            "C4/R1/R2 sit above U1 in the top-right strip")
        others = [r for r in refs if r != "U1" and overlap(cy[r], A)]
        chk(not others, f"only U1 overlaps the antenna keep-out ({others})")


def check_svg() -> None:
    if not SVG_PATH.exists():
        chk(False, f"mockup SVG exists ({SVG_PATH.name})")
        return
    root = ET.fromstring(SVG_PATH.read_text(encoding="utf-8"))
    chk(root.get("width") == "210mm" and root.get("height") == "297mm",
        f"SVG page is A4 in real units: {root.get('width')} x {root.get('height')}")
    chk(root.get("viewBox") == "0 0 210 297", f"SVG viewBox maps 1 unit = 1 mm: {root.get('viewBox')}")
    rects = {r.get("id"): r for r in root.iter(f"{{{SVG_NS}}}rect") if r.get("id")}
    for view in ("front", "back"):
        r = rects.get(f"{view}-board-outline")
        ok = r is not None and float(r.get("width")) == 160.0 and float(r.get("height")) == 55.0
        chk(ok, f"{view} board outline drawn 160 x 55 mm at 1:1")
    bars = [g for g in root.iter(f"{{{SVG_NS}}}line") if g.get("id") == "scale-bar-50mm"]
    ok = bool(bars) and abs(abs(float(bars[0].get("x2")) - float(bars[0].get("x1"))) - 50.0) < 1e-9
    chk(ok, "50 mm scale bar is exactly 50 mm long")
    side = rects.get("side-board-outline")
    ok = side is not None and float(side.get("width")) == 80.0 and float(side.get("height")) == 0.8
    chk(ok, "side profile board outline drawn 80 x 0.8 mm (1:2 of 160 x 1.6)")
    aps = [c for c in root.iter(f"{{{SVG_NS}}}circle") if c.get("id") == "back-aperture-out-of-page"]
    ok = (bool(aps) and float(aps[0].get("cx")) == 25.0 + 23.0
          and float(aps[0].get("cy")) == 120.0 + 27.0)
    chk(ok, "out-of-page ToF aperture symbol at back-view (23, 27)")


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
        ew, eh = 210 / 25.4 * 72, 297 / 25.4 * 72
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
    i += 1  # exactly one whitespace byte after maxval
    w, h = int(fields[1]), int(fields[2])
    return w, h, data[i:]


def _dark_span(px: bytes, w: int, h: int, band: range, span: range, *,
               horizontal: bool, threshold: int = 100) -> int:
    """Outer distance between the first and last dark pixel across a band."""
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
    with tempfile.TemporaryDirectory(prefix="auris-handheld-") as tmp:
        prefix = Path(tmp) / "page"
        subprocess.run(["pdftoppm", "-r", "254", "-gray", "-singlefile",
                        "-f", "1", "-l", "1", str(PDF_PATH), str(prefix)],
                       check=True)
        pgm = prefix.with_suffix(".pgm")
        w, h, px = _read_pgm(pgm)
        chk(abs(w - 2100) <= 2 and abs(h - 2970) <= 2,
            f"rendered PDF is {w} x {h} px at 254 dpi (nominal 2100 x 2970)")
        px_per_mm = w / 210.0  # 254 dpi = 10 px/mm, plus raster rounding
        # Page is 1 mm = px_per_mm; the front view's board origin is at page (25, 41.5) mm
        # and the scale bar runs from page (145, 19) to (195, 19) mm.
        ox, oy = round(25 * px_per_mm), round(41.5 * px_per_mm)
        # Scans stay inside each feature's own pixel window so stray dark text outside
        # the board (the 160 mm and 55 mm dimension labels) is excluded.
        bar = _dark_span(px, w, h, range(185, 196), range(1440, 1965), horizontal=True)
        chk(abs(bar - 504) <= 2,
            f"50 mm scale bar spans {bar} px = {bar / px_per_mm:.2f} mm")
        width = _dark_span(px, w, h, range(410, 421),
                           range(ox - 5, ox + round(160 * px_per_mm) + 5), horizontal=True)
        chk(abs(width - 1605) <= 4,
            f"front board width spans {width} px = {width / px_per_mm:.2f} mm")
        height = _dark_span(px, w, h, range(245, 256),
                            range(oy - 5, oy + round(55 * px_per_mm) + 5), horizontal=False)
        chk(abs(height - 554) <= 4,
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
        chk(ok, f"{ref:3s} courtyard offsets match pointer.kicad_pcb ({got} vs {exp})")
    chk(seen == set(wanted), f"every component found in pointer.kicad_pcb ({sorted(set(wanted) - seen)} missing)")


def main() -> int:
    print("== layout ==")
    check_layout()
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
