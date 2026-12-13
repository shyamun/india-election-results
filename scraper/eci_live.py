"""Scrape counting-day results from the Election Commission's results site.

ECI publishes each counting day under its own folder on results.eci.gov.in,
for example https://results.eci.gov.in/ResultAcGenMay2026/. Every
constituency has a page named Constituencywise<state code><number>.htm, such
as ConstituencywiseS114.htm for Kerala (S11) seat 4. Each page shows a heading
like "Assembly Constituency 4 - KANHANGAD (Kerala)", the counting status
("Status of EVM Round: 19/19"), and a table with the columns S.N., Candidate,
Party, EVM Votes, Postal Votes, Total Votes and % of Votes, with a NOTA row
and a Total row.

Which counting days to follow is set in watch.json. Each entry is one
election; "active": true means it is scraped on the next run.

Usage:
    python -m scraper.eci_live                 # every active entry in watch.json
    python -m scraper.eci_live --id ae-uttar-pradesh-2027
    python -m scraper.eci_live --id ... --limit 3 --dry-run   # test: read 3 seats, save nothing
"""

import argparse
import glob
import html
import json
import os
import re
import sys
from html.parser import HTMLParser

from . import fetch, model
from .states import NAME_TO_CODE, STATE_CODES

WATCH_FILE = os.path.join(model.ROOT, "watch.json")
SOURCE_NAME = "Election Commission of India results site (counting-day figures as entered by Returning Officers; final figures come in Form-20 and ECI's statistical report)"


