# Local body elections

State Election Commissions (not ECI) run panchayat and municipal elections, and each publishes results its own way: web tables, spreadsheets or scanned PDFs. So each state needs its own reader.

## States covered

| State | Years | Bodies | What the data holds | Source |
| --- | --- | --- | --- | --- |
| Kerala | 2015, 2020, 2025 | All 1,195: grama, block and district panchayats, municipalities and corporations | Each ward's winner, party, front (UDF, LDF, NDA or others) and the winner's votes | Kerala State Election Commission's TREND portal, as collected in [Farzzn/ElectionDataScapping](https://github.com/Farzzn/ElectionDataScapping) (pinned at commit `fa12d39`) and archived with checksums in [in-rolls/local_elections_kerala](https://github.com/in-rolls/local_elections_kerala) (MIT) |

The Kerala files have winners only, so the site shows seats won and which front holds each body, not vote share. A front is counted as holding a body when it won more than half its wards; the actual chairperson can differ.

Reader: `python -m scraper.import_local_kerala` downloads the three CSVs, checks their SHA-256 against the pinned copies and writes `local-kerala-<year>.json`. `--source DIR` reads them from a folder instead.

The SEC's own live results portal (trend.sec.kerala.gov.in) showed "service unavailable" in December 2026, so there is no live reader for Kerala yet. When the next local polls are counted, a live reader can follow the same file shape.

## Not covered yet

Every other state. Two possible sources, each to be checked before use:

- The Trivedi Centre for Political Data's Urban Local Body dataset (Ashoka University and CASI, University of Pennsylvania): urban bodies in eight states, 2008 to 2022. Its terms allow non-commercial use only, with citation, so whoever owns this repository should read and accept them before it is added.
- The open city data portal data.opencity.in has some single-city results, for example Delhi MCD 2022 and Mumbai BMC 2017.

## File shape

`site/data/elections/local-<state>-<year>.json`:

- `"type": "local"`, `"state"`, `"year"`, `"title"`, `"status"`, `"source"`
- `"bodies"`: one entry per local body, with `code`, `name`, `kind` (Grama Panchayat, Block Panchayat, District Panchayat, Municipality, Corporation), `district`, `wards` as `[ward no, ward name, winner, party, front, votes]`, `fronts` (wards won by each front) and `majority`
- `"summary"`: `seats` (wards), `bodies`, `fronts`, `parties` (wards won by party) and `control` (bodies held by each front, by kind)

## Steps for a new state

1. Find the State Election Commission's results pages and read its robots.txt and terms.
2. Write `scraper/import_local_<state>.py` (or a live reader) that writes the shape above with `model.write_election`.
3. Add a known-result test to `tests/test_data.py`.
4. Run `python -m scraper.build_index` and list the state in the table above.
