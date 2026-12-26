#!/usr/bin/env python3
"""Prepare the supplied Maduro Compound paintings for the stage renderer."""

import argparse
import os

from build_sprite_sheet import blit, crop, load_png, make_blank, resize_area, save_png


def key_paper(image, threshold=220):
    """Remove the near-white backdrop, including gaps between fence bars."""
    return [
        [
            (0, 0, 0, 0) if min(r, g, b) > threshold and max(r, g, b) - min(r, g, b) < 30 else (r, g, b, a)
            for r, g, b, a in row
        ]
        for row in image
    ]


def prepare(source, target, top, bottom, band_height, canvas_height, keyed, threshold=220):
    image = load_png(source)
    height, width = len(image), len(image[0])
    image = crop(image, 0, round(height * top), width, round(height * bottom))
    if keyed:
        image = key_paper(image, threshold)
    # Mirroring the second half makes the scrolling tile continuous at both edges.
    image = resize_area(image, 320, band_height)
    tile = make_blank(640, canvas_height)
    y = canvas_height - band_height
    blit(tile, image, 0, y)
    blit(tile, [list(reversed(row)) for row in image], 320, y)
    save_png(target, tile)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for layer in ("sky", "far", "mid", "ground"):
        parser.add_argument(f"--{layer}")
    parser.add_argument("--out-dir", required=True)
    args = parser.parse_args()
    if not any((args.sky, args.far, args.mid, args.ground)):
        parser.error("provide at least one layer image")
    os.makedirs(args.out_dir, exist_ok=True)
    for name, top, bottom, band_height, canvas_height, keyed in (
        ("sky", 0.015, 0.985, 132, 132, False),
        ("far", 0, 0.86, 76, 132, True),
        ("mid", 0.43, 0.86, 44, 132, True),
        ("ground", 0.04, 1, 100, 100, False),
    ):
        if not getattr(args, name):
            continue
        prepare(
            getattr(args, name), os.path.join(args.out_dir, f"{name}.png"),
            top, bottom, band_height, canvas_height, keyed, 180 if name == "ground" else 220,
        )


if __name__ == "__main__":
    main()
