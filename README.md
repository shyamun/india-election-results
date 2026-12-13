# India election results

Constituency-level results for India's Lok Sabha and state assembly elections: every seat, every candidate, votes and vote share, overall and per constituency, with a searchable results page and a scraper that collects new results on counting day.

**Results page:** https://shyamun.github.io/india-election-results/ (once GitHub Pages is switched on, see below)

## What's in it

| | Elections | Years |
|---|---|---|
| Lok Sabha | 18 general elections, 543 seats in 2024 | 1951 to 2024 |
| State and UT assemblies | 414 elections in 43 states and former states | 1951 to May 2026 |
| Local bodies (panchayats, municipalities) | none yet | — |

About 620,000 candidate results in all. Seven assembly elections are missing because ECI's own reports for them are scanned images: Arunachal Pradesh 2014, Bihar 2005, Gujarat 2007 and 2012, Haryana 2005, Himachal Pradesh 2007 and Jharkhand 2005. In 29 older elections ECI's report leaves out a few seats; each of those elections carries a note on the page.

## The results page

`site/` is a plain HTML and JavaScript page with no build step. It lets you:

- find any election by state, year or type,
- see each party's seats won (and leading, on counting day), seats contested, votes and vote share, for India as a whole or one state in a Lok Sabha election,
- search seats, candidates and parties inside an election,
- open a seat to see every candidate's votes and share, the margin and turnout, and that seat's results in earlier elections.

To view it on your own computer:

```bash
python -m http.server -d site 8000
# then open http://localhost:8000
```

## Where the data comes from

- **Past results** are the Election Commission of India's statistical reports, as restructured by the open dataset [sameerumralkar/india-lok-sabha-results](https://github.com/sameerumralkar/india-lok-sabha-results) (MIT licence), pinned to one commit. Each constituency there links the ECI report it came from. `python -m scraper.import_history` rebuilds `site/data` from it.
- **New results** are read from ECI's counting-day pages at [results.eci.gov.in](https://results.eci.gov.in/) by `scraper/eci_live.py`. These are the figures Returning Officers enter while counting; ECI's final figures come later in Form-20 and its statistical report.
- **Upcoming polls** (`site/data/upcoming.json`) are a hand-made list compiled on 13 Dec 2026 from Wikipedia and news reports, not ECI announcements.

ECI remains the authoritative source for every figure here.

**Vote share** is a party's votes over valid votes as ECI defines them, which leaves out NOTA. Newspapers often include NOTA in the base, so their figures run slightly lower (BJP 2024: 36.93% here, 36.56% in most news reports).

## Data layout

Each election is one file, `site/data/elections/<id>.json`, with ids like `ls-2024` or `ae-kerala-2026`. `site/data/index.json` lists them all with a short summary. The full field list is at the top of `scraper/model.py`; in short:

```json
{
  "id": "ae-kerala-2026", "type": "assembly", "state": "Kerala", "year": 2026,
  "status": "final", "source": {...}, "parties": {"INC": "Indian National Congress", ...},
  "summary": {"seats": 140, "turnout": 79.4, "parties": [{"party": "INC", "won": 63, "votes": ..., "vote_share": 28.96}, ...]},
  "constituencies": [
    {"no": 1, "name": "...", "reserved": "GEN", "electors": ..., "voters": ..., "turnout": ...,
     "candidates": [["NAME", "PARTY", votes, vote_share, won], ...]}
  ]
}
```

Lok Sabha files also have `by_state`, the same summary for each state. Local body elections will use `"type": "local"`; see [docs/local-elections.md](docs/local-elections.md).

## Collecting new results by itself

`.github/workflows/scrape.yml` runs every 15 minutes. It does nothing unless an election in `watch.json` is marked `"active": true`. On counting day:

1. Open results.eci.gov.in and copy the address of that day's results folder, which looks like `https://results.eci.gov.in/ResultAcGenMar2027/`.
2. Paste it as `base_url` in that election's entry in `watch.json` and set `"active": true`. Entries for the early-2027 polls (Uttar Pradesh, Punjab, Uttarakhand, Goa, Manipur) are already there.
3. Commit. Every 15 minutes the scraper reads each seat's page, writes the election file, and commits it; `pages.yml` then republishes the page.
4. When every seat is declared the file's status turns `final`. Set `"active": false` again.

For a new Lok Sabha election, add an entry with `"type": "lok_sabha"` and a `states` map of every ECI state code (see `scraper/states.py`) to its seat count.

To run it by hand: `python -m scraper.eci_live --id ae-uttar-pradesh-2027`. For a quick test that saves nothing, add `--limit 3 --dry-run`, or run the "Scrape new results" workflow from the Actions tab with "Test only" ticked.

The scraper is polite: it reads robots.txt, waits 1.5 seconds between pages, retries gently, and sends a plain user agent with no personal details.

**Status of the live scraper.** The parser was written against the page layout ECI used in May 2026 (heading, round status, and a table of Candidate, Party, EVM Votes, Postal Votes, Total Votes, % of Votes) and tested on a made-up page of that shape. A test run from GitHub's servers on 13 Dec 2026 against ECI's May 2026 Kerala pages was refused by ECI with "406 Not Acceptable", so ECI does not currently let this scraper read its pages from GitHub. The scraper does not try to get around that. Until it is resolved, new results can still be added once ECI publishes its statistical report for an election, or once the source dataset above is updated, by re-running `python -m scraper.import_history`.

## GitHub Pages

The page is published by `.github/workflows/pages.yml`. GitHub Pages has to be switched on once: Settings, Pages, then under "Build and deployment" set Source to **GitHub Actions**.

## Tests

```bash
python -m unittest discover -s tests -t .
```

They check the live-page parser and known results (Lok Sabha 2024 BJP 240 and INC 99, 2014 BJP 282, Uttar Pradesh 2017 BJP 312, Delhi 2025 BJP 48 and AAP 22), and that every election file adds up.

## Not done yet

- Local body elections, state by state (no states covered yet).
- By-elections between general elections.
- The seven assembly elections with scanned ECI reports (need OCR).
- Legislative councils, Rajya Sabha, President and Vice President.

## Licence

Code: MIT, see `LICENSE`. The election results are ECI's published figures; past results reached this repo through [sameerumralkar/india-lok-sabha-results](https://github.com/sameerumralkar/india-lok-sabha-results) (MIT).
