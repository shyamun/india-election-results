"""Write site/data/index.json: one line per election for the results page.

Usage: python -m scraper.build_index
"""

import glob
import json
import os
import sys

from . import model


def main():
    rows = []
    for path in sorted(glob.glob(os.path.join(model.ELECTIONS_DIR, "*.json"))):
        with open(path, encoding="utf-8") as f:
            el = json.load(f)
        s = el["summary"]
        local = el["type"] == "local"
        top = s["fronts"] if local else s["parties"]
        rows.append({
            "id": el["id"],
            "type": el["type"],
            "state": el.get("state"),
            "year": el["year"],
            "title": el["title"],
            "status": el["status"],
            "updated": el.get("updated"),
            "seats": s["seats"],
            "turnout": s.get("turnout"),
            "candidates": None if local else sum(
                1 for c in el["constituencies"] for k in c["candidates"] if k[1] != model.NOTA),
            "bodies": s.get("bodies"),
            "top": [{k: p.get(k) for k in ("party", "won", "leading", "vote_share") if p.get(k) is not None}
                    for p in top[:4]],
            "note": (el.get("source") or {}).get("note"),
            "bytes": os.path.getsize(path),
        })
    rows.sort(key=lambda r: (-r["year"], r["type"] != "lok_sabha", r["state"] or ""))
    out = {
        "generated": model.now_iso(),
        "counts": {
            "lok_sabha": sum(r["type"] == "lok_sabha" for r in rows),
            "assembly": sum(r["type"] == "assembly" for r in rows),
            "local": sum(r["type"] == "local" for r in rows),
        },
        "elections": rows,
    }
    with open(os.path.join(model.DATA_DIR, "index.json"), "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    print("index.json: %d elections" % len(rows))
    return 0


if __name__ == "__main__":
    sys.exit(main())
