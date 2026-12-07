#!/usr/bin/env python3
"""Generate KORIN's logo assets.

The mark: a ring built from twelve square blocks - one block per nibble of a
hash - and exactly one of them turned 45 degrees. Everything in the seal
agrees except one, and that one is the whole product: the observed commit is
compared against the pinned workflow, and it either matches or it does not.

  python scripts/make-logo.py
"""
import json
import math
import os

HERE = os.path.dirname(os.path.abspath(__file__))
FILM = os.path.dirname(HERE)
OUT = os.path.join(FILM, "public", "korin", "logo")

N = 12
R = 38
BLOCK = 13
DIAMOND = 14
CX = CY = 60.0

TEXT = "#e8eaed"
ACCENT = "#fbbf24"


def positions():
    pts = []
    for i in range(N):
        a = math.radians(-90 + i * (360 / N))
        pts.append((CX + R * math.cos(a), CY + R * math.sin(a)))
    return pts


def mark_svg(mono: bool, accent: str = ACCENT, base: str = TEXT) -> str:
    pts = positions()
    parts = [
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120" role="img" aria-label="KORIN">'
    ]
    for i, (x, y) in enumerate(pts):
        if i == 0:
            continue
        h = BLOCK / 2
        parts.append(f'  <rect x="{x - h:.3f}" y="{y - h:.3f}" width="{BLOCK}" height="{BLOCK}" fill="{base}"/>')
    h = DIAMOND / 2
    parts.append(
        f'  <rect x="{pts[0][0] - h:.3f}" y="{pts[0][1] - h:.3f}" width="{DIAMOND}" height="{DIAMOND}" '
        f'fill="{base if mono else accent}" transform="rotate(45 {pts[0][0]:.3f} {pts[0][1]:.3f})"/>'
    )
    parts.append("</svg>")
    return "\n".join(parts)


def main():
    os.makedirs(OUT, exist_ok=True)

    with open(os.path.join(OUT, "korin-mark.svg"), "w", encoding="utf-8") as fh:
        fh.write(mark_svg(mono=False) + "\n")

    mono = mark_svg(mono=True, base="currentColor")
    with open(os.path.join(OUT, "korin-mark-mono.svg"), "w", encoding="utf-8") as fh:
        fh.write(mono.replace('fill="currentColor"', 'fill="currentColor"') + "\n")

    # Geometry for the React version used inside the film.
    pts = positions()
    geo = {
        "blocks": [
            {"x": round(x - BLOCK / 2, 3), "y": round(y - BLOCK / 2, 3), "size": BLOCK}
            for i, (x, y) in enumerate(pts) if i != 0
        ],
        "diamond": {
            "x": round(pts[0][0] - DIAMOND / 2, 3),
            "y": round(pts[0][1] - DIAMOND / 2, 3),
            "size": DIAMOND,
            "cx": round(pts[0][0], 3),
            "cy": round(pts[0][1], 3),
        },
    }
    with open(os.path.join(OUT, "korin-mark.json"), "w", encoding="utf-8") as fh:
        json.dump(geo, fh, indent=2)
    with open(os.path.join(FILM, "src", "korin", "logo.json"), "w", encoding="utf-8") as fh:
        json.dump(geo, fh, indent=2)

    print("wrote", OUT)
    for f in sorted(os.listdir(OUT)):
        print("  ", f)


if __name__ == "__main__":
    main()
