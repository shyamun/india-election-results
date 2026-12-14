"""Turn an India state boundaries GeoJSON into small SVG paths for the page.

Boundaries: datta07/INDIAN-SHAPEFILES, INDIA/INDIA_STATES.geojson (MIT licence),
https://github.com/datta07/INDIAN-SHAPEFILES

Usage: python -m scraper.build_map path/to/INDIA_STATES.geojson
Writes site/data/reference/india-map.json.
"""

import json
import math
import os
import sys

from . import model

# Names in the boundary file -> names used in the results.
RENAME = {
    "Andaman & Nicobar": "Andaman & Nicobar Islands",
    "Dadra & Nagar Haveli": "Dadra & Nagar Haveli and Daman & Diu",
    "Daman & Diu": "Dadra & Nagar Haveli and Daman & Diu",
}
WIDTH = 600.0
TOLERANCE = 0.6  # in output pixels


def project(lon, lat):
    return lon * math.cos(math.radians(23)), -lat


def simplify(points, tol):
    """Douglas-Peucker."""
    if len(points) < 4:
        return points
    keep = [False] * len(points)
    keep[0] = keep[-1] = True
    stack = [(0, len(points) - 1)]
    while stack:
        a, b = stack.pop()
        ax, ay = points[a]
        bx, by = points[b]
        dx, dy = bx - ax, by - ay
        norm = math.hypot(dx, dy) or 1e-12
        best, idx = 0.0, None
        for i in range(a + 1, b):
            px, py = points[i]
            d = abs(dy * px - dx * py + bx * ay - by * ax) / norm if (dx or dy) else math.hypot(px - ax, py - ay)
            if d > best:
                best, idx = d, i
        if idx is not None and best > tol:
            keep[idx] = True
            stack += [(a, idx), (idx, b)]
    return [p for p, k in zip(points, keep) if k]


def rings(geom):
    if geom["type"] == "Polygon":
        return [geom["coordinates"][0]]
    return [poly[0] for poly in geom["coordinates"]]


def frame(gj):
    """The projection frame of the states file: (minx, miny, scale, height).

    Other layers (constituencies) use the same frame so they line up with the states."""
    minx = miny = 1e9
    maxx = maxy = -1e9
    for feat in gj["features"]:
        for ring in rings(feat["geometry"]):
            for pt in ring:
                x, y = project(*pt[:2])
                minx, maxx, miny, maxy = min(minx, x), max(maxx, x), min(miny, y), max(maxy, y)
    scale = WIDTH / (maxx - minx)
    return minx, miny, scale, (maxy - miny) * scale


def svg_path(geom, fr, tol=TOLERANCE, digits=1, dot=1.2):
    """A GeoJSON polygon or multipolygon as an SVG path in the frame."""
    minx, miny, scale, _ = fr
    parts = []
    for ring in rings(geom):
        pts = [project(*pt[:2]) for pt in ring]
        pts = [((x - minx) * scale, (y - miny) * scale) for x, y in pts]
        pts = simplify(pts, tol)
        if len(pts) < 3:
            # keep tiny islands visible as a small triangle
            if not pts:
                continue
            x, y = pts[0]
            pts = [(x, y), (x + dot, y), (x, y + dot)]
        f = "%%.%df,%%.%df" % (digits, digits)
        parts.append("M" + "L".join(f % p for p in pts) + "Z")
    return "".join(parts)


def main(argv):
    src = argv[0]
    with open(src, encoding="utf-8") as f:
        gj = json.load(f)
    fr = frame(gj)
    height = fr[3]
    out = {}
    for feat in gj["features"]:
        name = feat["properties"]["STNAME_SH"]
        name = RENAME.get(name, name)
        out.setdefault(name, []).append(svg_path(feat["geometry"], fr))
    data = {
        "source": {"name": "datta07/INDIAN-SHAPEFILES (MIT licence)", "url": "https://github.com/datta07/INDIAN-SHAPEFILES"},
        "viewBox": "0 0 %d %d" % (round(WIDTH), round(height)),
        "states": [{"name": n, "d": "".join(p)} for n, p in sorted(out.items())],
    }
    path = os.path.join(model.DATA_DIR, "reference", "india-map.json")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, separators=(",", ":"))
    print("%s: %d states, %d bytes" % (path, len(data["states"]), os.path.getsize(path)))


if __name__ == "__main__":
    main(sys.argv[1:])
