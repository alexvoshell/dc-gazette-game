#!/usr/bin/env python3
"""
Convert flat-background character pose PNGs (e.g., white or #FF00FF magenta)
into a standard64 RGBA sprite sheet (`384x384`, 6 cols x 6 rows of 64x64 cells)
plus a `64x64` bust portrait PNG.

Uses only the Python standard library (zero pip dependencies).

Example:
  python3 scripts/build_sprite_sheet.py \\
    --idle path/to/idle.png \\
    --move path/to/move.png \\
    --attack path/to/attack.png \\
    --out-dir public/assets/sprites/characters/lars
"""

from __future__ import annotations

import argparse
import os
import struct
import zlib
from collections import deque
from typing import List, Tuple

Pixel = Tuple[int, int, int, int]
Image = List[List[Pixel]]


def paeth(a: int, b: int, c: int) -> int:
    p = a + b - c
    pa = abs(p - a)
    pb = abs(p - b)
    pc = abs(p - c)
    if pa <= pb and pa <= pc:
        return a
    if pb <= pc:
        return b
    return c


def load_png(path: str) -> Image:
    with open(path, "rb") as f:
        data = f.read()

    if data[:8] != b"\x89PNG\r\n\x1a\n":
        raise ValueError(f"{path} is not a valid PNG")

    pos = 8
    width = height = bit_depth = color_type = 0
    idat = bytearray()

    while pos < len(data):
        length = struct.unpack(">I", data[pos : pos + 4])[0]
        ctype = data[pos + 4 : pos + 8]
        chunk = data[pos + 8 : pos + 8 + length]
        pos += 12 + length

        if ctype == b"IHDR":
            width, height, bit_depth, color_type, _, _, interlace = struct.unpack(
                ">IIBBBBB", chunk
            )
            if bit_depth != 8 or interlace != 0 or color_type not in (2, 6):
                raise ValueError(
                    f"Unsupported PNG format in {path}: "
                    f"bit_depth={bit_depth}, color_type={color_type}, interlace={interlace}"
                )
        elif ctype == b"IDAT":
            idat.extend(chunk)
        elif ctype == b"IEND":
            break

    bpp = 3 if color_type == 2 else 4
    stride = width * bpp
    raw = zlib.decompress(bytes(idat))

    rows: List[bytearray] = []
    idx = 0
    for y in range(height):
        ftype = raw[idx]
        idx += 1
        row = bytearray(raw[idx : idx + stride])
        idx += stride
        prev = rows[y - 1] if y > 0 else None

        if ftype == 1:  # Sub
            for i in range(bpp, stride):
                row[i] = (row[i] + row[i - bpp]) & 0xFF
        elif ftype == 2:  # Up
            if prev is not None:
                for i in range(stride):
                    row[i] = (row[i] + prev[i]) & 0xFF
        elif ftype == 3:  # Average
            for i in range(stride):
                left = row[i - bpp] if i >= bpp else 0
                up = prev[i] if prev is not None else 0
                row[i] = (row[i] + ((left + up) >> 1)) & 0xFF
        elif ftype == 4:  # Paeth
            for i in range(stride):
                left = row[i - bpp] if i >= bpp else 0
                up = prev[i] if prev is not None else 0
                ul = prev[i - bpp] if (prev is not None and i >= bpp) else 0
                row[i] = (row[i] + paeth(left, up, ul)) & 0xFF
        elif ftype != 0:
            raise ValueError(f"Unsupported PNG filter {ftype} in {path}")

        rows.append(row)

    img: Image = []
    for row in rows:
        out_row: List[Pixel] = []
        for x in range(width):
            o = x * bpp
            if bpp == 3:
                out_row.append((row[o], row[o + 1], row[o + 2], 255))
            else:
                out_row.append((row[o], row[o + 1], row[o + 2], row[o + 3]))
        img.append(out_row)

    return img


