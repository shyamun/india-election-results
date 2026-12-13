"""Import Kerala local body election results (2015, 2020, 2025).

Source: the ward-wise CSVs in Farzzn/ElectionDataScapping, scraped from the
Kerala State Election Commission's TREND results portal. They are also kept,
with checksums, in the MIT-licensed archive in-rolls/local_elections_kerala.
Each row is one ward with its winner, party, front and the winner's votes.
The files do not hold losing candidates or total votes, so this election
type has seat counts but no vote share.

    python -m scraper.import_local_kerala --source DIR   # folder with the CSVs
    python -m scraper.import_local_kerala                # downloads them
"""
import argparse
import collections
import csv
import hashlib
import io
import os
import re
import urllib.request

from . import model
from .fetch import USER_AGENT

COMMIT = "fa12d39aaacc842370b5674dc8ef59befaea30a3"
RAW = "https://raw.githubusercontent.com/Farzzn/ElectionDataScapping/" + COMMIT + "/Results/"
FILES = {
    2015: ("Kerala_LocalBodies_Election_2015_MASTER.csv", "70c6c8806694cac8b2a446f2e9841dfb9774aedea3be6e6d8aecb6a934cdd23c"),
    2020: ("Kerala_LocalBodies_Election_2020_MASTER.csv", "5dbc1eb4d62366890fd171412fb9707657ef9afd7f943881777cfa7e1f5a70ac"),
    2025: ("Kerala_LocalBodies_Election_2025_MASTER.csv", "ac6736beda172f7897835c0abeeacca3e706b6cf08760cf121134a611b681379"),
}
KINDS = {"G": "Grama Panchayat", "B": "Block Panchayat", "D": "District Panchayat",
         "M": "Municipality", "C": "Corporation"}
KIND_ORDER = ["Corporation", "Municipality", "District Panchayat", "Block Panchayat", "Grama Panchayat"]
FRONTS = ["UDF", "LDF", "NDA", "OTH"]
FRONT_NAMES = {"UDF": "United Democratic Front (INC-led)", "LDF": "Left Democratic Front (CPI(M)-led)",
               "NDA": "National Democratic Alliance (BJP-led)", "OTH": "Others and independents outside the three fronts"}
# The SEC writes some party codes differently from ECI. Use ECI's codes, as the
# assembly and Lok Sabha results do, so the Compare tab lines parties up.
PARTY_CODES = {"CPI(M)": "CPM", "KC": "KEC", "KC(M)": "KEC(M)", "KC(B)": "KEC(B)", "KC(Jacob)": "KEC(J)",
               "T20": "TTPty", "WPI": "WPOI", "RMPI": "RMPOI", "CON(S)": "C(S)"}
CODE_LIKE = re.compile(r"^[GBDMC]\d{5}$")


def read_csv(year, source):
    name, sha = FILES[year]
    if source:
        data = open(os.path.join(source, name), "rb").read()
    else:
        req = urllib.request.Request(RAW + name, headers={"User-Agent": USER_AGENT})
        with urllib.request.urlopen(req, timeout=60) as r:
            data = r.read()
    got = hashlib.sha256(data).hexdigest()
    if got != sha:
        raise SystemExit(name + ": checksum " + got + " does not match the pinned file")
    return list(csv.DictReader(io.StringIO(data.decode("utf-8-sig"))))


def build(year, rows):
    bodies = {}
    seen = set()
    dropped = 0
    for r in rows:
        code = r["Local Body ID"].strip()
        key = (code, r["Ward Number"].strip())
        if key in seen:
            dropped += 1
            continue
        seen.add(key)
        b = bodies.setdefault(code, {"code": code, "name": r["Local Body"].strip().title(),
                                     "kind": KINDS.get(code[:1], r["Local Body Type"]),
                                     "district": r["District"].strip(), "wards": []})
        party = r["Party"].strip()
        if not party or CODE_LIKE.match(party):
            party = "Unknown"
        party = PARTY_CODES.get(party, party)
        front = r["Front"].strip() or "OTH"
        votes = int(r["Votes"]) if r["Votes"].strip().isdigit() else None
        no = int(r["Ward Number"]) if r["Ward Number"].strip().isdigit() else r["Ward Number"].strip()
        b["wards"].append([no, r["Ward Name"].strip().title(), r["Candidate"].strip(), party, front, votes])

    fronts = collections.Counter()
    parties = collections.Counter()
    control = {k: collections.Counter() for k in KIND_ORDER}
    for b in bodies.values():
        b["wards"].sort(key=lambda w: (isinstance(w[0], str), w[0]))
        f = collections.Counter(w[4] for w in b["wards"])
        b["fronts"] = {k: f.get(k, 0) for k in FRONTS}
        seats = len(b["wards"])
        top, n = max(b["fronts"].items(), key=lambda kv: kv[1])
        b["majority"] = top if n * 2 > seats and top != "OTH" else None
        control[b["kind"]][b["majority"] or "No majority"] += 1
        fronts.update(f)
        parties.update(w[3] for w in b["wards"])

    out = sorted(bodies.values(), key=lambda b: (KIND_ORDER.index(b["kind"]), b["district"], b["name"]))
    seats = sum(len(b["wards"]) for b in out)
    election = {
        "id": "local-kerala-%d" % year, "type": "local", "state": "Kerala", "year": year,
        "title": "Kerala local body elections %d" % year, "status": "final",
        "source": {
            "name": "Kerala State Election Commission (TREND), via Farzzn/ElectionDataScapping",
            "url": "https://github.com/Farzzn/ElectionDataScapping/tree/" + COMMIT + "/Results",
            "note": "Ward winners only: the source lists each ward's winner, party, front and votes, but not the other "
                    "candidates or the total votes cast, so this election shows seats and not vote share. "
                    "A body is counted as held by a front when that front won more than half its wards.",
        },
        "fronts_info": FRONT_NAMES,
        "bodies": out,
        "summary": {
            "seats": seats, "bodies": len(out),
            "fronts": [{"party": k, "won": fronts.get(k, 0)} for k in FRONTS],
            "parties": [{"party": p, "won": n, "contested": None, "votes": None, "vote_share": None}
                        for p, n in parties.most_common()],
            "control": {k: dict(v) for k, v in control.items() if v},
        },
    }
    election["updated"] = model.now_iso()
    return election, dropped


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--source", help="folder holding the three CSVs")
    args = ap.parse_args()
    for year in FILES:
        election, dropped = build(year, read_csv(year, args.source))
        model.write_election(election)
        s = election["summary"]
        print(election["id"], s["bodies"], "bodies", s["seats"], "wards", s["fronts"], "dropped duplicate rows:", dropped)


if __name__ == "__main__":
    main()
