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
                self.assertTrue(el["constituencies"])
                won = sum(p["won"] for p in el["summary"]["parties"])
                self.assertLessEqual(won, el["summary"]["seats"])
                share = sum(p["vote_share"] or 0 for p in el["summary"]["parties"])
                self.assertAlmostEqual(share, 100, delta=0.5)


if __name__ == "__main__":
    unittest.main()
