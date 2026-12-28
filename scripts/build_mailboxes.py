#!/usr/bin/env python3
"""Extract the front and back mailbox views from the supplied reference sheet."""

import argparse
from pathlib import Path

from build_sprite_sheet import crop, load_png, save_png


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", required=True)
    parser.add_argument("--out-dir", required=True)
    args = parser.parse_args()
    image = load_png(args.source)
    if (len(image[0]), len(image)) != (1376, 768):
        parser.error("Expected the original 1376×768 mailbox reference sheet.")

    # Bounds and label exclusions are in source pixels.
    for name, bounds, label in (
        ("far", (55, 34, 330, 725), (255, 320, 350, 402)),
        ("near", (730, 48, 998, 725), (929, 320, 1010, 402)),
    ):
        left, top, right, bottom = bounds
        mailbox = crop(image, left, top, right, bottom)
        lx, ly, rx, ry = label
        for y, row in enumerate(mailbox):
            for x, (r, g, b, a) in enumerate(row):
                # Clear the white sheet and its labels, preserving the painted metal.
                if (lx <= x + left < rx and ly <= y + top < ry) or (
                    min(r, g, b) >= 230 and max(r, g, b) - min(r, g, b) < 20
                ):
                    row[x] = (0, 0, 0, 0)
        save_png(str(Path(args.out_dir) / f"{name}.png"), mailbox)


if __name__ == "__main__":
    main()
