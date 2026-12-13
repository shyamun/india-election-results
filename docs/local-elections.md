# Adding local body elections

State Election Commissions (not ECI) run panchayat and municipal elections, and each publishes results its own way: web tables, spreadsheets or scanned PDFs. So each state needs its own reader.

## Layout

Use the same file shape as other elections, in `site/data/elections/`:

- `"type": "local"`
- `"id": "local-<state>-<body>-<year>"`, for example `local-kerala-municipality-2025` or `local-maharashtra-bmc-2026`
- `"title"`: the body and year, for example `"Brihanmumbai Municipal Corporation 2026"`
- each ward or panchayat seat is one entry in `constituencies`, with `no` as the ward number and `name` as the ward name; add `"body"` (the corporation, municipality or panchayat name) when one file holds several bodies.

`model.finish()` then computes party seats and vote share as for any other election, and the page lists it under "Local body".

## Steps for a new state

1. Find the State Election Commission's results pages and check its robots.txt and terms.
2. Write `scraper/local_<state>.py` that builds the election dict and calls `model.write_election(model.finish(el))`.
3. Add a test with a small saved sample of the source.
4. Run `python -m scraper.build_index` and list the state below.

## States covered

None yet. A possible starting point for urban local bodies is the Trivedi Centre for Political Data's Urban Local Bodies dataset at Ashoka University; check its terms and credit it.
