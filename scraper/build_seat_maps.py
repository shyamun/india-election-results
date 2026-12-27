"""Constituency maps: every Lok Sabha (MP) and assembly (MLA) seat as an SVG path,
and which party won each one in every election those borders were in force for.

Boundaries: datta07/INDIAN-SHAPEFILES (MIT licence), https://github.com/datta07/INDIAN-SHAPEFILES
  INDIA/INDIA_STATES.geojson                     the frame, so seats line up with the state map
  INDIA/INDIA_PARLIMENTARY_BOUNDARIES.json       Lok Sabha seats, 2008 delimitation
  STATES/<STATE>/<STATE>_ASSEMBLY.geojson        assembly seats, one file per state

Usage: python -m scraper.build_seat_maps path/to/INDIAN-SHAPEFILES
Writes site/data/reference/pc-map.json, ac-map.json and seat-results.json.
New results only need seat-results.json, which python -m scraper.build_index rebuilds from the map files.

Seat borders were redrawn in 1976 and 2008 (and later in Assam and Jammu & Kashmir).
Open boundary files exist only for the borders below, so a result is drawn seat by seat
only for the elections held on them (BORDERS_*); every other election stays a whole-state
colour on the page.
"""

import collections
import difflib
import glob
import json
import os
import re
import sys

from . import model
from .build_map import frame, svg_path

SOURCE = {"name": "datta07/INDIAN-SHAPEFILES (MIT licence)", "url": "https://github.com/datta07/INDIAN-SHAPEFILES"}

PC_STATE = {
    "AN": "Andaman & Nicobar Islands", "AP": "Andhra Pradesh", "AR": "Arunachal Pradesh", "AS": "Assam", "BR": "Bihar",
    "CH": "Chandigarh", "CG": "Chhattisgarh", "DD": "Dadra & Nagar Haveli and Daman & Diu", "DN": "Dadra & Nagar Haveli and Daman & Diu",
    "DL": "Delhi", "GA": "Goa", "GJ": "Gujarat", "HR": "Haryana", "HP": "Himachal Pradesh", "JK": "Jammu & Kashmir",
    "JH": "Jharkhand", "KA": "Karnataka", "KL": "Kerala", "LD": "Lakshadweep", "MP": "Madhya Pradesh", "MH": "Maharashtra",
    "MN": "Manipur", "ML": "Meghalaya", "MZ": "Mizoram", "NL": "Nagaland", "OD": "Odisha", "PY": "Puducherry", "PB": "Punjab",
    "RJ": "Rajasthan", "SK": "Sikkim", "TN": "Tamil Nadu", "TR": "Tripura", "UP": "Uttar Pradesh", "UK": "Uttarakhand",
    "WB": "West Bengal",
}
AC_STATE_FIX = {"ORISSA": "Odisha", "JAMMU & KASHMIR": "Jammu & Kashmir"}

# Lok Sabha: the 2008 borders were used from 2009. Assam and Jammu & Kashmir were redrawn
# before 2024, and the file has the older borders there.
PC_FIRST = 2009
PC_NOT_IN = {2024: {"Assam", "Jammu & Kashmir"}}

# Assembly: the first election held on the borders in the file, and the last where they
# were later redrawn. Most states adopted the 2008 delimitation; Arunachal Pradesh, Assam,
# Jharkhand, Manipur and Nagaland kept their older borders, which is what the file has.
AC_BORDERS = {
    "Andhra Pradesh": (2009, None), "Telangana": (2014, None), "Bihar": (2010, None), "Chhattisgarh": (2008, None),
    "Delhi": (2008, None), "Goa": (2012, None), "Gujarat": (2012, None), "Haryana": (2009, None),
    "Himachal Pradesh": (2012, None), "Karnataka": (2008, None), "Kerala": (2011, None), "Madhya Pradesh": (2008, None),
    "Maharashtra": (2009, None), "Meghalaya": (2013, None), "Mizoram": (2008, None), "Odisha": (2009, None),
    "Puducherry": (2011, None), "Punjab": (2012, None), "Rajasthan": (2008, None), "Sikkim": (2009, None),
    "Tamil Nadu": (2011, None), "Tripura": (2013, None), "Uttar Pradesh": (2012, None), "Uttarakhand": (2012, None),
    "West Bengal": (2011, None),
    "Arunachal Pradesh": (1990, None), "Assam": (1978, 2021), "Jharkhand": (2005, None), "Manipur": (1980, None),
    "Nagaland": (1977, None), "Jammu & Kashmir": (1996, 2014),
}
# Shapes of both states serve the undivided Andhra Pradesh's elections.
AC_SHAPE_STATES = {"Andhra Pradesh": ["Andhra Pradesh", "Telangana"], "Telangana": ["Telangana"]}
PC_SHAPE_STATES = {
    "Telangana": ["Andhra Pradesh"], "Ladakh": ["Jammu & Kashmir"],
    "Dadra & Nagar Haveli": ["Dadra & Nagar Haveli and Daman & Diu"], "Daman & Diu": ["Dadra & Nagar Haveli and Daman & Diu"],
}

