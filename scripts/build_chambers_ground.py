#!/usr/bin/env python3
"""Prepare the supplied Maduro Chambers artwork as a transparent ground layer."""

import argparse

from build_maduro_layers import key_paper
from build_sprite_sheet import blit, crop, load_png, make_blank, resize_area, save_png


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", required=True)
    parser.add_argument("--output", required=True)
    args = parser.parse_args()
    image = load_png(args.source)
    if (len(image[0]), len(image)) != (1584, 672):
        parser.error("Expected the original 1584×672 Chambers image.")

    # Remove the black sheet divider and bottom border between the two views.
    left = crop(image, 0, 0, 1070, 624)
    right = crop(image, 1110, 0, 1584, 624)
    panels = [a + b for a, b in zip(left, right)]
    panels = key_paper(panels, threshold=238)
    # Preserve the source horizontal-to-vertical aspect ratio at full 224px height.
    half_width = round(len(panels[0]) * 224 / len(panels))
    half = resize_area(panels, half_width, 224)
    tile = make_blank(half_width * 2, 224)
    blit(tile, half, 0, 0)
    blit(tile, [list(reversed(row)) for row in half], half_width, 0)
    save_png(args.output, tile)


if __name__ == "__main__":
    main()
