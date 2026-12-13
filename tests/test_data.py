"""Checks on the loaded results against well-known outcomes."""

import glob
import json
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