# Spellings that differ between the boundary file and ECI's results.
ALIAS = {"leh": "ladakh", "baleshwar": "balasore", "hugli": "hooghly", "araku": "aruku", "santravidasnagar": "bhadohi"}


def norm(s):
    # Some names in the source carry the heading of the table after them ("Mandya % VOTES CANDIDATE NAME ...").
    s = re.sub(r"\s*% votes candidate.*", "", str(s or "").lower())
    s = re.sub(r"\(.*?\)", "", s)
    s = re.sub(r"[^a-z0-9]", "", s)
    return ALIAS.get(s, s)


def match(seats, shapes):
    """Pair each result seat (no, name) with a shape: by name, then number with a similar name,
    then a close name. Returns {seat index: shape index}."""
    out, used = {}, set()
    by_name = collections.defaultdict(list)
    by_no = collections.defaultdict(list)
    for i, s in enumerate(shapes):
        by_name[s["key"]].append(i)
        by_no[s["no"]].append(i)
    for k, (no, name) in enumerate(seats):
        c = [i for i in by_name.get(norm(name), []) if i not in used]
        if c:
            pick = next((i for i in c if shapes[i]["no"] == no), c[0])
            out[k] = pick
            used.add(pick)
    for k, (no, name) in enumerate(seats):
        if k in out:
            continue
        best = None
        for i in by_no.get(no, []):
            if i in used:
                continue
            r = difflib.SequenceMatcher(None, norm(name), shapes[i]["key"]).ratio()
            if r >= 0.6 and (best is None or r > best[0]):
                best = (r, i)
        if best:
            out[k] = best[1]
            used.add(best[1])
    for k, (no, name) in enumerate(seats):
        if k in out:
            continue
        best = None
        for i, s in enumerate(shapes):
            if i in used:
                continue
            r = difflib.SequenceMatcher(None, norm(name), s["key"]).ratio()
            if r >= 0.85 and (best is None or r > best[0]):
                best = (r, i)
        if best:
            out[k] = best[1]
            used.add(best[1])
    return out


def winner(con):
    real = [c for c in con["candidates"] if c[1] != model.NOTA]
    w = next((c for c in real if c[4]), None)
    if w is None and str(con.get("status", "")).startswith("counting") and real:
        w = real[0]
    return w


def load_pc(src):
    with open(os.path.join(src, "INDIA", "INDIA_PARLIMENTARY_BOUNDARIES.json"), encoding="utf-8") as f:
        gj = json.load(f)
    out = []
    for feat in gj["features"]:
        p = feat["properties"]
        no = int(p.get("PC_CODE") or 0)
        if no <= 0 or not norm(p.get("PC_NAME")):
            continue
        out.append({"st": PC_STATE[p["ST_NAME"]], "no": no, "name": p["PC_NAME"].strip(), "key": norm(p["PC_NAME"]), "geom": feat["geometry"]})
    return out


def load_ac(src):
    out = []
    for path in sorted(glob.glob(os.path.join(src, "STATES", "*", "*_ASSEMBLY.geojson"))):
        folder = os.path.basename(os.path.dirname(path))
        st = AC_STATE_FIX.get(folder) or folder.title().replace(" And ", " & ")
        with open(path, encoding="utf-8") as f:
            gj = json.load(f)
        for feat in gj["features"]:
            p = feat["properties"]
            name = p.get("AC_NAME", p.get("assem_name"))
            try:
                no = int(p.get("AC_NO", p.get("naaa")) or 0)
            except ValueError:
                no = 0
            if no <= 0 or not norm(name):
                continue
            out.append({"st": st, "no": no, "name": re.sub(r"\s+", " ", str(name)).strip(), "key": norm(name), "geom": feat["geometry"]})
    return out


def elections(kind):
    for path in sorted(glob.glob(os.path.join(model.ELECTIONS_DIR, "*.json"))):
        if (kind == "pc") != os.path.basename(path).startswith("ls-") or os.path.basename(path).startswith("local-"):
            continue
        with open(path, encoding="utf-8") as f:
            yield json.load(f)


