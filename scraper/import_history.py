"""Load past Lok Sabha and state assembly results.

Source: the open dataset at https://github.com/sameerumralkar/india-lok-sabha-results
(MIT licence), which restructures the Election Commission of India's statistical
reports: every Lok Sabha election 1951-2024 and state assembly elections
1951-2026, candidate by candidate. ECI remains the authoritative source; each
constituency in that dataset links the ECI report it came from.

Usage:
    python -m scraper.import_history                 # clones the dataset at the pinned commit
    python -m scraper.import_history --source DIR    # use a local clone instead
"""

import argparse
import csv
import gzip
import os
import shutil
import sqlite3
import subprocess
import sys
import tempfile

from . import model
from .states import slug

DATASET_URL = "https://github.com/sameerumralkar/india-lok-sabha-results"
DATASET_COMMIT = "b757b70c199fcdc8b79aef36585600688421dd1d"  # 13 Nov 2026

# Deferred polls that belong to an earlier Lok Sabha.
LS_CYCLE = {"1985": "1984", "1992": "1991"}

csv.field_size_limit(10_000_000)


def fetch_dataset(dest):
    subprocess.run(["git", "init", "-q", dest], check=True)
    subprocess.run(["git", "-C", dest, "fetch", "-q", "--depth", "1", DATASET_URL, DATASET_COMMIT], check=True)
    subprocess.run(["git", "-C", dest, "checkout", "-q", "FETCH_HEAD"], check=True)
    return dest


def _open(path):
    if path.endswith(".gz"):
        return gzip.open(path, "rt", encoding="utf-8", newline="")
    return open(path, encoding="utf-8", newline="")


def _int(v):
    return model._num(v, int)


def _float(v):
    return model._num(v, float)


def _source(note=None):
    return {
        "name": "Election Commission of India statistical reports, via the open dataset sameerumralkar/india-lok-sabha-results (MIT)",
        "url": DATASET_URL,
        "commit": DATASET_COMMIT,
        "note": note,
    }


def build(con_rows, cand_rows, kind, no_col, name_col):
    """Group rows into elections. Returns {(key): election}."""
    elections = {}
    seats = {}
    for r in con_rows:
        year = r["year"]
        if kind == "lok_sabha":
            cycle = LS_CYCLE.get(year, year)
            eid = "ls-" + cycle
            key_state = None
        else:
            cycle = year
            eid = "ae-%s-%s" % (slug(r["state"]), year)
            key_state = r["state"]
        el = elections.get(eid)
        if el is None:
            el = elections[eid] = {
                "id": eid,
                "type": kind,
                "state": key_state,
                "year": int(cycle),
                "title": ("Lok Sabha %s" % cycle) if kind == "lok_sabha" else ("%s Assembly %s" % (r["state"], year)),
                "status": "final",
                "constituencies": [],
                "parties": {},
            }
        con = {
            "no": _int(r[no_col]),
            "name": r[name_col].strip(),
            "state": r["state"],
            "reserved": (r.get("reserved") or "").strip() or None,
            "seats": _int(r.get("seats")) or 1,
            "electors": _int(r.get("electors")),
            "voters": _int(r.get("voters")),
            "valid_votes": _int(r.get("valid_votes")),
            "turnout": _float(r.get("turnout")),
            "candidates": [],
        }
        if year != cycle:
            con["poll_year"] = int(year)
        el["constituencies"].append(con)
        seats[(year, r["state"], r[no_col], r[name_col])] = (eid, con)

    unmatched = 0
    for r in cand_rows:
        hit = seats.get((r["year"], r["state"], r[no_col], r[name_col]))
        if hit is None:
            unmatched += 1
            continue
        eid, con = hit
        party = (r.get("party") or "").strip() or "IND"
        won = 1 if r.get("won") == "1" else 0
        share = _float(r.get("vote_share"))
        con["candidates"].append([
            r["candidate"].strip(),
            party,
            _int(r.get("votes")),
            None if party == model.NOTA else (round(share, 2) if share is not None else None),
            won,
        ])
        if r.get("uncontested") == "1":
            con["status"] = "uncontested"

    for el in elections.values():
        cons = el["constituencies"]
        with_cands = {c["no"] for c in cons if c["candidates"]}
        # The source keeps a few empty duplicate rows where a seat's name is
        # spelt two ways; drop the empty twin.
        el["constituencies"] = [c for c in cons if c["candidates"] or c["no"] not in with_cands]
    return elections, unmatched


