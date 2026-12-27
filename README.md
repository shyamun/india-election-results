# India election results

Constituency-level results for India's Lok Sabha and state assembly elections, and Kerala's local body elections: every seat, every candidate, votes and vote share, overall and per constituency. The results page opens on maps of India (who governs each state, and who won its Lok Sabha and assembly seats, with a year slider back to 1951), and has tabs to compare elections and to try alliance what-ifs. One search box understands plain text, and each party is shown with its election symbol. It has a light and a dark theme. A scraper collects new results on counting day.

**Results page:** https://shyamun.github.io/india-election-results/ (once GitHub Pages is switched on, see below)

## What's in it

| | Elections | Years |
|---|---|---|
| Lok Sabha | 18 general elections, 543 seats in 2024 | 1951 to 2024 |
| State and UT assemblies | 414 elections in 43 states and former states | 1951 to May 2026 |
| Local bodies (panchayats, municipalities, corporations) | Kerala only: 3 elections, 1,195 bodies, about 23,500 wards each | 2015, 2020, 2025 |

About 620,000 candidate results in all. Seven assembly elections are missing because ECI's own reports for them are scanned images: Arunachal Pradesh 2014, Bihar 2005, Gujarat 2007 and 2012, Haryana 2005, Himachal Pradesh 2007 and Jharkhand 2005. In 29 older elections ECI's report leaves out a few seats; each of those elections carries a note on the page.

## The results page

`site/` is a plain HTML and JavaScript page with no build step. It has three tabs, and a search box on every page.

**Search** takes plain words and works out what they mean: a seat ("Wayanad"), a candidate ("Rahul Gandhi", or "modi varanasi"), a party by its short or everyday name ("BJP", "Trinamool", "jdu"), a state ("UP", "Orissa" and other common names work), a year, an election type ("Lok Sabha", "assembly", "local"), or a mix ("Karnataka 2023 BJP" opens that election with the seats BJP won). A drop-down shows the best matches as you type, Enter opens the top one, and the search page lists everything. Candidate search covers each seat's winner and runner-up. It reads `site/data/search.json`, which `python -m scraper.build_index` writes; the code is in `site/search.js`.

**Party pages** (`#/p/BJP`) show a party's symbol and full name, its Lok Sabha seats in every election as a chart, the states it has won assembly seats in, and where it leads the government now.

**Party symbols** sit next to party names in tables, chips and legends, from the year each party started using its symbol. They are simple icons drawn for this site, not the Election Commission's artwork, and they share the code's MIT licence. 40 parties have one so far; others show a coloured dot. To add or change one, edit `scraper/build_symbols.py` and run `python3 scraper/build_symbols.py` (add `--preview` for a sheet of all icons at `/tmp/sheet.svg`).

**Election Results** opens on a map of India with three views, each by party or by alliance: who governs each state now (the party of its Chief Minister), Lok Sabha seats and assembly seats, where each MP's or MLA's constituency is coloured by the party or alliance that won it. A year slider, with a Play button, redraws the seat maps for any year from 1951: each state shows the Lok Sabha and assembly elections in force that year. Tap a seat for its winner in every election on the same borders, with links to each result. Two more buttons choose how the seat maps are coloured: **State wise** (each state by who won most seats) or **Constituency wise** (each seat by its winner). Constituency wise can also pick out the seats that changed hands since their previous election and zoom to one state, with a list of those seats; a renamed party or alliance (`RENAMED` in `site/app.js`) is not counted as a change. Tap a state to see its assembly elections, its seats in every Lok Sabha election and its local body elections. From there you can:

- see each party's seats won (and leading, on counting day), seats contested, votes and vote share, with the house drawn as a half-circle of seats; tap a party's seat count to list the seats it won;
- see the five closest contests and the five biggest wins;
- for a Lok Sabha election, see the all-India result, a state-by-state table, or one state on its own;
- search seats, candidates and parties inside an election, and open a seat for every candidate's votes and share, the margin, turnout and that seat's earlier results;
- for Kerala local bodies, see wards won by front and party, which front holds each corporation, municipality and panchayat, and each ward's winner.

**Compare** puts two to four elections of one state side by side: assembly elections, that state's seats in Lok Sabha elections, and local body elections. It shows seats and vote share for each party, ordered by seats in the first election from the left. Add alliance groups parties under a name; in each election its row adds their votes seat by seat, as the Alliance addition tab does, and shows the seats the alliance would win (with the seats as voted beside them), taking its place in the same order with its parties' real seats listed under it. Parties outside the alliance show their real seats and, beneath, the seats they would keep against it. Local body results have no votes, so there the alliance's seats are its parties' seats added up. For two elections of the same kind it lists the seats that changed party.