class _Tables(HTMLParser):
    """Collect page text and every table as a list of rows of cell text."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.tables = []
        self._stack = []
        self._cell = None
        self.text = []

    def handle_starttag(self, tag, attrs):
        if tag == "table":
            self._stack.append([])
        elif tag == "tr" and self._stack:
            self._stack[-1].append([])
        elif tag in ("td", "th") and self._stack:
            if not self._stack[-1]:
                self._stack[-1].append([])
            self._cell = []
        elif tag in ("br", "p", "div", "h1", "h2", "h3", "h4", "li"):
            self.text.append("\n")

    def handle_endtag(self, tag):
        if tag in ("td", "th") and self._cell is not None and self._stack:
            self._stack[-1][-1].append(" ".join("".join(self._cell).split()))
            self._cell = None
        elif tag == "table" and self._stack:
            self.tables.append(self._stack.pop())
        elif tag in ("p", "div", "h1", "h2", "h3", "h4", "li", "tr"):
            self.text.append("\n")

    def handle_data(self, data):
        if self._cell is not None:
            self._cell.append(data)
        self.text.append(data)


HEADING = re.compile(r"(?:Parliamentary|Assembly)\s+Constituency\s+(\d+)\s*-\s*(.+?)\s*\(([^()]+)\)\s*$", re.I | re.M)
ROUNDS = re.compile(r"Status of (?:EVM )?Round[s]?\s*:?\s*(\d+)\s*/\s*(\d+)", re.I)


def _col(header, *names):
    for i, h in enumerate(header):
        h = h.lower()
        if any(n in h for n in names):
            return i
    return None


def parse_constituency(page):
    """Parse one Constituencywise page. Returns a constituency dict or None."""
    p = _Tables()
    p.feed(page)
    text = html.unescape("".join(p.text))
    text = "\n".join(" ".join(line.split()) for line in text.splitlines())
    m = HEADING.search(text)
    if not m:
        return None
    no, name, state = int(m.group(1)), m.group(2).strip(), m.group(3).strip()

    table = header = None
    for t in p.tables:
        for i, row in enumerate(t):
            low = [c.lower() for c in row]
            if any("candidate" in c for c in low) and any("total" in c for c in low):
                table, header = t[i + 1:], row
                break
        if table is not None:
            break
    if table is None:
        return None

    ci = _col(header, "candidate")
    pi = _col(header, "party")
    ti = _col(header, "total votes")
    ei = _col(header, "evm")
    po = _col(header, "postal")
    cands = []
    for row in table:
        if len(row) <= max(ci, pi or 0, ti):
            continue
        cname = row[ci].strip()
        if not cname or cname.lower().startswith("total"):
            continue
        party = row[pi].strip() if pi is not None else ""
        if cname.upper() == "NOTA" or "none of the above" in (cname + " " + party).lower():
            cname, party = "None of the Above", model.NOTA
        votes = model._num(row[ti])
        if votes is None and ei is not None:
            votes = (model._num(row[ei]) or 0) + (model._num(row[po]) or 0 if po is not None else 0)
        cands.append([cname, party, votes, None, 0])

    con = {"no": no, "name": name, "state": state, "candidates": cands}
    rounds = ROUNDS.search(text)
    declared = bool(re.search(r"result\s+declared", text, re.I))
    if rounds:
        done, total = int(rounds.group(1)), int(rounds.group(2))
        con["rounds"] = [done, total]
        declared = declared or (total > 0 and done >= total)
    if declared and cands:
        con["status"] = "declared"
        top = max((c for c in cands if c[1] != model.NOTA), key=lambda c: c[2] or 0, default=None)
        if top:
            top[4] = 1
    else:
        con["status"] = "counting" + (" (round %d of %d)" % tuple(con["rounds"]) if "rounds" in con else "")
    model.fill_shares(con)
    return con


def party_codes():
    """Map ECI full party names to the short codes used in past results."""
    codes = {"independent": "IND", "none of the above": model.NOTA}
    for path in sorted(glob.glob(os.path.join(model.ELECTIONS_DIR, "*.json"))):
        try:
            with open(path, encoding="utf-8") as f:
                parties = json.load(f).get("parties", {})
        except (OSError, ValueError):
            continue
        for code, name in parties.items():
            codes[" ".join(name.lower().split())] = code
    return codes


def seats_from_history(state, kind):
    """Seat count for a state from the latest loaded election of that kind."""
    best = None
    for path in glob.glob(os.path.join(model.ELECTIONS_DIR, "*.json")):
        base = os.path.basename(path)
        if kind == "assembly" and not base.startswith("ae-"):
            continue
        if kind == "lok_sabha" and not base.startswith("ls-"):
            continue
        with open(path, encoding="utf-8") as f:
            el = json.load(f)
        if el.get("status") != "final":
            continue
        n = max((c["no"] for c in el["constituencies"] if c.get("state") == state), default=0)
        if n and (best is None or el["year"] > best[0]):
            best = (el["year"], n)
    return best[1] if best else None


def scrape(entry, limit=None, log=print):
    if not entry.get("base_url"):
        raise SystemExit("watch.json entry %s has no base_url yet; set it on counting day" % entry["id"])
    base = entry["base_url"].rstrip("/") + "/"
    states = entry.get("states")
    if not states:
        if entry["type"] == "assembly":
            states = {NAME_TO_CODE[entry["state"]]: None}
        else:
            raise SystemExit("watch.json entry %s needs a 'states' map of ECI codes to seat counts" % entry["id"])
    codes = party_codes()
    names = {}
    cons = []
    failed = []
    for code, count in states.items():
        sname = STATE_CODES.get(code, code)
        count = count or seats_from_history(sname, entry["type"])
        misses = 0
        no = 0
        while True:
            no += 1
            if count and no > count:
                break
            if limit and len(cons) >= limit:
                break
            url = "%sConstituencywise%s%d.htm" % (base, code, no)
            page = fetch.get(url)
            con = parse_constituency(page) if page else None
            if con is None:
                misses += 1
                failed.append(url)
                if not count and misses >= 3:
                    del failed[-3:]
                    break
                continue
            misses = 0
            con["source_url"] = url
            for c in con["candidates"]:
                full = c[1]
                code_ = codes.get(" ".join(full.lower().split()))
                if code_:
                    if full != code_:
                        names[code_] = full
                    c[1] = code_
                elif full != model.NOTA:
                    names[full] = full
            cons.append(con)
        log("%s %s: %d seats read" % (entry["id"], sname, sum(1 for c in cons if c["state"] == sname)))
    return cons, names, failed


def run(entry, limit=None, force=False, dry_run=False, log=print):
    path = model.path_for(entry["id"])
    if os.path.exists(path) and not force and not dry_run:
        with open(path, encoding="utf-8") as f:
            if json.load(f).get("status") == "final" and not entry.get("source_is_live"):
                log("%s already holds final results; skipping (use --force)" % entry["id"])
                return False
    cons, names, failed = scrape(entry, limit=limit, log=log)
    if not cons:
        log("%s: no constituency pages could be read yet" % entry["id"])
        return False
    status = "final" if all(c.get("status") == "declared" for c in cons) and not limit else "counting"
    el = {
        "id": entry["id"],
        "type": entry["type"],
        "state": entry.get("state"),
        "year": entry["year"],
        "title": entry.get("title") or entry["id"],
        "status": status,
        "updated": model.now_iso(),
        "source": {"name": SOURCE_NAME, "url": entry["base_url"], "source_is_live": True,
                   "note": ("%d seat page(s) not published yet or not readable" % len(failed)) if failed else None},
        "parties": names,
        "constituencies": cons,
    }
    if dry_run:
        model.finish(el)
        top = ", ".join("%s %d" % (p["party"], p["won"] + p.get("leading", 0)) for p in el["summary"]["parties"][:5])
        log("%s (dry run, nothing saved): %s, %d seats read; %s" % (entry["id"], status, len(cons), top))
        for c in cons[:3]:
            log("  %d %s: %s" % (c["no"], c["name"], "; ".join("%s (%s) %s" % (k[0], k[1], k[2]) for k in c["candidates"][:3])))
        return False
    changed = model.write_election(model.finish(el))
    log("%s: %s, %d seats, %s" % (entry["id"], status, len(cons), "updated" if changed else "no change"))
    return changed


def load_watch():
    with open(WATCH_FILE, encoding="utf-8") as f:
        return json.load(f)["elections"]


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--id", help="scrape this watch.json entry even if it is not active")
    ap.add_argument("--limit", type=int, help="read only this many seats (for testing)")
    ap.add_argument("--force", action="store_true", help="overwrite an election already marked final")
    ap.add_argument("--dry-run", action="store_true", help="read and print, but save nothing")
    args = ap.parse_args(argv)
    entries = load_watch()
    if args.id:
        entries = [e for e in entries if e["id"] == args.id]
        if not entries:
            raise SystemExit("no watch.json entry with id " + args.id)
    else:
        entries = [e for e in entries if e.get("active")]
    if not entries:
        print("No active elections in watch.json; nothing to scrape.")
        return 0
    errors = 0
    for entry in entries:
        try:
            run(entry, limit=args.limit, force=args.force, dry_run=args.dry_run)
        except fetch.Blocked as e:
            errors += 1
            print("BLOCKED: %s" % e, file=sys.stderr)
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
