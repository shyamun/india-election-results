"""The data layout shared by every loader and the results page.

Each election is one JSON file in site/data/elections/<id>.json:

{
  "id": "ls-2024" | "ae-kerala-2026" | "local-<state>-<body>-<year>",
  "type": "lok_sabha" | "assembly" | "local",
  "state": null for Lok Sabha, else the state's name,
  "year": 2024,
  "title": "Lok Sabha 2024",
  "status": "final" | "counting",
  "updated": "2026-12-13T16:30:00Z",
  "source": {"name": ..., "url": ..., "note": ...},
  "parties": {"BJP": "Bharatiya Janata Party", ...},
  "summary": {seats, electors, voters, turnout, valid_votes, nota_votes,
              parties: [{party, contested, won, votes, vote_share}]},
  "by_state": {"Kerala": {same shape as summary}, ...}   (Lok Sabha only),
  "constituencies": [
     {"no": 1, "name": "...", "state": "...", "reserved": "GEN|SC|ST",
      "seats": 1, "electors": ..., "voters": ..., "turnout": ...,
      "valid_votes": ..., "status": "...",
      "candidates": [[name, party, votes, vote_share, won], ...]}
  ]
}

Vote share is over valid votes as ECI defines them, which leaves out NOTA.
NOTA appears as a candidate row with party "NOTA" and vote_share null.
"""

import datetime
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(ROOT, "site", "data")
ELECTIONS_DIR = os.path.join(DATA_DIR, "elections")

NOTA = "NOTA"


def now_iso():
    return datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _num(value, kind=int):
    if value is None:
        return None
    if isinstance(value, (int, float)):
        return value
    value = str(value).strip().replace(",", "")
    if value in ("", "-", "NA", "None"):
        return None
    try:
        return kind(float(value)) if kind is int else kind(value)
    except ValueError:
        return None


def fill_shares(constituency):
    """Recompute each candidate's vote share over the seat's non-NOTA votes."""
    cands = constituency["candidates"]
    valid = sum(c[2] or 0 for c in cands if c[1] != NOTA)
    for c in cands:
        if c[1] == NOTA:
            c[3] = None
        else:
            c[3] = round(100.0 * (c[2] or 0) / valid, 2) if valid else None
    if not constituency.get("valid_votes"):
        constituency["valid_votes"] = valid or None


def summarise(constituencies):
    """Seats, turnout and party seats and vote share over a set of seats."""
    parties = {}
    seats = 0
    electors = voters = 0
    valid_total = 0
    nota = 0
    leading = {}
    for con in constituencies:
        seats += con.get("seats") or 1
        if con.get("electors") and con.get("voters"):
            electors += con["electors"]
            voters += con["voters"]
        for name, party, votes, _share, won in con["candidates"]:
            votes = votes or 0
            if party == NOTA:
                nota += votes
                continue
            valid_total += votes
            p = parties.setdefault(party, {"party": party, "contested": 0, "won": 0, "votes": 0})
            p["contested"] += 1
            p["won"] += 1 if won else 0
            p["votes"] += votes
        if str(con.get("status", "")).startswith("counting"):
            top = next((c for c in con["candidates"] if c[1] != NOTA and c[2]), None)
            if top:
                leading[top[1]] = leading.get(top[1], 0) + 1
    rows = list(parties.values())
    for p in rows:
        if leading:
            p["leading"] = leading.get(p["party"], 0)
        p["vote_share"] = round(100.0 * p["votes"] / valid_total, 2) if valid_total else None
    rows.sort(key=lambda p: (-(p["won"] + p.get("leading", 0)), -p["votes"], p["party"]))
    return {
        "seats": seats,
        "electors": electors or None,
        "voters": voters or None,
        "turnout": round(100.0 * voters / electors, 2) if electors else None,
        "valid_votes": valid_total,
        "nota_votes": nota or None,
        "parties": rows,
    }


def finish(election):
    """Add summary (and by_state for Lok Sabha), sort seats, stamp the time."""
    cons = election["constituencies"]
    cons.sort(key=lambda c: (c.get("state") or "", c.get("no") or 0, c.get("name") or ""))
    for con in cons:
        con["candidates"].sort(key=lambda c: -(c[2] or 0))
    election["summary"] = summarise(cons)
    if election["type"] == "lok_sabha":
        states = {}
        for con in cons:
            states.setdefault(con["state"], []).append(con)
        election["by_state"] = {s: summarise(v) for s, v in sorted(states.items())}
    used = {c[1] for con in cons for c in con["candidates"]}
    election["parties"] = {k: v for k, v in sorted(election.get("parties", {}).items()) if k in used and v}
    election.setdefault("updated", now_iso())
    return election


def path_for(election_id):
    return os.path.join(ELECTIONS_DIR, election_id + ".json")


def write_election(election):
    os.makedirs(ELECTIONS_DIR, exist_ok=True)
    path = path_for(election["id"])
    text = json.dumps(election, ensure_ascii=False, separators=(",", ":"))
    old = None
    if os.path.exists(path):
        with open(path, encoding="utf-8") as f:
            old = f.read()
    if old is not None:
        # Don't rewrite a file whose results didn't change, so git stays quiet.
        try:
            prev = json.loads(old)
            prev["updated"] = election["updated"]
            if json.dumps(prev, ensure_ascii=False, separators=(",", ":")) == text:
                return False
        except ValueError:
            pass
    with open(path, "w", encoding="utf-8") as f:
        f.write(text)
    return True


def read_election(election_id):
    with open(path_for(election_id), encoding="utf-8") as f:
        return json.load(f)