**Alliance addition** picks a Lok Sabha or assembly election and shows its result as voted. Then it groups two or more parties into up to three alliances, adds their votes seat by seat and shows the new seat count next to the seats as voted (with each alliance's parties and the seats they really won listed under it), the change state by state (for Lok Sabha) and the seats that change hands, with the candidates and their votes as voted and with the alliance. It is a simple vote-addition projection, not a prediction: real alliances don't transfer every vote.

**Map colours** come from `site/data/reference/governments.json`, which records each state's Chief Minister, party and alliance as listed on Wikipedia's "List of current Indian chief ministers" (copy read 7 Dec 2026, which says "as of 3 November 2026"). Update that file when a government changes. Union territories without a legislature are grey. Who governed in past years isn't in the data, so the year slider works on the seat maps only.

**Seat maps** use `site/data/reference/map-history.json`, which `python -m scraper.build_index` writes from the election files: seats by party for every state in every Lok Sabha election, and for every assembly election. A state's area shows the Lok Sabha elected in or before the chosen year, and its latest assembly election up to five years before it (grey when there was none, as in Delhi from 1956 to 1993). Borders are today's: where a state was part of another (Telangana of Andhra Pradesh before 2014, Jharkhand of Bihar before 2000, and so on) its area shows that state's result. Alliance colours use `site/data/reference/alliances.json`, a hand-written list of each general election's main national alliances from 1998 (NDA, UPA, INDIA). It's approximate, since tie-ups differed by state and parties switched between elections; correct it there.

**Constituency borders** come from [datta07/INDIAN-SHAPEFILES](https://github.com/datta07/INDIAN-SHAPEFILES) (MIT licence): `site/data/reference/pc-map.json` (543 Lok Sabha seats) and `ac-map.json` (about 4,100 assembly seats), simplified, with `seat-results.json` saying who won each drawn seat in each election. Those borders are the ones drawn in 2008, so seats are drawn one by one only where an election used them:

- Lok Sabha 2009, 2014, 2019 and 2024 (in 2024 Assam and Jammu & Kashmir are shown whole, as their seats were redrawn in 2023 and 2022);
- assembly elections from 2008 or 2009 on in states that use the 2008 borders (Telangana from 2014);
- the older borders still in use in Assam (1978 to 2021), Jammu & Kashmir (1996 to 2014), Arunachal Pradesh (1990 on), Manipur (1980 on), Nagaland (1977 on) and Jharkhand (2005 on).

Seat borders from before 2008 elsewhere aren't available as open data, so for those years each state is coloured whole by the party or alliance that won most of its seats, as the map's note says. Seats are matched to results by name, then by number; a few are left grey, and the boundary file lacks about 20 of Gujarat's 182 seats. To rebuild after a new election, clone the shapefile repository and run `python -m scraper.build_seat_maps <path to INDIAN-SHAPEFILES>`; `python -m scraper.build_index` refreshes `seat-results.json` from the border files already in the repo.

To view it on your own computer:

```bash
python -m http.server -d site 8000
# then open http://localhost:8000
```

## Where the data comes from

- **Past results** are the Election Commission of India's statistical reports, as restructured by the open dataset [sameerumralkar/india-lok-sabha-results](https://github.com/sameerumralkar/india-lok-sabha-results) (MIT licence), pinned to one commit. Each constituency there links the ECI report it came from. `python -m scraper.import_history` rebuilds `site/data` from it.
- **New results** are read from ECI's counting-day pages at [results.eci.gov.in](https://results.eci.gov.in/) by `scraper/eci_live.py`. These are the figures Returning Officers enter while counting; ECI's final figures come later in Form-20 and its statistical report.
- **Kerala local body results** are the Kerala State Election Commission's, as collected in [Farzzn/ElectionDataScapping](https://github.com/Farzzn/ElectionDataScapping) and archived with checksums in [in-rolls/local_elections_kerala](https://github.com/in-rolls/local_elections_kerala) (MIT licence). They list each ward's winner only, so they give seats but not vote share. The Farzzn repository states no licence of its own. `python -m scraper.import_local_kerala` rebuilds them. See [docs/local-elections.md](docs/local-elections.md) for what is and isn't covered.
- **Map boundaries**, for states and for Lok Sabha and assembly seats, are from [datta07/INDIAN-SHAPEFILES](https://github.com/datta07/INDIAN-SHAPEFILES) (MIT licence), simplified by `python -m scraper.build_map` and `python -m scraper.build_seat_maps`.
- **Who governs each state** is from Wikipedia's [List of current Indian chief ministers](https://en.wikipedia.org/wiki/List_of_current_Indian_chief_ministers) (CC BY-SA 4.0), as described above.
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

Lok Sabha files also have `by_state`, the same summary for each state. Local body elections use `"type": "local"` and a list of `bodies` with their wards; see [docs/local-elections.md](docs/local-elections.md).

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

They check the live-page parser, known results (Lok Sabha 2024 BJP 240 and INC 99, 2014 BJP 282, Uttar Pradesh 2017 BJP 312, Delhi 2025 BJP 48 and AAP 22, Thiruvananthapuram corporation 2025 NDA 50), that the map and the governments list name the same states, and that every election file adds up.

## Not done yet

- Local body elections outside Kerala, and vote share for Kerala's local polls (the source has winners only).
- By-elections between general elections.
- The seven assembly elections with scanned ECI reports (need OCR).
- Legislative councils, Rajya Sabha, President and Vice President.

## Licence

Code: MIT, see `LICENSE`. The election results are ECI's published figures; past results reached this repo through [sameerumralkar/india-lok-sabha-results](https://github.com/sameerumralkar/india-lok-sabha-results) (MIT). Kerala local results are the Kerala State Election Commission's. Map boundaries: datta07/INDIAN-SHAPEFILES (MIT). Party symbol icons: drawn for this site (MIT). Chief Minister list: Wikipedia (CC BY-SA 4.0).
