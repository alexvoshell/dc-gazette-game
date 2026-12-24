#!/usr/bin/env python3
"""Prepare supplied stage paintings for the game's four parallax layers.

The renderer scales each layer to its fixed screen band. Skyline and storefront
art is keyed from magenta; the street source is cropped below the buildings so
only the sidewalk and playable roadway appear in the ground band.
"""

from __future__ import annotations

import argparse
import os

from build_sprite_sheet import crop, load_png, resize_area, save_png


def prepare(source: str, target: str, bounds: tuple[int, int, int, int], size: tuple[int, int], keyed: bool) -> None:
    image = load_png(source)
    if keyed:
        # Some magenta sky pockets are enclosed by power lines and roof shapes,
        # so border-only flood fill leaves visible holes in the keyed layer.
        image = [
            [
                (0, 0, 0, 0)
                if r > 145 and b > 145 and g < 105
                else px
                for px in row
                for r, g, b, _ in (px,)
            ]
            for row in image
        ]
    image = crop(image, *bounds)
    save_png(target, resize_area(image, *size))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sky", required=True)
    parser.add_argument("--far", required=True)
    parser.add_argument("--mid", required=True)
    parser.add_argument("--street", required=True)
    parser.add_argument("--out-dir", required=True)
    args = parser.parse_args()
    os.makedirs(args.out_dir, exist_ok=True)

    prepare(args.sky, os.path.join(args.out_dir, "sky.png"), (0, 0, 1376, 620), (640, 288), False)
    prepare(args.far, os.path.join(args.out_dir, "far.png"), (0, 140, 1376, 520), (640, 176), True)
    prepare(args.mid, os.path.join(args.out_dir, "mid.png"), (0, 0, 1584, 672), (640, 272), True)
    prepare(args.street, os.path.join(args.out_dir, "ground.png"), (0, 275, 1584, 672), (640, 160), False)


if __name__ == "__main__":
    main()