def party_names_ls(path):
    names = {}
    with _open(path) as f:
        for r in csv.DictReader(f):
            year = LS_CYCLE.get(r["year"], r["year"])
            if r.get("name"):
                names.setdefault("ls-" + year, {})[r["party"]] = r["name"]
    return names


def fix_party_names(names):
    """Correct known slips in the source's party-name tables."""
    # A few elections label CPM, the code for CPI(M), with the name of CPI(ML) Red Star.
    if "leninist" in names.get("CPM", "").lower():
        names["CPM"] = "Communist Party of India (Marxist)"
    return names


def party_names_ae(db_gz):
    names = {}
    with tempfile.TemporaryDirectory() as tmp:
        db = os.path.join(tmp, "ae.db")
        with gzip.open(db_gz) as src, open(db, "wb") as out:
            shutil.copyfileobj(src, out)
        conn = sqlite3.connect(db)
        for state, year, party, name in conn.execute("SELECT state, year, party, name FROM ae_parties"):
            if name:
                names.setdefault("ae-%s-%s" % (slug(state), year), {})[party] = name
        load = {}
        for state, year, status, missing, mismatched in conn.execute(
                "SELECT state, year, status, missing_acs, mismatched_acs FROM ae_load_report"):
            load["ae-%s-%s" % (slug(state), year)] = (status, missing, mismatched)
        conn.close()
    return names, load


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--source", help="local clone of %s" % DATASET_URL)
    args = ap.parse_args(argv)

    tmp = None
    src = args.source
    if not src:
        tmp = tempfile.mkdtemp(prefix="ier-")
        src = fetch_dataset(os.path.join(tmp, "dataset"))
    data = os.path.join(src, "data")
    try:
        written = 0
        # Lok Sabha
        with _open(os.path.join(data, "constituencies.csv")) as fc, _open(os.path.join(data, "candidates.csv")) as fk:
            ls, miss = build(csv.DictReader(fc), csv.DictReader(fk), "lok_sabha", "pc_no", "pc_name")
        names = party_names_ls(os.path.join(data, "parties.csv"))
        for eid, el in ls.items():
            el["parties"] = fix_party_names(names.get(eid, {}))
            el["source"] = _source()
            written += model.write_election(model.finish(el))
        print("Lok Sabha: %d elections, %d candidate rows without a seat" % (len(ls), miss))

        # State assemblies
        with _open(os.path.join(data, "ae_constituencies.csv")) as fc, _open(os.path.join(data, "ae_candidates.csv.gz")) as fk:
            ae, miss = build(csv.DictReader(fc), csv.DictReader(fk), "assembly", "ac_no", "ac_name")
        names, load = party_names_ae(os.path.join(data, "state_assemblies.db.gz"))
        skipped = []
        for eid, el in ae.items():
            if not any(c["candidates"] for c in el["constituencies"]):
                skipped.append(eid)
                continue
            status, missing, mismatched = load.get(eid, ("OK", 0, 0))
            note = None
            if status != "OK":
                note = "ECI's own report is incomplete for this election: %s seat(s) missing, %s seat(s) whose votes don't add up." % (missing or 0, mismatched or 0)
            el["parties"] = fix_party_names(names.get(eid, {}))
            el["source"] = _source(note)
            written += model.write_election(model.finish(el))
        print("Assemblies: %d elections, %d skipped with no data, %d candidate rows without a seat" % (len(ae) - len(skipped), len(skipped), miss))
        if skipped:
            print("  no data: " + ", ".join(sorted(skipped)))
        print("%d files written or changed" % written)
    finally:
        if tmp:
            shutil.rmtree(tmp, ignore_errors=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
