#!/usr/bin/env python3
"""
Slice Gemini 5x5 icon sprite sheets into normalized 128x128 transparent icons,
pack them into 4 compact 10x10 WebP atlases (1280x1280 px), generate
src/data/korblyIcons.generated.ts, and render Light/Dark + mobile-size QA sheets.

Usage:
  python scripts/slice-korbly-icons.py --sheet 1     # Pilot QA for Sheet 01 only
  python scripts/slice-korbly-icons.py --all         # Build all available sheets + atlases + TS
  python scripts/slice-korbly-icons.py --prompts     # Export Gemini prompt files for all 16 sheets
"""

from __future__ import annotations

import argparse
import collections
import json
import math
import sys
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
MANIFEST_PATH = ROOT / "scripts" / "korbly-icon-manifest.json"
RAW_DIR = ROOT / "assets" / "icon-sheets-raw"
QA_DIR = ROOT / "assets" / "icon-sheets-qa"
INDIVIDUAL_DIR = QA_DIR / "icons"
PROMPTS_DIR = QA_DIR / "prompts"
PUBLIC_DB_DIR = ROOT / "public" / "icons-db"
TS_OUT_PATH = ROOT / "src" / "data" / "korblyIcons.generated.ts"

GRID_N = 5
CELL_OUT = 128
TARGET_CONTENT_PX = 112  # crisp & punchy inside 128x128 (~6.25% safe margin each side)
ATLAS_GRID = 10
ATLAS_SIZE = ATLAS_GRID * CELL_OUT  # 1280x1280
WEBP_QUALITY = 84

CATEGORY_LABELS: dict[str, str] = {
    "obst": "Obst & Beeren",
    "gemuese": "Gemüse & Kräuter",
    "pilze": "Pilze & Exoten",
    "backwaren": "Backwaren",
    "kuehlregal": "Milch & Kühlregal",
    "fleisch": "Fleisch & Fisch",
    "vorrat": "Vorrat & Weltküche",
    "backen": "Backen & Gewürze",
    "tiefkuehl": "Tiefkühl & Nüsse",
    "snacks": "Snacks & Süßes",
    "getraenke": "Getränke",
    "drogerie": "Drogerie & Baby",
    "haushalt": "Haushalt & Tier",
}


def find_raw_sheet(sheet_num: int) -> Path | None:
    stem = f"sheet-{sheet_num:02d}"
    for ext in (".png", ".webp", ".jpg", ".jpeg"):
        p = RAW_DIR / f"{stem}{ext}"
        if p.exists():
            return p
    return None


