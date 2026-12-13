import os
import unittest

from scraper import eci_live, model

HERE = os.path.dirname(os.path.abspath(__file__))


class ParseConstituency(unittest.TestCase):
    """The fixture is a made-up page shaped like ECI's Constituencywise pages."""

    def setUp(self):
        with open(os.path.join(HERE, "fixtures", "eci_constituency_sample.htm"), encoding="utf-8") as f:
            self.con = eci_live.parse_constituency(f.read())

    def test_heading(self):
        self.assertEqual((self.con["no"], self.con["name"], self.con["state"]), (4, "SAMPLE NAGAR", "Kerala"))

    def test_candidates_and_nota(self):
        names = [c[0] for c in self.con["candidates"]]
        self.assertEqual(len(names), 4)
        self.assertNotIn("Total", names)
        nota = [c for c in self.con["candidates"] if c[1] == model.NOTA]
        self.assertEqual(len(nota), 1)
        self.assertIsNone(nota[0][3])

    def test_declared_winner_and_shares(self):
        self.assertEqual(self.con["status"], "declared")
        winner = [c for c in self.con["candidates"] if c[4]]
        self.assertEqual([c[0] for c in winner], ["CANDIDATE ONE"])
        total = sum(c[3] for c in self.con["candidates"] if c[1] != model.NOTA)
        self.assertAlmostEqual(total, 100, delta=0.05)

    def test_counting_round(self):
        with open(os.path.join(HERE, "fixtures", "eci_constituency_sample.htm"), encoding="utf-8") as f:
            page = f.read().replace("19/19", "7/19")
        con = eci_live.parse_constituency(page)
        self.assertEqual(con["status"], "counting (round 7 of 19)")
        self.assertFalse(any(c[4] for c in con["candidates"]))
        s = model.summarise([con])
        self.assertEqual(s["parties"][0]["leading"], 1)
        self.assertEqual(s["parties"][0]["won"], 0)

    def test_not_a_results_page(self):
        self.assertIsNone(eci_live.parse_constituency("<html><body><h1>Not found</h1></body></html>"))


if __name__ == "__main__":
    unittest.main()
