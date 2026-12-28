#!/usr/bin/env python3
"""Build the Paperboy newspaper sprite from a dark-background PNG."""

import argparse

from build_sprite_sheet import crop, load_png, remove_border_background, resize_area, save_png


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", required=True)
    parser.add_argument("--output", required=True)
    args = parser.parse_args()

    image = remove_border_background(load_png(args.source), tolerance=35)
    # Find the printed pages while ignoring faint specks in the background.
    points = [
        (x, y)
        for y, row in enumerate(image)
        for x, (r, g, b, a) in enumerate(row)
        if a and max(r, g, b) > 75
    ]
    if not points:
        raise ValueError("No newspaper found in the source image.")
    left = max(0, min(x for x, _ in points) - 3)
    top = max(0, min(y for _, y in points) - 3)
    right = min(len(image[0]), max(x for x, _ in points) + 4)
    bottom = min(len(image), max(y for _, y in points) + 4)
    image = crop(image, left, top, right, bottom)
    save_png(args.output, resize_area(image, 32, 26))


if __name__ == "__main__":
    main()