def estimate_background_rgb(img: Image.Image) -> tuple[int, int, int]:
    """Estimate background color from image borders using channel medians."""
    rgb = img.convert("RGB")
    w, h = rgb.size
    px = rgb.load()
    samples_r: list[int] = []
    samples_g: list[int] = []
    samples_b: list[int] = []
    step_x = max(1, w // 64)
    step_y = max(1, h // 64)
    for x in range(0, w, step_x):
        for y in (0, 1, h - 2, h - 1):
            r, g, b = px[x, y]
            samples_r.append(r)
            samples_g.append(g)
            samples_b.append(b)
    for y in range(0, h, step_y):
        for x in (0, 1, w - 2, w - 1):
            r, g, b = px[x, y]
            samples_r.append(r)
            samples_g.append(g)
            samples_b.append(b)
    samples_r.sort()
    samples_g.sort()
    samples_b.sort()
    mid = len(samples_r) // 2
    return (samples_r[mid], samples_g[mid], samples_b[mid])


def color_dist(r: int, g: int, b: int, bg: tuple[int, int, int]) -> int:
    return max(abs(r - bg[0]), abs(g - bg[1]), abs(b - bg[2]))


def find_best_cuts(energy: list[int], total_len: int, n_cells: int = GRID_N) -> list[int]:
    """
    Find n_cells + 1 cut coordinates along an axis given per-pixel non-bg pixel count.
    Locates the outer content span, divides into n_cells expected segments, and snaps
    each interior cut to the center of the cleanest empty gutter near that boundary.
    """
    nonzero_thresh = max(2, int(max(energy) * 0.015)) if energy else 2
    content_indices = [i for i, e in enumerate(energy) if e > nonzero_thresh]
    if not content_indices:
        return [round(i * total_len / n_cells) for i in range(n_cells + 1)]

    c_start = content_indices[0]
    c_end = content_indices[-1]
    span = max(1, c_end - c_start)
    approx_cell = span / n_cells

    cuts = [0]
    for k in range(1, n_cells):
        expected = c_start + k * approx_cell
        win_lo = max(cuts[-1] + int(approx_cell * 0.45), int(expected - approx_cell * 0.35))
        win_hi = min(total_len - int(approx_cell * 0.45 * (n_cells - k)), int(expected + approx_cell * 0.35))
        if win_lo >= win_hi:
            cuts.append(round(expected))
            continue

        min_e = min(energy[win_lo : win_hi + 1])
        # If there is a clean white gutter (<= 1px noise), pick midpoint of the widest flat run
        gutter_cap = max(min_e, 1)
        best_run = (0, round(expected))
        run_start: int | None = None
        for idx in range(win_lo, win_hi + 1):
            if energy[idx] <= gutter_cap:
                if run_start is None:
                    run_start = idx
            else:
                if run_start is not None:
                    run_len = idx - run_start
                    mid = (run_start + idx - 1) // 2
                    # Prefer widest valley; break ties closer to expected
                    if run_len > best_run[0] or (
                        run_len == best_run[0] and abs(mid - expected) < abs(best_run[1] - expected)
                    ):
                        best_run = (run_len, mid)
                    run_start = None
        if run_start is not None:
            run_len = (win_hi + 1) - run_start
            mid = (run_start + win_hi) // 2
            if run_len > best_run[0] or (
                run_len == best_run[0] and abs(mid - expected) < abs(best_run[1] - expected)
            ):
                best_run = (run_len, mid)

        cuts.append(best_run[1])
    cuts.append(total_len)
    return cuts


def detect_grid_cuts(img: Image.Image, bg: tuple[int, int, int], n_cells: int = GRID_N) -> tuple[list[int], list[int]]:
    rgb = img.convert("RGB")
    w, h = rgb.size
    # Work at <= 1024px wide for fast gutter projection, then map back
    scale = min(1.0, 1024.0 / max(w, h))
    sw, sh = max(1, round(w * scale)), max(1, round(h * scale))
    small = rgb.resize((sw, sh), Image.Resampling.BILINEAR) if scale < 1.0 else rgb
    px = small.load()

    row_energy = [0] * sh
    col_energy = [0] * sw
    thresh = 24
    for y in range(sh):
        re = 0
        for x in range(sw):
            r, g, b = px[x, y]
            if color_dist(r, g, b, bg) > thresh:
                re += 1
                col_energy[x] += 1
        row_energy[y] = re

    x_cuts_s = find_best_cuts(col_energy, sw, n_cells)
    y_cuts_s = find_best_cuts(row_energy, sh, n_cells)
    x_cuts = [round(v / scale) for v in x_cuts_s]
    y_cuts = [round(v / scale) for v in y_cuts_s]
    x_cuts[0], x_cuts[-1] = 0, w
    y_cuts[0], y_cuts[-1] = 0, h
    return x_cuts, y_cuts


def remove_background_floodfill(
    cell: Image.Image,
    bg: tuple[int, int, int],
    punch_inner_white: bool = False,
) -> tuple[Image.Image, dict[str, Any]]:
    """
    Remove background strictly via border flood-fill so white object interiors
    (milk cartons, cauliflower, garlic, mozzarella, eggs) stay 100% opaque.
    Also performs edge feathering + white de-haloing for clean Dark Mode edges.
    """
    rgba = cell.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    total = w * h

    hard_thresh = 26
    soft_thresh = 72
    sat_cap = 26

    # Build background mask (1 = bg removed, 0 = fg candidate)
    is_bg = bytearray(total)
    q: collections.deque[int] = collections.deque()

    def is_bg_pixel(r: int, g: int, b: int, thresh: int = hard_thresh) -> bool:
        d = color_dist(r, g, b, bg)
        if d > thresh:
            return False
        sat = max(r, g, b) - min(r, g, b)
        return sat <= sat_cap

    def try_seed(x: int, y: int) -> None:
        idx = y * w + x
        if is_bg[idx]:
            return
        r, g, b, a = px[x, y]
        if a < 16 or is_bg_pixel(r, g, b, hard_thresh):
            is_bg[idx] = 1
            q.append(idx)

    # Seed from all 4 borders
    for x in range(w):
        try_seed(x, 0)
        try_seed(x, h - 1)
    for y in range(h):
        try_seed(0, y)
        try_seed(w - 1, y)

    while q:
        idx = q.popleft()
        x = idx % w
        y = idx // w
        if x > 0:
            try_seed(x - 1, y)
        if x + 1 < w:
            try_seed(x + 1, y)
        if y > 0:
            try_seed(x, y - 1)
        if y + 1 < h:
            try_seed(x, y + 1)

    # Optional: punch small enclosed pure-white holes (donut, pretzel, jug handle, cherry stems)
    if punch_inner_white:
        visited = bytearray(total)
        inner_thresh = 16
        max_hole_area = int(total * 0.14)
        for y in range(1, h - 1):
            for x in range(1, w - 1):
                start = y * w + x
                if is_bg[start] or visited[start]:
                    continue
                r, g, b, a = px[x, y]
                if not is_bg_pixel(r, g, b, inner_thresh):
                    continue
                comp: list[int] = []
                cq = collections.deque([start])
                visited[start] = 1
                while cq:
                    ci = cq.popleft()
                    comp.append(ci)
                    cx, cy = ci % w, ci // w
                    for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                        if 0 <= nx < w and 0 <= ny < h:
                            ni = ny * w + nx
                            if not is_bg[ni] and not visited[ni]:
                                nr, ng, nb, _ = px[nx, ny]
                                if is_bg_pixel(nr, ng, nb, inner_thresh):
                                    visited[ni] = 1
                                    cq.append(ni)
                if 8 <= len(comp) <= max_hole_area:
                    for ci in comp:
                        is_bg[ci] = 1

    # Remove tiny detached non-bg specks (dust, compression dots, shadow flecks)
    seen_fg = bytearray(total)
    min_component = max(12, int(total * 0.0018))
    components: list[list[int]] = []
    for i in range(total):
        if is_bg[i] or seen_fg[i]:
            continue
        comp: list[int] = []
        cq = collections.deque([i])
        seen_fg[i] = 1
        while cq:
            ci = cq.popleft()
            comp.append(ci)
            cx, cy = ci % w, ci // w
            for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                if 0 <= nx < w and 0 <= ny < h:
                    ni = ny * w + nx
                    if not is_bg[ni] and not seen_fg[ni]:
                        seen_fg[ni] = 1
                        cq.append(ni)
        components.append(comp)

    if components:
        largest_size = max(len(c) for c in components)
        for comp in components:
            if len(comp) < min_component and len(comp) < largest_size * 0.2:
                for ci in comp:
                    is_bg[ci] = 1

    # Apply alpha for cleared background
    for y in range(h):
        row_off = y * w
        for x in range(w):
            if is_bg[row_off + x]:
                r, g, b, _ = px[x, y]
                px[x, y] = (r, g, b, 0)

    # Anti-halo feathering on 2px ring adjacent to transparent background
    br, bg_c, bb = bg
    for _pass in range(2):
        to_update: list[tuple[int, int, tuple[int, int, int, int]]] = []
        for y in range(h):
            row_off = y * w
            for x in range(w):
                idx = row_off + x
                if is_bg[idx]:
                    continue
                # Check if touching bg (8-neighbors on pass 1, 4-neighbors on pass 2)
                touches = False
                for ny in range(max(0, y - 1), min(h, y + 2)):
                    for nx in range(max(0, x - 1), min(w, x + 2)):
                        if is_bg[ny * w + nx]:
                            touches = True
                            break
                    if touches:
                        break
                if not touches:
                    continue
                r, g, b, a = px[x, y]
                if a == 0:
                    continue
                d = color_dist(r, g, b, bg)
                sat = max(r, g, b) - min(r, g, b)
                # Remove faint nearly-white fringe pixels completely
                if d <= hard_thresh + 10 and sat <= sat_cap + 6:
                    to_update.append((x, y, (r, g, b, 0)))
                    continue
                # Soft-blend and un-premultiply white halo for neutral boundary pixels
                if d <= soft_thresh and sat <= 34:
                    alpha_f = max(0.0, min(1.0, (d - hard_thresh) / (soft_thresh - hard_thresh)))
                    if alpha_f < 0.08:
                        to_update.append((x, y, (r, g, b, 0)))
                    else:
                        # Un-blend from white background so Dark Mode has crisp rich edges
                        nr = max(0, min(255, round((r - br * (1.0 - alpha_f)) / alpha_f)))
                        ng = max(0, min(255, round((g - bg_c * (1.0 - alpha_f)) / alpha_f)))
                        nb = max(0, min(255, round((b - bb * (1.0 - alpha_f)) / alpha_f)))
                        to_update.append((x, y, (nr, ng, nb, round(a * alpha_f))))
        for x, y, val in to_update:
            px[x, y] = val
            if val[3] == 0:
                is_bg[y * w + x] = 1

    # Compute tight bounding box
    alpha = rgba.getchannel("A")
    bbox = alpha.getbbox()
    fg_pixels = sum(1 for v in alpha.get_flattened_data() if v > 16)
    fill_ratio = fg_pixels / max(1, total)

    clipped_edges: list[str] = []
    if bbox:
        bx0, by0, bx1, by1 = bbox
        if bx0 <= 1:
            clipped_edges.append("L")
        if by0 <= 1:
            clipped_edges.append("T")
        if bx1 >= w - 1:
            clipped_edges.append("R")
        if by1 >= h - 1:
            clipped_edges.append("B")

    return rgba, {
        "bbox": bbox,
        "fillRatio": round(fill_ratio, 4),
        "clippedEdges": clipped_edges,
    }


def normalize_to_canvas(rgba: Image.Image, bbox: tuple[int, int, int, int] | None) -> Image.Image:
    canvas = Image.new("RGBA", (CELL_OUT, CELL_OUT), (0, 0, 0, 0))
    if not bbox:
        return canvas
    crop = rgba.crop(bbox)
    cw, ch = crop.size
    if cw == 0 or ch == 0:
        return canvas
    scale = TARGET_CONTENT_PX / max(cw, ch)
    nw = max(1, round(cw * scale))
    nh = max(1, round(ch * scale))
    resized = crop.resize((nw, nh), Image.Resampling.LANCZOS)
    ox = (CELL_OUT - nw) // 2
    oy = (CELL_OUT - nh) // 2
    canvas.paste(resized, (ox, oy), resized)
    return canvas


def load_font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = [
        "C:/Windows/Fonts/segoeui.ttf",
        "C:/Windows/Fonts/arial.ttf",
        "C:/Windows/Fonts/calibri.ttf",
    ]
    for path in candidates:
        if Path(path).exists():
            try:
                return ImageFont.truetype(path, size)
            except OSError:
                pass
    return ImageFont.load_default()


def render_qa_sheet(
    sheet_num: int,
    sheet_title: str,
    entries: list[dict[str, Any]],
    icons_by_id: dict[str, Image.Image],
    raw_size: tuple[int, int],
    x_cuts: list[int],
    y_cuts: list[int],
    stats: list[dict[str, Any]],
) -> Path:
    """Create a rich Light + Dark + Mobile-Size (44/36/26 px) QA contact sheet."""
    font_title = load_font(20)
    font_sub = load_font(13)
    font_label = load_font(11)
    font_tiny = load_font(9)

    cell_card = 118
    pad = 16
    grid_w = GRID_N * cell_card + (GRID_N - 1) * 8
    total_w = grid_w * 2 + pad * 3

    top_h = 68
    panel_h = 28 + GRID_N * cell_card + (GRID_N - 1) * 8
    # Mobile distance simulation section below: 36px & 44px tiles on light and dark
    sim_tile_w = 96
    sim_tile_h = 92
    sim_cols = 10
    sim_rows = math.ceil(len(entries) / sim_cols)
    sim_h = 34 + sim_rows * (sim_tile_h + 8)
    total_h = top_h + panel_h + 24 + sim_h * 2 + 24

    qa = Image.new("RGB", (total_w, total_h), (241, 245, 249))
    draw = ImageDraw.Draw(qa)

    draw.text(
        (pad, 14),
        f"Sheet {sheet_num:02d}: {sheet_title}  (Raw {raw_size[0]}x{raw_size[1]} -> 128x128 WebP Atlas)",
        fill=(15, 23, 42),
        font=font_title,
    )
    clipped_count = sum(1 for s in stats if s["clippedEdges"])
    empty_count = sum(1 for s in stats if s["fillRatio"] < 0.02)
    draw.text(
        (pad, 38),
        f"Cuts X={x_cuts}  Y={y_cuts}  |  Warnings: {clipped_count} edge-touch, {empty_count} empty",
        fill=(185, 28, 28) if (clipped_count or empty_count) else (21, 128, 61),
        font=font_sub,
    )

    for mode_idx, (mode_name, bg_col, card_col, text_col, border_col) in enumerate(
        [
            ("LIGHT MODE (100px Vorschau)", (248, 250, 252), (255, 255, 255), (15, 23, 42), (226, 232, 240)),
            ("DARK MODE (100px Vorschau)", (15, 23, 42), (30, 41, 59), (241, 245, 249), (51, 65, 85)),
        ]
    ):
        px0 = pad + mode_idx * (grid_w + pad)
        py0 = top_h
        draw.rounded_rectangle([px0 - 6, py0 - 4, px0 + grid_w + 6, py0 + panel_h + 6], radius=12, fill=bg_col)
        draw.text((px0 + 4, py0 + 2), mode_name, fill=text_col, font=font_sub)

        for idx, entry in enumerate(entries):
            r, c = entry["row"], entry["col"]
            cx = px0 + c * (cell_card + 8)
            cy = py0 + 24 + r * (cell_card + 8)
            st = stats[idx]
            edge_warn = bool(st["clippedEdges"])
            outline = (220, 38, 38) if edge_warn else border_col
            draw.rounded_rectangle([cx, cy, cx + cell_card, cy + cell_card], radius=12, fill=card_col, outline=outline, width=2 if edge_warn else 1)

            icon_img = icons_by_id[entry["id"]].resize((84, 84), Image.Resampling.LANCZOS)
            qa.paste(icon_img, (cx + (cell_card - 84) // 2, cy + 8), icon_img)
            lbl = entry["label"]
            if len(lbl) > 15:
                lbl = lbl[:14] + "…"
            draw.text((cx + 6, cy + 98), lbl, fill=text_col, font=font_label)
            if edge_warn:
                draw.text((cx + 6, cy + 4), "".join(st["clippedEdges"]), fill=(220, 38, 38), font=font_tiny)

    # Mobile supermarket distance test: 36px & 26px side-by-side inside mini Korbly cards
    sim_y_start = top_h + panel_h + 24
    for mode_idx, (title, bg_col, card_col, text_col, border_col) in enumerate(
        [
            ("SUPERMARKT-DISTANZTEST LIGHT (links 36px Grid-3 / rechts 44px Grid-2 + 26px Liste)", (248, 250, 252), (255, 255, 255), (15, 23, 42), (226, 232, 240)),
            ("SUPERMARKT-DISTANZTEST DARK (links 36px Grid-3 / rechts 44px Grid-2 + 26px Liste)", (15, 23, 42), (30, 41, 59), (241, 245, 249), (51, 65, 85)),
        ]
    ):
        by0 = sim_y_start + mode_idx * (sim_h + 16)
        draw.rounded_rectangle([pad - 6, by0 - 4, total_w - pad + 6, by0 + sim_h], radius=12, fill=bg_col)
        draw.text((pad + 6, by0 + 4), title, fill=text_col, font=font_sub)

        for idx, entry in enumerate(entries):
            sr = idx // sim_cols
            sc = idx % sim_cols
            tx = pad + 14 + sc * ((total_w - pad * 2 - 28) // sim_cols)
            ty = by0 + 30 + sr * (sim_tile_h + 8)
            draw.rounded_rectangle([tx, ty, tx + sim_tile_w, ty + sim_tile_h], radius=10, fill=card_col, outline=border_col, width=1)
            src = icons_by_id[entry["id"]]
            i36 = src.resize((36, 36), Image.Resampling.LANCZOS)
            i44 = src.resize((44, 44), Image.Resampling.LANCZOS)
            i26 = src.resize((26, 26), Image.Resampling.LANCZOS)
            qa.paste(i36, (tx + 6, ty + 14), i36)
            qa.paste(i44, (tx + 46, ty + 6), i44)
            qa.paste(i26, (tx + 12, ty + 54), i26)
            lbl = entry["label"]
            if len(lbl) > 12:
                lbl = lbl[:11] + "…"
            draw.text((tx + 40, ty + 60), lbl, fill=text_col, font=font_tiny)

    QA_DIR.mkdir(parents=True, exist_ok=True)
    out_path = QA_DIR / f"sheet-{sheet_num:02d}-qa.png"
    qa.save(out_path, optimize=True)
    return out_path


def build_gemini_prompt(sheet_meta: dict[str, Any], entries: list[dict[str, Any]]) -> str:
    entries_sorted = sorted(entries, key=lambda e: (e["row"], e["col"]))
    lines = [
        "Create ONE crisp square 1:1 sprite sheet image containing exactly 25 distinct grocery app icons arranged in a strict 5 rows x 5 columns grid (5 across, 5 down).",
        "",
        "STYLE (match the attached Korbly app icon image closely):",
        "- Soft 3D clay / matte tactile toy-render icon style with smooth rounded silhouettes, gentle satin studio lighting from top-left, subtle soft rim highlights so even dark objects stay clearly separated from dark backgrounds and light objects stay crisp on white backgrounds.",
        "- Appetizing, bold, high-contrast saturated colors tailored for instant glance recognition at small smartphone size (36px) while standing in a supermarket.",
        "- Slight 3/4 front view, centered symmetrically inside its invisible grid cell, with generous clean empty white margin between ALL neighboring icons (at least 18% blank gap between icons so nothing ever touches or overlaps).",
        "",
        "CRITICAL RULES:",
        "- Pure flat solid #FFFFFF white background across the entire image.",
        "- NO grid lines, NO borders, NO boxes, NO rounded tiles behind icons, NO pedestals, NO drop shadows on the ground or background.",
        "- NO text, NO letters, NO numbers, NO words, NO brand logos anywhere on any icon or label.",
        "- Exactly ONE clear primary object per cell (do not add extra cluttered props). Make every icon's silhouette and color immediately distinct from all other icons in the sheet!",
        "",
        f"THEME: {sheet_meta['title']}",
        "",
        "EXACT 5x5 CELL LAYOUT (strictly left-to-right, top-to-bottom):",
    ]
    for r in range(GRID_N):
        row_items = [e for e in entries_sorted if e["row"] == r]
        row_desc = "; ".join(f"Col {e['col']+1}: {e['promptDesc']}" for e in row_items)
        lines.append(f"Row {r+1} -> {row_desc}")
    lines.append("")
    lines.append("Output ONLY the clean square 5x5 icon grid image on solid pure #FFFFFF white background.")
    return "\n".join(lines)


def slice_sheet(
    sheet_num: int,
    manifest: dict[str, Any],
    save_individual: bool = True,
) -> tuple[dict[str, Image.Image], dict[str, Any]]:
    raw_path = find_raw_sheet(sheet_num)
    if not raw_path:
        raise FileNotFoundError(f"Missing raw sheet image for sheet {sheet_num:02d} in {RAW_DIR}")

    sheet_meta = next(s for s in manifest["sheets"] if s["sheet"] == sheet_num)
    entries = sorted(
        [e for e in manifest["icons"] if e["sheet"] == sheet_num],
        key=lambda e: (e["row"], e["col"]),
    )
    if len(entries) != GRID_N * GRID_N:
        raise ValueError(f"Sheet {sheet_num:02d} has {len(entries)} entries, expected {GRID_N * GRID_N}")

    img = Image.open(raw_path).convert("RGBA")
    bg = estimate_background_rgb(img)
    x_cuts, y_cuts = detect_grid_cuts(img, bg)

    icons_by_id: dict[str, Image.Image] = {}
    stats: list[dict[str, Any]] = []
    if save_individual:
        INDIVIDUAL_DIR.mkdir(parents=True, exist_ok=True)

    for entry in entries:
        r, c = entry["row"], entry["col"]
        x0, x1 = x_cuts[c], x_cuts[c + 1]
        y0, y1 = y_cuts[r], y_cuts[r + 1]
        cell = img.crop((x0, y0, x1, y1))
        cleaned, st = remove_background_floodfill(
            cell,
            bg=bg,
            punch_inner_white=bool(entry.get("punchInnerWhite", False)),
        )
        normalized = normalize_to_canvas(cleaned, st["bbox"])
        icons_by_id[entry["id"]] = normalized
        st["id"] = entry["id"]
        st["row"] = r
        st["col"] = c
        stats.append(st)
        if save_individual:
            slug = entry["id"].split(":", 1)[1]
            normalized.save(INDIVIDUAL_DIR / f"{slug}.png")

    qa_path = render_qa_sheet(
        sheet_num=sheet_num,
        sheet_title=sheet_meta["title"],
        entries=entries,
        icons_by_id=icons_by_id,
        raw_size=img.size,
        x_cuts=x_cuts,
        y_cuts=y_cuts,
        stats=stats,
    )
    report = {
        "sheet": sheet_num,
        "rawPath": str(raw_path),
        "rawSize": img.size,
        "bgRgb": bg,
        "xCuts": x_cuts,
        "yCuts": y_cuts,
        "qaPath": str(qa_path),
        "warnings": [s for s in stats if s["clippedEdges"] or s["fillRatio"] < 0.02],
        "stats": stats,
    }
    return icons_by_id, report


def pack_atlases_and_write_ts(manifest: dict[str, Any], all_icons: dict[str, Image.Image]) -> None:
    PUBLIC_DB_DIR.mkdir(parents=True, exist_ok=True)
    # Deterministic order: sheet 1..16, row 0..4, col 0..4
    ordered = sorted(
        manifest["icons"],
        key=lambda e: (e["sheet"], e["row"], e["col"]),
    )
    missing = [e["id"] for e in ordered if e["id"] not in all_icons]
    if missing:
        raise RuntimeError(f"Cannot pack atlases: {len(missing)} icons missing (first 10: {missing[:10]})")

    atlas_count = math.ceil(len(ordered) / (ATLAS_GRID * ATLAS_GRID))
    ts_entries: list[dict[str, Any]] = []
    legacy_map: dict[str, str] = {}

    for atlas_idx in range(atlas_count):
        chunk = ordered[atlas_idx * 100 : (atlas_idx + 1) * 100]
        atlas_img = Image.new("RGBA", (ATLAS_SIZE, ATLAS_SIZE), (0, 0, 0, 0))
        for local_idx, entry in enumerate(chunk):
            ar = local_idx // ATLAS_GRID
            ac = local_idx % ATLAS_GRID
            icon_img = all_icons[entry["id"]]
            atlas_img.paste(icon_img, (ac * CELL_OUT, ar * CELL_OUT), icon_img)
            ts_entries.append(
                {
                    "id": entry["id"],
                    "label": entry["label"],
                    "category": entry["category"],
                    "emoji": entry["emoji"],
                    "keywords": entry["keywords"],
                    "atlas": atlas_idx,
                    "col": ac,
                    "row": ar,
                }
            )
            for leg in entry.get("legacyIds", []):
                if leg not in legacy_map:
                    legacy_map[leg] = entry["id"]

        out_webp = PUBLIC_DB_DIR / f"korbly-atlas-{atlas_idx}.webp"
        atlas_img.save(out_webp, format="WEBP", quality=WEBP_QUALITY, method=6)
        size_kb = out_webp.stat().st_size / 1024
        print(f"Wrote {out_webp.name}: {len(chunk)} icons, {size_kb:.1f} KiB")

    ts_content = (
        "// AUTOMATISCH ERZEUGT von scripts/slice-korbly-icons.py — nicht von Hand ändern.\n"
        "// Quelle: Eigene Korbly Soft-3D-Clay-Icons (4 kompakte 10x10 WebP-Atlanten).\n"
        "export interface GeneratedIconEntry {\n"
        "  id: string;\n"
        "  label: string;\n"
        "  category: string;\n"
        "  emoji: string;\n"
        "  keywords: string;\n"
        "  atlas: number;\n"
        "  col: number;\n"
        "  row: number;\n"
        "}\n\n"
        f"export const KORBLY_ATLAS_GRID = {ATLAS_GRID};\n"
        f"export const KORBLY_ATLAS_COUNT = {atlas_count};\n\n"
        f"export const ICON_CATEGORY_LABELS: Record<string, string> = {json.dumps(CATEGORY_LABELS, ensure_ascii=False, indent=2)};\n\n"
        f"export const KORBLY_ICONS: GeneratedIconEntry[] = {json.dumps(ts_entries, ensure_ascii=False, indent=2)};\n\n"
        f"export const LEGACY_ICON_ID_MAP: Record<string, string> = {json.dumps(legacy_map, ensure_ascii=False, indent=2)};\n"
    )
    TS_OUT_PATH.write_text(ts_content, encoding="utf-8")
    total_kb = sum(
        (PUBLIC_DB_DIR / f"korbly-atlas-{i}.webp").stat().st_size / 1024 for i in range(atlas_count)
    )
    print(f"Generated {TS_OUT_PATH.relative_to(ROOT)} ({len(ts_entries)} icons, {len(legacy_map)} legacy mappings, total atlases {total_kb:.1f} KiB)")


def export_prompts(manifest: dict[str, Any]) -> None:
    PROMPTS_DIR.mkdir(parents=True, exist_ok=True)
    for sheet_meta in manifest["sheets"]:
        snum = sheet_meta["sheet"]
        entries = [e for e in manifest["icons"] if e["sheet"] == snum]
        prompt = build_gemini_prompt(sheet_meta, entries)
        (PROMPTS_DIR / f"sheet-{snum:02d}.txt").write_text(prompt, encoding="utf-8")
    print(f"Exported {len(manifest['sheets'])} Gemini prompt files to {PROMPTS_DIR.relative_to(ROOT)}")


POLISH_ORDER: list[tuple[str, bool]] = [
    ("kb:schlagsahne", False),
    ("kb:kochsahne", False),
    ("kb:sauerrahm", False),
    ("kb:creme-fraiche", False),
    ("kb:buttermilch", False),
    ("kb:kondensmilch", False),
    ("kb:pudding", False),
    ("kb:wiener", True),
    ("kb:durian", False),
]


def find_polish_sheet() -> Path | None:
    for ext in (".png", ".webp", ".jpg", ".jpeg"):
        p = RAW_DIR / f"sheet-polish{ext}"
        if p.exists():
            return p
    return None


def apply_polish_sheet(all_icons: dict[str, Image.Image], manifest: dict[str, Any], save_individual: bool = True) -> Path | None:
    polish_path = find_polish_sheet()
    if not polish_path:
        return None
    img = Image.open(polish_path).convert("RGBA")
    bg = estimate_background_rgb(img)
    x_cuts, y_cuts = detect_grid_cuts(img, bg, n_cells=3)
    by_id = {e["id"]: e for e in manifest["icons"]}

    font_title = load_font(20)
    font_label = load_font(12)
    cell_card = 156
    pad = 16
    gw = 3 * cell_card + 2 * 10
    qa = Image.new("RGB", (gw * 2 + pad * 3, 72 + 3 * cell_card + 2 * 10 + 24), (241, 245, 249))
    draw = ImageDraw.Draw(qa)
    draw.text((pad, 16), f"Polish Sheet (3x3 Overrides, raw {img.size[0]}x{img.size[1]})", fill=(15, 23, 42), font=font_title)

    for idx, (icon_id, punch) in enumerate(POLISH_ORDER):
        r, c = idx // 3, idx % 3
        cell = img.crop((x_cuts[c], y_cuts[r], x_cuts[c + 1], y_cuts[r + 1]))
        cleaned, st = remove_background_floodfill(cell, bg=bg, punch_inner_white=punch)
        norm = normalize_to_canvas(cleaned, st["bbox"])
        all_icons[icon_id] = norm
        if save_individual:
            slug = icon_id.split(":", 1)[1]
            norm.save(INDIVIDUAL_DIR / f"{slug}.png")
        lbl = by_id[icon_id]["label"] if icon_id in by_id else icon_id
        for mi, (bgc, cc, tc) in enumerate([((248, 250, 252), (255, 255, 255), (15, 23, 42)), ((15, 23, 42), (30, 41, 59), (241, 245, 249))]):
            px0 = pad + mi * (gw + pad)
            py0 = 56
            if idx == 0:
                draw.rounded_rectangle([px0 - 6, py0 - 6, px0 + gw + 6, py0 + 3 * cell_card + 2 * 10 + 6], radius=12, fill=bgc)
            cx = px0 + c * (cell_card + 10)
            cy = py0 + r * (cell_card + 10)
            draw.rounded_rectangle([cx, cy, cx + cell_card, cy + cell_card], radius=12, fill=cc)
            prev = norm.resize((112, 112), Image.Resampling.LANCZOS)
            qa.paste(prev, (cx + (cell_card - 112) // 2, cy + 8), prev)
            draw.text((cx + 10, cy + 128), lbl, fill=tc, font=font_label)
            if st["clippedEdges"]:
                print(f"  WARN polish {icon_id}: edges={st['clippedEdges']} fill={st['fillRatio']}")

    qa_out = QA_DIR / "sheet-polish-qa.png"
    qa.save(qa_out, optimize=True)
    print(f"Applied 9 polish overrides from {polish_path.name}, qa={qa_out.name}")
    return qa_out


EXTRA_GERMAN_ORDER: list[dict[str, Any]] = [
    {
        "id": "kb:kloesse",
        "label": "Klöße / Kartoffelklöße",
        "category": "vorrat",
        "emoji": "🥔",
        "keywords": "klöße klöse kartoffelklöße kloß kloßteig knödel kartoffelknödel potato dumplings",
        "punch": False,
    },
    {
        "id": "kb:semmelknoedel",
        "label": "Semmelknödel",
        "category": "vorrat",
        "emoji": "🍞",
        "keywords": "semmelknödel semmelklöße serviettenknödel brezenknödel bread dumplings",
        "punch": False,
    },
    {
        "id": "kb:maultaschen",
        "label": "Maultaschen",
        "category": "kuehlregal",
        "emoji": "🥟",
        "keywords": "maultaschen maultasche schwäbisch",
        "punch": False,
    },
    {
        "id": "kb:schupfnudeln",
        "label": "Schupfnudeln",
        "category": "kuehlregal",
        "emoji": "🥔",
        "keywords": "schupfnudeln bubespitzle",
        "punch": False,
    },
]


def find_extra_german_sheet() -> Path | None:
    for ext in (".png", ".webp", ".jpg", ".jpeg"):
        p = RAW_DIR / f"sheet-extra{ext}"
        if p.exists():
            return p
    return None


def apply_extra_german_sheet(all_icons: dict[str, Image.Image], manifest: dict[str, Any], save_individual: bool = True) -> list[dict[str, Any]]:
    extra_path = find_extra_german_sheet()
    if not extra_path:
        return []
    img = Image.open(extra_path).convert("RGBA")
    bg = estimate_background_rgb(img)
    x_cuts, y_cuts = detect_grid_cuts(img, bg, n_cells=2)

    font_title = load_font(20)
    font_label = load_font(12)
    cell_card = 176
    pad = 16
    gw = 2 * cell_card + 12
    qa = Image.new("RGB", (gw * 2 + pad * 3, 72 + 2 * cell_card + 12 + 24), (241, 245, 249))
    draw = ImageDraw.Draw(qa)
    draw.text((pad, 16), f"Extra German Sheet (2x2, raw {img.size[0]}x{img.size[1]})", fill=(15, 23, 42), font=font_title)

    added: list[dict[str, Any]] = []
    for idx, meta in enumerate(EXTRA_GERMAN_ORDER):
        r, c = idx // 2, idx % 2
        cell = img.crop((x_cuts[c], y_cuts[r], x_cuts[c + 1], y_cuts[r + 1]))
        cleaned, st = remove_background_floodfill(cell, bg=bg, punch_inner_white=bool(meta["punch"]))
        norm = normalize_to_canvas(cleaned, st["bbox"])
        all_icons[meta["id"]] = norm
        if save_individual:
            slug = meta["id"].split(":", 1)[1]
            norm.save(INDIVIDUAL_DIR / f"{slug}.png")
        added.append(
            {
                "sheet": 17,
                "row": r,
                "col": c,
                "id": meta["id"],
                "label": meta["label"],
                "category": meta["category"],
                "emoji": meta["emoji"],
                "keywords": meta["keywords"],
                "promptDesc": meta["label"],
                "legacyIds": [],
            }
        )
        for mi, (bgc, cc, tc) in enumerate([((248, 250, 252), (255, 255, 255), (15, 23, 42)), ((15, 23, 42), (30, 41, 59), (241, 245, 249))]):
            px0 = pad + mi * (gw + pad)
            py0 = 56
            if idx == 0:
                draw.rounded_rectangle([px0 - 6, py0 - 6, px0 + gw + 6, py0 + 2 * cell_card + 12 + 6], radius=12, fill=bgc)
            cx = px0 + c * (cell_card + 12)
            cy = py0 + r * (cell_card + 12)
            draw.rounded_rectangle([cx, cy, cx + cell_card, cy + cell_card], radius=12, fill=cc)
            prev = norm.resize((124, 124), Image.Resampling.LANCZOS)
            qa.paste(prev, (cx + (cell_card - 124) // 2, cy + 10), prev)
            draw.text((cx + 12, cy + 144), meta["label"], fill=tc, font=font_label)
            if st["clippedEdges"]:
                print(f"  WARN extra {meta['id']}: edges={st['clippedEdges']} fill={st['fillRatio']}")

    qa_out = QA_DIR / "sheet-extra-qa.png"
    qa.save(qa_out, optimize=True)
    print(f"Added {len(added)} extra German icons from {extra_path.name}, qa={qa_out.name}")
    manifest["icons"].extend(added)
    return added


def main() -> int:
    parser = argparse.ArgumentParser(description="Slice Korbly 5x5 icon sheets and pack WebP atlases.")
    parser.add_argument("--sheet", type=int, help="Slice & QA a single sheet (1..16).")
    parser.add_argument("--sheets", type=str, help="Comma-separated list of sheets to slice & QA.")
    parser.add_argument("--all", action="store_true", help="Slice all 16 sheets, apply polish sheet if present, pack WebP atlases & generate TS.")
    parser.add_argument("--pack-from-cache", action="store_true", help="Reuse cached individual 128x128 PNGs, apply polish & extra sheets, pack WebP atlases & generate TS.")
    parser.add_argument("--prompts", action="store_true", help="Export Gemini prompt .txt files for all 16 sheets.")
    parser.add_argument("--no-individual", action="store_true", help="Skip writing individual 128x128 PNGs.")
    args = parser.parse_args()

    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))

    if args.prompts:
        export_prompts(manifest)
        if not (args.sheet or args.sheets or args.all):
            return 0

    if args.sheet:
        _, report = slice_sheet(args.sheet, manifest, save_individual=not args.no_individual)
        print(
            f"Sheet {args.sheet:02d}: raw={report['rawSize']}, bg={report['bgRgb']}, "
            f"warnings={len(report['warnings'])}, qa={report['qaPath']}"
        )
        for w in report["warnings"]:
            print(f"  WARN {w['id']} (r{w['row']} c{w['col']}): fill={w['fillRatio']} edges={w['clippedEdges']}")
        return 0

    if args.sheets:
        nums = [int(s.strip()) for s in args.sheets.split(",") if s.strip()]
        for n in nums:
            _, report = slice_sheet(n, manifest, save_individual=not args.no_individual)
            print(f"Sheet {n:02d}: raw={report['rawSize']}, warnings={len(report['warnings'])}, qa={report['qaPath']}")
            for w in report["warnings"]:
                print(f"  WARN {w['id']} (r{w['row']} c{w['col']}): fill={w['fillRatio']} edges={w['clippedEdges']}")
        return 0

    if args.pack_from_cache:
        all_icons: dict[str, Image.Image] = {}
        for entry in manifest["icons"]:
            slug = entry["id"].split(":", 1)[1]
            p = INDIVIDUAL_DIR / f"{slug}.png"
            if not p.exists():
                raise FileNotFoundError(f"Missing cached icon {p}")
            all_icons[entry["id"]] = Image.open(p).convert("RGBA")
        apply_polish_sheet(all_icons, manifest, save_individual=not args.no_individual)
        apply_extra_german_sheet(all_icons, manifest, save_individual=not args.no_individual)
        pack_atlases_and_write_ts(manifest, all_icons)
        return 0

    if args.all:
        all_icons: dict[str, Image.Image] = {}
        reports: list[dict[str, Any]] = []
        for s_meta in manifest["sheets"]:
            snum = s_meta["sheet"]
            icons_map, report = slice_sheet(snum, manifest, save_individual=not args.no_individual)
            all_icons.update(icons_map)
            reports.append(report)
            print(f"Sheet {snum:02d}: raw={report['rawSize']}, warnings={len(report['warnings'])}, qa={Path(report['qaPath']).name}")
            for w in report["warnings"]:
                print(f"  WARN {w['id']} (r{w['row']} c{w['col']}): fill={w['fillRatio']} edges={w['clippedEdges']}")
        apply_polish_sheet(all_icons, manifest, save_individual=not args.no_individual)
        apply_extra_german_sheet(all_icons, manifest, save_individual=not args.no_individual)
        (QA_DIR / "qa-report.json").write_text(json.dumps(reports, ensure_ascii=False, indent=2), encoding="utf-8")
        pack_atlases_and_write_ts(manifest, all_icons)
        return 0

    parser.print_help()
    return 1


if __name__ == "__main__":
    sys.exit(main())
