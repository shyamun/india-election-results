"""Checks on the loaded results against well-known outcomes."""

import glob
import json
import re
import os
import unittest

from scraper import model


def load(eid):
    return model.read_election(eid)


def seats(el, party):
    return next((p["won"] for p in el["summary"]["parties"] if p["party"] == party), 0)


class KnownResults(unittest.TestCase):
    def test_lok_sabha_2024(self):
        el = load("ls-2024")
        self.assertEqual(el["summary"]["seats"], 543)
        self.assertEqual(seats(el, "BJP"), 240)
        self.assertEqual(seats(el, "INC"), 99)
        self.assertEqual(seats(el, "SP"), 37)

    def test_lok_sabha_2014(self):
        el = load("ls-2014")
        self.assertEqual(seats(el, "BJP"), 282)
        self.assertEqual(seats(el, "INC"), 44)

    def test_uttar_pradesh_2017(self):
        self.assertEqual(seats(load("ae-uttar-pradesh-2017"), "BJP"), 312)

    def test_delhi_2025(self):
        el = load("ae-delhi-2025")
        self.assertEqual(seats(el, "BJP"), 48)
        self.assertEqual(seats(el, "AAP"), 22)


class KnownLocalResults(unittest.TestCase):
    def test_kerala_2025_corporations(self):
        el = load("local-kerala-2025")
        corp = {b["name"]: b for b in el["bodies"] if b["kind"] == "Corporation"}
        self.assertEqual(len(corp), 6)
        self.assertEqual(corp["Thiruvananthapuram"]["fronts"]["NDA"], 50)
        self.assertEqual(corp["Kochi"]["majority"], "UDF")


