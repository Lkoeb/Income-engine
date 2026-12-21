"""Tests for validate_redirects.py. Run: python3 -m unittest test_validate_redirects.py"""
import csv
import os
import tempfile
import unittest

import validate_redirects as vr


def run(rows, flatten=True):
    with tempfile.TemporaryDirectory() as d:
        path = os.path.join(d, "m.csv")
        with open(path, "w", newline="") as f:
            w = csv.writer(f)
            w.writerow(["Old URL", "New URL", "Redirect type"])
            w.writerows(rows)
        final, issues = vr.validate(vr.read_mapping(path), flatten=flatten)
        out = os.path.join(d, "out")
        vr.write_outputs(final, issues, out)
        files = {n: open(os.path.join(out, n)).read() for n in os.listdir(out)}
    return final, {(i[1]) for i in issues}, files


class Tests(unittest.TestCase):
    def test_simple(self):
        final, kinds, files = run([["/a", "/b", "301"]])
        self.assertEqual(final["/a"]["new"], "/b")
        self.assertEqual(kinds, set())
        self.assertIn("Redirect 301 /a /b", files["apache.htaccess"])
        self.assertIn("location = /a { return 301 /b; }", files["nginx.conf"])
        self.assertIn("/a /b 301", files["_redirects"])

    def test_chain_flattened(self):
        final, kinds, _ = run([["/a", "/b", "301"], ["/b", "/c", "301"], ["/c", "/d", "301"]])
        self.assertEqual(final["/a"]["new"], "/d")
        self.assertEqual(final["/b"]["new"], "/d")
        self.assertIn("CHAIN FLATTENED", kinds)

    def test_chain_not_flattened(self):
        final, kinds, _ = run([["/a", "/b", "301"], ["/b", "/c", "301"]], flatten=False)
        self.assertEqual(final["/a"]["new"], "/b")
        self.assertIn("CHAIN", kinds)

    def test_loop(self):
        final, kinds, _ = run([["/a", "/b", "301"], ["/b", "/a", "301"]])
        self.assertIn("LOOP", kinds)
        self.assertNotIn("/a", final)

    def test_absolute_old_url_matches_path(self):
        final, _, _ = run([["https://Example.com/a", "/b", "301"], ["/b", "/c", "301"]])
        self.assertEqual(final["https://example.com/a"]["new"], "/c")

    def test_cross_domain_target_does_not_chain(self):
        final, kinds, _ = run([["/a", "https://new.com/b", "301"], ["/b", "/c", "301"]])
        self.assertEqual(final["/a"]["new"], "https://new.com/b")
        self.assertNotIn("CHAIN FLATTENED", kinds)

    def test_410_and_missing_target(self):
        final, kinds, files = run([["/gone", "", "410"], ["/x", "", "301"]])
        self.assertIn("/gone", final)
        self.assertIn("NO TARGET", kinds)
        self.assertIn("Redirect gone /gone", files["apache.htaccess"])
        self.assertNotIn("/gone", files["redirects.csv"])

    def test_duplicates_and_conflicts(self):
        _, kinds, _ = run([["/a", "/b", ""], ["/a", "/b", ""], ["/c", "/d", ""], ["/c", "/e", ""]])
        self.assertIn("DUPLICATE", kinds)
        self.assertIn("CONFLICT", kinds)

    def test_query_urls_only_in_csv(self):
        _, _, files = run([["/p?id=1", "/new", "301"]])
        self.assertNotIn("/p?id=1", files["nginx.conf"])
        self.assertNotIn("/p?id=1", files["_redirects"])
        self.assertIn("/p?id=1", files["redirects.csv"])


if __name__ == "__main__":
    unittest.main()
