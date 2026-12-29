#!/usr/bin/env python3
"""Prepare the supplied Maduro Bathroom artwork as a single full-height ground layer."""

import argparse

from build_sprite_sheet import blit, load_png, make_blank, resize_area, save_png


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", required=True)
    parser.add_argument("--output", required=True)
    args = parser.parse_args()
    image = load_png(args.source)
    if (len(image[0]), len(image)) != (1584, 672):
        parser.error("Expected the original 1584×672 Bathroom image.")
    # Preserve the source horizontal-to-vertical aspect ratio at full 224px height.
    tile_width = round(len(image[0]) * 224 / len(image))
    scene = resize_area(image, tile_width, 224)
    # Mirroring the scene makes the scrolling tile continuous at both edges.
    tile = make_blank(tile_width * 2, 224)
    blit(tile, scene, 0, 0)
    blit(tile, [list(reversed(row)) for row in scene], tile_width, 0)
    save_png(args.output, tile)


if __name__ == "__main__":
    main()