class Reference(unittest.TestCase):
    def test_map_and_governments_match(self):
        ref = os.path.join(model.DATA_DIR, "reference")
        gov = json.load(open(os.path.join(ref, "governments.json"), encoding="utf-8"))
        geo = json.load(open(os.path.join(ref, "india-map.json"), encoding="utf-8"))
        self.assertEqual({s["name"] for s in geo["states"]}, set(gov["states"]))

    def test_map_history_matches_index(self):
        ref = os.path.join(model.DATA_DIR, "reference")
        hist = json.load(open(os.path.join(ref, "map-history.json"), encoding="utf-8"))
        index = json.load(open(os.path.join(model.DATA_DIR, "index.json"), encoding="utf-8"))
        for kind in ("lok_sabha", "assembly"):
            self.assertEqual({e["id"] for e in hist[kind]}, {e["id"] for e in index["elections"] if e["type"] == kind},
                             "map-history.json is out of date; run python -m scraper.build_index")
        ls24 = next(e for e in hist["lok_sabha"] if e["id"] == "ls-2024")
        self.assertEqual(ls24["states"]["Uttar Pradesh"][0], 80)
        self.assertEqual(ls24["states"]["Uttar Pradesh"][1][0][:2], ["SP", 37])

    def test_seat_names_with_table_heading_are_matched(self):
        from scraper.build_seat_maps import norm
        self.assertEqual(norm("Mandya % VOTES CANDIDATE NAME SEX AGE CATEGORY PARTY SYMBOL GENERAL POSTAL TOTAL POLLED"), "mandya")
        res = json.load(open(os.path.join(model.DATA_DIR, "reference", "seat-results.json"), encoding="utf-8"))
        drawn = {e["id"]: len(e["w"]) for e in res["ac"]}
        self.assertEqual(drawn["ae-karnataka-2018"], 223)

    def test_seat_maps(self):
        ref = os.path.join(model.DATA_DIR, "reference")
        res = json.load(open(os.path.join(ref, "seat-results.json"), encoding="utf-8"))
        ids = {e["id"] for e in json.load(open(os.path.join(model.DATA_DIR, "index.json"), encoding="utf-8"))["elections"]}
        for kind, fname in (("pc", "pc-map.json"), ("ac", "ac-map.json")):
            shapes = json.load(open(os.path.join(ref, fname), encoding="utf-8"))["seats"]
            for e in res[kind]:
                self.assertIn(e["id"], ids)
                drawn = [w[0] for w in e["w"]]
                self.assertEqual(len(drawn), len(set(drawn)), "a seat border is used twice in %s" % e["id"])
                self.assertTrue(all(0 <= i < len(shapes) for i in drawn))
        # Every Lok Sabha seat from 2009 to 2019 is drawn; in 2024 all but Assam's 14 and Jammu & Kashmir's 5.
        pc = {e["id"]: e for e in res["pc"]}
        for eid in ("ls-2009", "ls-2014", "ls-2019"):
            self.assertEqual(len(pc[eid]["w"]), 543, eid)
        self.assertEqual(len(pc["ls-2024"]["w"]), 543 - 14 - 5)
        up = [w for w in pc["ls-2024"]["w"] if w[2] == "Uttar Pradesh"]
        self.assertEqual(sum(1 for w in up if w[1] == "SP"), 37)

    def test_search_index(self):
        """search.json lists every Lok Sabha and assembly constituency once per election."""
        s = json.load(open(os.path.join(model.DATA_DIR, "search.json"), encoding="utf-8"))
        index = json.load(open(os.path.join(model.DATA_DIR, "index.json"), encoding="utf-8"))["elections"]
        want = {e["id"]: len(load(e["id"])["constituencies"]) for e in index if e["type"] != "local"}
        self.assertEqual(set(s["e"]), set(want))
        count = {}
        for name, state, kind, rows in s["s"]:
            self.assertIn(kind, ("ls", "ae"))
            for r in rows:
                count[s["e"][r[0]]] = count.get(s["e"][r[0]], 0) + 1
        for eid, n in want.items():
            self.assertEqual(count.get(eid), n, eid)
        self.assertEqual(s["p"]["BJP"], "Bharatiya Janata Party")
        wayanad = [r for name, state, kind, rows in s["s"] if name == "Wayanad" and kind == "ls" for r in rows if s["e"][r[0]] == "ls-2024"]
        self.assertEqual(wayanad[0][3], "INC")

    def test_symbols(self):
        """Every party symbol points at a drawn icon, and its first year is a real year."""
        src = open(os.path.join(model.DATA_DIR, "..", "symbols.js"), encoding="utf-8").read()
        icons = json.loads(re.search(r"const SYMBOL_ICONS = (\{.*?\});", src, re.S).group(1))
        parties = json.loads(re.search(r"const PARTY_SYMBOLS = (\{.*?\});", src, re.S).group(1))
        self.assertGreater(len(parties), 30)
        for p, (icon, name, year) in parties.items():
            self.assertIn(icon, icons, p)
            self.assertTrue(name)
            self.assertTrue(1951 <= year <= 2030, p)

    def test_alliance_lists(self):
        al = json.load(open(os.path.join(model.DATA_DIR, "reference", "alliances.json"), encoding="utf-8"))
        years = [e["from"] for e in al["eras"]]
        self.assertEqual(years, sorted(years))
        for era in al["eras"]:
            members = [p for ps in era["alliances"].values() for p in ps]
            self.assertEqual(len(members), len(set(members)), "a party is in two alliances in %s" % era["label"])


class Consistency(unittest.TestCase):
    def test_every_file(self):
        index = json.load(open(os.path.join(model.DATA_DIR, "index.json"), encoding="utf-8"))
        ids = {e["id"] for e in index["elections"]}
        files = glob.glob(os.path.join(model.ELECTIONS_DIR, "*.json"))
        self.assertEqual(ids, {os.path.basename(f)[:-5] for f in files}, "index.json is out of date; run python -m scraper.build_index")
        for path in files:
            with open(path, encoding="utf-8") as f:
                el = json.load(f)
            with self.subTest(el["id"]):
                self.assertIn(el["type"], ("lok_sabha", "assembly", "local"))
                won = sum(p["won"] for p in el["summary"]["parties"])
                self.assertLessEqual(won, el["summary"]["seats"])
                if el["type"] == "local":
                    self.assertEqual(won, sum(len(b["wards"]) for b in el["bodies"]))
                    continue
                self.assertTrue(el["constituencies"])
                share = sum(p["vote_share"] or 0 for p in el["summary"]["parties"])
                self.assertAlmostEqual(share, 100, delta=0.5)


if __name__ == "__main__":
    unittest.main()
