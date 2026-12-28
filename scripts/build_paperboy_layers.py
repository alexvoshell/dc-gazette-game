#!/usr/bin/env python3
"""Prepare the shared Paperboy neighborhood parallax layers."""
import argparse
import os

from build_maduro_layers import prepare


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for layer in ("sky", "far", "mid", "ground"):
        parser.add_argument(f"--{layer}", required=True)
    parser.add_argument("--out-dir", required=True)
    args = parser.parse_args()
    os.makedirs(args.out_dir, exist_ok=True)

    # The white backgrounds on the three foreground paintings are keyed out.
    for name, top, bottom, band_height, canvas_height, keyed in (
        ("sky", 0.015, 0.985, 132, 132, False),
        ("far", 0.30, 0.78, 58, 132, True),
        ("mid", 0.0, 0.92, 94, 132, True),
        ("ground", 0.47, 1.0, 100, 100, True),
    ):
        prepare(
            getattr(args, name), os.path.join(args.out_dir, f"{name}.png"),
            top, bottom, band_height, canvas_height, keyed, 235,
        )


if __name__ == "__main__":
    main()
