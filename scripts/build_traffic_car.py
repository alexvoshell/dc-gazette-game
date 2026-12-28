#!/usr/bin/env python3
"""Cut the Paper Traffic sedan from the supplied 1028×564 screenshot."""

import argparse
from pathlib import Path

from build_sprite_sheet import crop, load_png, save_png

# Outline in source pixels, following the roof, bumpers and tires.
OUTLINE = (
    (99, 426), (110, 420), (116, 392), (122, 383), (201, 379),
    (257, 335), (274, 325), (296, 321), (424, 320), (450, 323),
    (473, 334), (558, 374), (667, 386), (728, 395), (750, 402),
    (762, 413), (765, 429), (774, 437), (772, 451), (765, 461),
    (749, 470), (608, 489), (596, 502), (577, 511), (553, 515),
    (530, 511), (511, 499), (495, 483), (249, 469), (239, 483),
    (222, 493), (201, 496), (181, 490), (166, 477), (153, 456),
    (117, 451), (103, 445), (99, 437),
)


def inside(x, y, outline=OUTLINE):
    """Even-odd polygon test."""
    hit = False
    previous = outline[-1]
    for current in outline:
        x1, y1 = previous
        x2, y2 = current
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            hit = not hit
        previous = current
    return hit


def painted_sedan(image, color, left, top):
    """Tint the body panels while preserving glass, tires, chrome and lamps."""
    base = {"red": (170, 38, 38), "blue": (34, 94, 185), "white": (205, 211, 218)}[color]
    panels = (
        (116, 389), (205, 382), (262, 372), (430, 372), (490, 378),
        (642, 391), (722, 400), (720, 408), (652, 408), (640, 443),
        (602, 466), (250, 458), (150, 445), (110, 436),
    )
    result = []
    for y, row in enumerate(image):
        output = []
        for x, (r, g, b, a) in enumerate(row):
            sx, sy = x + left, y + top
            body = inside(sx, sy, panels)
            # Exclude the wheels, front lamps and bright trim.
            wheels = any(((sx - cx) / rx) ** 2 + ((sy - cy) / ry) ** 2 < 1
                         for cx, cy, rx, ry in ((202, 455, 42, 45), (553, 468, 55, 49)))
            brightness = (r * 3 + g * 6 + b) / 10
            if a and body and not wheels and brightness < 135:
                shade = 0.48 + brightness / 105
                blend = min(1, (135 - brightness) / 40)
                tint = [min(255, channel * shade) for channel in base]
                r, g, b = (round(old * (1 - blend) + new * blend)
                           for old, new in zip((r, g, b), tint))
            output.append((r, g, b, a))
        result.append(output)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", required=True)
    parser.add_argument("--output", required=True)
    args = parser.parse_args()
    image = load_png(args.source)
    if (len(image[0]), len(image)) != (1028, 564):
        parser.error("Expected the original 1028×564 screenshot.")
    left, top = 96, 317
    image = crop(image, left, top, 778, 519)
    for y, row in enumerate(image):
        for x, (r, g, b, a) in enumerate(row):
            coverage = sum(
                inside(left + x + dx, top + y + dy)
                for dx, dy in ((0.25, 0.25), (0.75, 0.25), (0.25, 0.75), (0.75, 0.75))
            )
            row[x] = (r, g, b, round(a * coverage / 4)) if coverage else (0, 0, 0, 0)
    save_png(args.output, image)
    output = Path(args.output)
    for color in ("red", "blue", "white"):
        save_png(str(output.with_name(f"{output.stem}-{color}.png")),
                 painted_sedan(image, color, left, top))


if __name__ == "__main__":
    main()
