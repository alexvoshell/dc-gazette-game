#!/usr/bin/env python3
"""Build a standard64 rider sheet with the delivery vehicle included."""

import argparse
import os

from build_sprite_sheet import (
    alpha_bbox,
    blit,
    crop,
    fit_to_cell,
    load_png,
    make_blank,
    remove_border_background,
    resize_area,
    save_png,
    tint_flash,
)


def remove_light_neutrals(image):
    """Clear enclosed white background between spokes and around the rider."""
    return [
        [
            (0, 0, 0, 0) if min(r, g, b) >= 210 and max(r, g, b) - min(r, g, b) <= 24 else (r, g, b, a)
            for r, g, b, a in row
        ]
        for row in image
    ]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--side", required=True, help="Left-facing side view")
    parser.add_argument("--portrait", required=True, help="Rear view showing the face")
    parser.add_argument("--out-dir", required=True)
    parser.add_argument(
        "--side-crop", nargs=4, type=float, default=(0.27, 0.11, 0.73, 0.97),
        metavar=("LEFT", "TOP", "RIGHT", "BOTTOM"), help="Normalized side-view bounds",
    )
    parser.add_argument(
        "--portrait-crop", nargs=4, type=float, default=(0.46, 0.16, 0.61, 0.43),
        metavar=("LEFT", "TOP", "RIGHT", "BOTTOM"), help="Normalized portrait bounds",
    )
    args = parser.parse_args()
    os.makedirs(args.out_dir, exist_ok=True)

    source = load_png(args.side)
    h, w = len(source), len(source[0])
    # Crop away the surrounding background and any exhaust plume.
    left, top, right, bottom = args.side_crop
    source = crop(source, round(w * left), round(h * top), round(w * right), round(h * bottom))
    source = [list(reversed(row)) for row in source]
    rider = remove_light_neutrals(remove_border_background(source))
    rider = crop(rider, *alpha_bbox(rider))

    sheet = make_blank(384, 384)
    # The supplied side view is shared across states with small frame offsets.
    offsets = (
        ((0, 0), (0, -1), (0, -1), (0, 0)),
        ((0, 0), (1, -1), (1, 0), (0, 0), (-1, -1), (-1, 0)),
        ((0, -1), (0, -2), (0, 0)),
        ((-1, 0), (2, -1), (1, 0)),
        ((-2, 0), (-1, 0)),
        ((0, 0),),
    )
    for row, frames in enumerate(offsets):
        for col, (dx, dy) in enumerate(frames):
            frame = fit_to_cell(rider, 64, 48, 32, 60, offset_x=dx, offset_y=dy)
            if row == 4 and col == 0:
                frame = tint_flash(frame)
            blit(sheet, frame, col * 64, row * 64)
    save_png(os.path.join(args.out_dir, "sheet.png"), sheet)

    source = load_png(args.portrait)
    h, w = len(source), len(source[0])
    left, top, right, bottom = args.portrait_crop
    head = crop(source, round(w * left), round(h * top), round(w * right), round(h * bottom))
    head = remove_border_background(head)
    head = crop(head, *alpha_bbox(head))
    save_png(os.path.join(args.out_dir, "portrait.png"), resize_area(head, 64, 64))


if __name__ == "__main__":
    main()
