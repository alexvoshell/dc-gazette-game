#!/usr/bin/env python3
"""Build three anchored health-crate sprites from supplied pose PNGs."""
import argparse
from build_sprite_sheet import (
    alpha_bbox,
    blit,
    crop,
    load_png,
    make_blank,
    resize_area,
    save_png,
)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--intact", required=True)
    parser.add_argument("--damaged", required=True)
    parser.add_argument("--broken", required=True)
    parser.add_argument("--out-dir", required=True)
    args = parser.parse_args()
    for name, path, max_width, max_height in (
        ("intact", args.intact, 35, 32),
        ("damaged", args.damaged, 38, 32),
        ("broken", args.broken, 46, 25),
    ):
        # These references have a slightly tinted paper background.
        image = load_png(path)
        for row in image:
            for x, (r, g, b, a) in enumerate(row):
                light = min(r, g, b)
                spread = max(r, g, b) - light
                if (light > 175 and spread < 40) or (light > 125 and spread < 16):
                    row[x] = (0, 0, 0, 0)
        # Ignore stray pixels around the outer edge of the source canvas.
        h, w = len(image), len(image[0])
        image = crop(image, w // 10, h // 16, w * 9 // 10, h * 15 // 16)
        x0, y0, x1, y1 = alpha_bbox(image)
        image = crop(image, x0, y0, x1, y1)
        scale = min(max_width / len(image[0]), max_height / len(image))
        image = resize_area(image, max(1, round(len(image[0]) * scale)), max(1, round(len(image) * scale)))
        cell = make_blank(48, 40)
        blit(cell, image, (48 - len(image[0])) // 2, 38 - len(image))
        save_png(f"{args.out_dir}/{name}.png", cell)


if __name__ == "__main__":
    main()