def save_png(path: str, img: Image) -> None:
    height = len(img)
    width = len(img[0])
    raw = bytearray()
    for row in img:
        raw.append(0)  # Filter type None
        for r, g, b, a in row:
            raw.extend((r, g, b, a))

    def chunk(ctype: bytes, data: bytes) -> bytes:
        crc = zlib.crc32(ctype + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + ctype + data + struct.pack(">I", crc)

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    compressed = zlib.compress(bytes(raw), level=9)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", compressed) + chunk(b"IEND", b"")

    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    with open(path, "wb") as f:
        f.write(png)


def remove_border_background(img: Image, tolerance: int = 38) -> Image:
    """Border-connected BFS flood fill so interior whites (hair/shirt/beard) stay intact."""
    h = len(img)
    w = len(img[0])
    bg_r, bg_g, bg_b, _ = img[0][0]

    def is_bg(px: Pixel) -> bool:
        r, g, b, a = px
        if a == 0:
            return True
        return (
            abs(r - bg_r) <= tolerance
            and abs(g - bg_g) <= tolerance
            and abs(b - bg_b) <= tolerance
        )

    visited = [[False] * w for _ in range(h)]
    q: deque[Tuple[int, int]] = deque()

    for x in range(w):
        if is_bg(img[0][x]):
            visited[0][x] = True
            q.append((x, 0))
        if is_bg(img[h - 1][x]):
            visited[h - 1][x] = True
            q.append((x, h - 1))
    for y in range(h):
        if is_bg(img[y][0]) and not visited[y][0]:
            visited[y][0] = True
            q.append((0, y))
        if is_bg(img[y][w - 1]) and not visited[y][w - 1]:
            visited[y][w - 1] = True
            q.append((w - 1, y))

    while q:
        x, y = q.popleft()
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                if is_bg(img[ny][nx]):
                    visited[ny][nx] = True
                    q.append((nx, ny))

    out: Image = [[(0, 0, 0, 0) if visited[y][x] else img[y][x] for x in range(w)] for y in range(h)]

    # Remove 1px bright fringe adjacent to removed background (anti-aliased white halo)
    fringe: List[Tuple[int, int]] = []
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            r, g, b, a = out[y][x]
            if a == 0:
                continue
            touches_bg = (
                out[y - 1][x][3] == 0
                or out[y + 1][x][3] == 0
                or out[y][x - 1][3] == 0
                or out[y][x + 1][3] == 0
            )
            if touches_bg and abs(r - bg_r) <= 105 and abs(g - bg_g) <= 105 and abs(b - bg_b) <= 105:
                fringe.append((x, y))

    for x, y in fringe:
        out[y][x] = (0, 0, 0, 0)

    return out


def remove_checkerboard_background(img: Image) -> Image:
    """Remove the neutral gray checkerboard used in some generated pose images."""
    out: Image = []
    for row in img:
        out_row: List[Pixel] = []
        for r, g, b, a in row:
            spread = max(r, g, b) - min(r, g, b)
            value = (r + g + b) // 3
            checker_gray = spread <= 30 and value >= 178
            out_row.append((0, 0, 0, 0) if checker_gray else (r, g, b, a))
        out.append(out_row)
    return out


def remove_white_pockets(img: Image) -> Image:
    """Clear flat white areas enclosed by a pose, such as between legs and arms."""
    return [
        [
            (0, 0, 0, 0) if min(r, g, b) >= 245 else px
            for px in row
            for r, g, b, _ in (px,)
        ]
        for row in img
    ]


def alpha_bbox(img: Image) -> Tuple[int, int, int, int]:
    h = len(img)
    w = len(img[0])
    min_x, min_y = w, h
    max_x, max_y = -1, -1
    for y in range(h):
        for x in range(w):
            if img[y][x][3] > 0:
                if x < min_x:
                    min_x = x
                if x > max_x:
                    max_x = x
                if y < min_y:
                    min_y = y
                if y > max_y:
                    max_y = y
    if max_x < min_x:
        raise ValueError("Image is completely transparent after background removal")
    return min_x, min_y, max_x + 1, max_y + 1


def crop(img: Image, x0: int, y0: int, x1: int, y1: int) -> Image:
    return [row[x0:x1] for row in img[y0:y1]]


def resize_area(img: Image, dst_w: int, dst_h: int) -> Image:
    """Premultiplied alpha area-averaging downsample to preserve crisp dark ink lines."""
    src_h = len(img)
    src_w = len(img[0])
    scale_x = src_w / dst_w
    scale_y = src_h / dst_h

    out: Image = []
    for dy in range(dst_h):
        sy0 = dy * scale_y
        sy1 = (dy + 1) * scale_y
        iy0 = int(sy0)
        iy1 = min(src_h, int(sy1) + 1)
        out_row: List[Pixel] = []

        for dx in range(dst_w):
            sx0 = dx * scale_x
            sx1 = (dx + 1) * scale_x
            ix0 = int(sx0)
            ix1 = min(src_w, int(sx1) + 1)

            sum_r = sum_g = sum_b = sum_a = total_w = 0.0
            for sy in range(iy0, iy1):
                wy = min(sy + 1, sy1) - max(sy, sy0)
                if wy <= 0:
                    continue
                row = img[sy]
                for sx in range(ix0, ix1):
                    wx = min(sx + 1, sx1) - max(sx, sx0)
                    if wx <= 0:
                        continue
                    wgt = wx * wy
                    r, g, b, a = row[sx]
                    af = a / 255.0
                    sum_r += r * af * wgt
                    sum_g += g * af * wgt
                    sum_b += b * af * wgt
                    sum_a += af * wgt
                    total_w += wgt

            if total_w > 0 and sum_a > 0:
                alpha = sum_a / total_w
                # Slightly firm up alpha for crisp arcade edges
                if alpha < 0.2:
                    out_row.append((0, 0, 0, 0))
                else:
                    r = min(255, int(round(sum_r / sum_a)))
                    g = min(255, int(round(sum_g / sum_a)))
                    b = min(255, int(round(sum_b / sum_a)))
                    a_byte = min(255, int(round(min(1.0, alpha * 1.15) * 255)))
                    out_row.append((r, g, b, a_byte))
            else:
                out_row.append((0, 0, 0, 0))

        out.append(out_row)
    return out


def make_blank(w: int, h: int, color: Pixel = (0, 0, 0, 0)) -> Image:
    return [[color for _ in range(w)] for _ in range(h)]


def blit(dst: Image, src: Image, ox: int, oy: int) -> None:
    dh = len(dst)
    dw = len(dst[0])
    for sy, row in enumerate(src):
        dy = oy + sy
        if dy < 0 or dy >= dh:
            continue
        for sx, px in enumerate(row):
            dx = ox + sx
            if dx < 0 or dx >= dw or px[3] == 0:
                continue
            dst[dy][dx] = px


def tint_flash(img: Image, amount: float = 0.65) -> Image:
    out: Image = []
    for row in img:
        out_row: List[Pixel] = []
        for r, g, b, a in row:
            if a == 0:
                out_row.append((0, 0, 0, 0))
            else:
                nr = min(255, int(round(r + (255 - r) * amount)))
                ng = min(255, int(round(g + (255 - g) * amount)))
                nb = min(255, int(round(b + (255 - b) * amount)))
                out_row.append((nr, ng, nb, a))
        out.append(out_row)
    return out


def rotate_90_ccw(img: Image) -> Image:
    h = len(img)
    w = len(img[0])
    return [[img[x][w - 1 - y] for x in range(h)] for y in range(w)]


def fit_to_cell(
    pose: Image,
    cell: int,
    target_height: int,
    anchor_x: int,
    anchor_y: int,
    offset_x: int = 0,
    offset_y: int = 0,
) -> Image:
    sh = len(pose)
    sw = len(pose[0])
    scale = target_height / sh
    nw = max(1, int(round(sw * scale)))
    nh = max(1, int(round(sh * scale)))
    if nw > cell - 4:
        fit = (cell - 4) / nw
        nw = max(1, int(round(nw * fit)))
        nh = max(1, int(round(nh * fit)))
    scaled = resize_area(pose, nw, nh)
    canvas = make_blank(cell, cell)
    ox = anchor_x - nw // 2 + offset_x
    oy = anchor_y - nh + offset_y
    blit(canvas, scaled, ox, oy)
    return canvas


def scale_nearest(img: Image, factor: int) -> Image:
    out: Image = []
    for row in img:
        expanded: List[Pixel] = []
        for px in row:
            expanded.extend([px] * factor)
        for _ in range(factor):
            out.append(list(expanded))
    return out


def build_sheet(
    idle_path: str,
    move_path: str,
    attack_path: str,
    out_dir: str,
    preview_path: str | None = None,
    move_checkerboard: bool = False,
    clear_white_pockets: bool = False,
    flip_move: bool = False,
    flip_attack: bool = False,
    flip_idle: bool = False,
) -> None:
    cell = 64
    cols = 6
    rows = 6
    anchor_x = 32
    anchor_y = 60

    idle_source = load_png(idle_path)
    if flip_idle:
        idle_source = [list(reversed(row)) for row in idle_source]
    idle_raw = remove_border_background(idle_source)
    move_source = load_png(move_path)
    if flip_move:
        move_source = [list(reversed(row)) for row in move_source]
    move_raw = (
        remove_checkerboard_background(move_source)
        if move_checkerboard
        else remove_border_background(move_source)
    )
    attack_source = load_png(attack_path)
    if flip_attack:
        attack_source = [list(reversed(row)) for row in attack_source]
    attack_raw = remove_border_background(attack_source)

    if clear_white_pockets:
        idle_raw = remove_white_pockets(idle_raw)
        move_raw = remove_white_pockets(move_raw)
        attack_raw = remove_white_pockets(attack_raw)

    idle_crop = crop(idle_raw, *alpha_bbox(idle_raw))
    move_crop = crop(move_raw, *alpha_bbox(move_raw))
    attack_crop = crop(attack_raw, *alpha_bbox(attack_raw))

    # Slightly taller detective silhouette (50px inside 64x64 cell) for readability
    idle_h = 50
    move_h = 46
    attack_h = 49

    sheet = make_blank(cols * cell, rows * cell)

    # Row 0: idle (4 frames with subtle breathing bob)
    for col, dy in enumerate((0, -1, -1, 0)):
        frame = fit_to_cell(idle_crop, cell, idle_h, anchor_x, anchor_y, offset_y=dy)
        blit(sheet, frame, col * cell, 0 * cell)

    # Row 1: walk / movement (6 frames using dash pose with arcade bounce)
    for col, (dx, dy) in enumerate(((0, 0), (1, -2), (1, -1), (0, 0), (-1, -2), (-1, -1))):
        frame = fit_to_cell(move_crop, cell, move_h, anchor_x, anchor_y, offset_x=dx, offset_y=dy)
        blit(sheet, frame, col * cell, 1 * cell)

    # Row 2: jump (3 frames: launch, apex, land prep)
    blit(sheet, fit_to_cell(move_crop, cell, move_h, anchor_x, anchor_y, offset_y=-1), 0 * cell, 2 * cell)
    blit(sheet, fit_to_cell(move_crop, cell, move_h, anchor_x, anchor_y, offset_y=-3), 1 * cell, 2 * cell)
    blit(sheet, fit_to_cell(idle_crop, cell, idle_h, anchor_x, anchor_y, offset_y=0), 2 * cell, 2 * cell)

    # Row 3: attack (3 frames: windup, active snap forward, recoil)
    blit(sheet, fit_to_cell(idle_crop, cell, idle_h, anchor_x, anchor_y, offset_x=-2), 0 * cell, 3 * cell)
    blit(sheet, fit_to_cell(attack_crop, cell, attack_h, anchor_x, anchor_y, offset_x=4), 1 * cell, 3 * cell)
    blit(sheet, fit_to_cell(attack_crop, cell, attack_h, anchor_x, anchor_y, offset_x=1), 2 * cell, 3 * cell)

    # Row 4: hurt (2 frames: hit flash + knockback lean)
    hurt_0 = tint_flash(fit_to_cell(idle_crop, cell, idle_h, anchor_x, anchor_y, offset_x=-3), 0.72)
    hurt_1 = fit_to_cell(idle_crop, cell, idle_h, anchor_x, anchor_y, offset_x=-5)
    blit(sheet, hurt_0, 0 * cell, 4 * cell)
    blit(sheet, hurt_1, 1 * cell, 4 * cell)

    # Row 5: defeated (1 frame: KO lying flat along ground baseline y=60)
    ko_rot = rotate_90_ccw(idle_crop)
    ko_frame = fit_to_cell(ko_rot, cell, 22, anchor_x, anchor_y)
    blit(sheet, ko_frame, 0 * cell, 5 * cell)

    sheet_out = os.path.join(out_dir, "sheet.png")
    save_png(sheet_out, sheet)

    # Bust portrait: top 38% square crop of idle pose -> 64x64 RGBA
    ih = len(idle_crop)
    iw = len(idle_crop[0])
    head_size = min(iw, int(ih * 0.36))
    hx0 = max(0, (iw - head_size) // 2 + int(iw * 0.04))
    hx1 = min(iw, hx0 + head_size)
    head = crop(idle_crop, hx0, 0, hx1, head_size)
    portrait = resize_area(head, 64, 64)
    portrait_out = os.path.join(out_dir, "portrait.png")
    save_png(portrait_out, portrait)

    print(f"Wrote {sheet_out} ({cols * cell}x{rows * cell})")
    print(f"Wrote {portrait_out} (64x64)")

    if preview_path:
        # Checkerboard preview so transparency & dark outlines are easy to inspect
        bg_preview = make_blank(cols * cell, rows * cell)
        for y in range(rows * cell):
            for x in range(cols * cell):
                cell_x = (x // cell)
                cell_y = (y // cell)
                if (x % cell == 0) or (y % cell == 0):
                    bg_preview[y][x] = (230, 80, 120, 255)
                else:
                    dark = ((x // 8) + (y // 8)) % 2 == 0
                    tint = 42 if (cell_x + cell_y) % 2 == 0 else 56
                    bg_preview[y][x] = (tint, tint + 2, tint + 12, 255) if dark else (tint + 18, tint + 20, tint + 30, 255)
        blit(bg_preview, sheet, 0, 0)
        save_png(preview_path, scale_nearest(bg_preview, 2))
        print(f"Wrote preview {preview_path}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Build standard64 sprite sheet from 3 pose PNGs.")
    parser.add_argument("--idle", required=True)
    parser.add_argument("--move", required=True)
    parser.add_argument("--attack", required=True)
    parser.add_argument("--out-dir", required=True)
    parser.add_argument("--preview", default=None)
    parser.add_argument(
        "--move-checkerboard",
        action="store_true",
        help="Remove a neutral checkerboard background from the move pose.",
    )
    parser.add_argument(
        "--clear-white-pockets",
        action="store_true",
        help="Clear enclosed flat-white background areas from pose images.",
    )
    parser.add_argument("--flip-move", action="store_true", help="Flip a left-facing move pose.")
    parser.add_argument("--flip-attack", action="store_true", help="Flip a left-facing attack pose.")
    parser.add_argument("--flip-idle", action="store_true", help="Flip a left-facing idle pose.")
    args = parser.parse_args()
    build_sheet(
        args.idle,
        args.move,
        args.attack,
        args.out_dir,
        args.preview,
        args.move_checkerboard,
        args.clear_white_pockets,
        args.flip_move,
        args.flip_attack,
        args.flip_idle,
    )


if __name__ == "__main__":
    main()