def results(kind, shapes):
    """Who won each shape: ([{id, year, w: [[shape, party, state, no], ...]}], {shape: state today})."""
    by_state = collections.defaultdict(list)
    for i, s in enumerate(shapes):
        by_state[s["st"]].append(i)
    # Seat numbers stay the same while borders do, so the newest election on a set of
    # borders (best matched by name) lends its seat numbers to older ones with as many seats.
    anchors = {}
    rows_by_el, home = {}, {}
    els = sorted(elections(kind), key=lambda e: -e["year"])
    for el in els:
        groups = collections.defaultdict(list)
        for c in el["constituencies"]:
            groups[c["state"]].append(c)
        rows = []
        for st, cons in sorted(groups.items()):
            if kind == "pc":
                if el["year"] < PC_FIRST or st in PC_NOT_IN.get(el["year"], ()):
                    continue
                pool = [i for n in PC_SHAPE_STATES.get(st, [st]) for i in by_state.get(n, [])]
            else:
                first, last = AC_BORDERS.get(st, (None, None))
                if first is None or el["year"] < first or (last and el["year"] > last):
                    continue
                pool = [i for n in AC_SHAPE_STATES.get(st, [st]) for i in by_state.get(n, [])]
            if not pool:
                continue
            m = {k: pool[j] for k, j in match([(c["no"], c["name"]) for c in cons], [shapes[i] for i in pool]).items()}
            key = (st, len(cons))
            if key in anchors:
                used = set(m.values())
                for k, c in enumerate(cons):
                    si = anchors[key].get(c["no"])
                    if k not in m and si is not None and si not in used:
                        m[k] = si
                        used.add(si)
            else:
                anchors[key] = {cons[k]["no"]: si for k, si in m.items()}
            for k, si in m.items():
                c = cons[k]
                w = winner(c)
                if si not in home:  # newest election first: it names the state a seat belongs to today
                    home[si] = st
                if w:
                    rows.append([si, w[1], st, c["no"]])
            miss = len(cons) - len(m)
            if miss and os.environ.get("SEAT_MAP_VERBOSE"):
                print("  %s %s: %d of %d seats not matched to a shape" % (el["id"], st, miss, len(cons)))
        if rows:
            rows.sort()
            rows_by_el[el["id"]] = {"id": el["id"], "year": el["year"], "w": rows}
    out = sorted(rows_by_el.values(), key=lambda r: (r["year"], r["id"]))
    return out, home


def write_results():
    """Rebuild seat-results.json from the map files, for new results (no boundary files needed)."""
    ref = os.path.join(model.DATA_DIR, "reference")
    out = {}
    for kind in ("pc", "ac"):
        path = os.path.join(ref, kind + "-map.json")
        if not os.path.exists(path):
            return
        with open(path, encoding="utf-8") as f:
            seats = json.load(f)["seats"]
        shapes = [{"st": s.get("f", s["s"]), "no": s["no"], "key": norm(s["n"])} for s in seats]
        out[kind] = results(kind, shapes)[0]
    path = os.path.join(ref, "seat-results.json")
    with open(path, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    print("seat-results.json: %d Lok Sabha and %d assembly elections drawn seat by seat" % (len(out["pc"]), len(out["ac"])))


def main(argv):
    src = argv[0]
    with open(os.path.join(src, "INDIA", "INDIA_STATES.geojson"), encoding="utf-8") as f:
        fr = frame(json.load(f))
    view = "0 0 %d %d" % (600, round(fr[3]))
    ref = os.path.join(model.DATA_DIR, "reference")
    for kind, loader, tol in (("pc", load_pc, 0.35), ("ac", load_ac, 0.3)):
        shapes = loader(src)
        home = results(kind, shapes)[1]
        seats = []
        for i, s in enumerate(shapes):
            row = {"s": home.get(i, s["st"]), "no": s["no"], "n": s["name"], "d": svg_path(s["geom"], fr, tol, digits=1, dot=0.6)}
            if row["s"] != s["st"]:
                row["f"] = s["st"]  # the state the boundary file files it under
            seats.append(row)
        path = os.path.join(ref, kind + "-map.json")
        with open(path, "w", encoding="utf-8") as f:
            json.dump({"source": SOURCE, "viewBox": view, "seats": seats}, f, ensure_ascii=False, separators=(",", ":"))
        print("%s: %d seats, %d bytes" % (path, len(seats), os.path.getsize(path)))
    write_results()


if __name__ == "__main__":
    main(sys.argv[1:])
