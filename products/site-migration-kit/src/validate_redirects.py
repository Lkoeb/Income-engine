#!/usr/bin/env python3
"""Validate a URL redirect mapping and generate server redirect rules.

Part of the Site Migration SEO Kit. Python 3.8+, standard library only.

Input: a CSV with at least the columns "Old URL" and "New URL"
(case-insensitive; "Redirect type" is optional and defaults to 301).
Typically the "URL Mapping" sheet saved as CSV.

Usage:
    python3 validate_redirects.py mapping.csv --out redirects/
    python3 validate_redirects.py mapping.csv --out redirects/ --no-flatten

Checks: empty or duplicate old URLs, self-redirects, missing targets,
chains (A -> B -> C) and loops (A -> B -> A). Chains are flattened so every
rule points straight to its final destination unless --no-flatten is given.

Outputs (in --out): apache.htaccess, nginx.conf, _redirects, redirects.csv, report.txt
"""
import argparse
import csv
import os
import sys
from urllib.parse import urlsplit

VALID_TYPES = {"301", "302", "307", "308", "410"}


def norm(url):
    """Normalise a URL or path for comparison: strip spaces, drop fragment,
    lowercase scheme and host. Keeps path case (servers are case-sensitive)."""
    url = (url or "").strip()
    if not url:
        return ""
    parts = urlsplit(url)
    if parts.scheme and parts.netloc:
        rebuilt = f"{parts.scheme.lower()}://{parts.netloc.lower()}{parts.path or '/'}"
    else:
        rebuilt = parts.path or "/"
        if not rebuilt.startswith("/"):
            rebuilt = "/" + rebuilt
    if parts.query:
        rebuilt += "?" + parts.query
    return rebuilt


def path_of(url):
    """Path + query of a URL (what the server matches on)."""
    parts = urlsplit(url)
    if parts.scheme and parts.netloc:
        p = parts.path or "/"
        return p + ("?" + parts.query if parts.query else "")
    return url


def read_mapping(path):
    with open(path, newline="", encoding="utf-8-sig") as f:
        reader = csv.DictReader(f)
        if not reader.fieldnames:
            raise SystemExit("The CSV has no header row.")
        cols = {c.strip().lower(): c for c in reader.fieldnames if c}
        old_col = cols.get("old url")
        new_col = cols.get("new url")
        type_col = cols.get("redirect type")
        if not old_col or not new_col:
            raise SystemExit('The CSV needs "Old URL" and "New URL" columns. Found: ' + ", ".join(reader.fieldnames))
        rows = []
        for i, row in enumerate(reader, start=2):
            rows.append({
                "line": i,
                "old": norm(row.get(old_col, "")),
                "new": norm(row.get(new_col, "")),
                "type": (row.get(type_col, "") or "301").strip() if type_col else "301",
            })
        return rows


def validate(rows, flatten=True):
    issues = []
    mapping = {}
    for r in rows:
        if not r["old"]:
            if r["new"]:
                issues.append((r["line"], "EMPTY OLD URL", f"row has a New URL ({r['new']}) but no Old URL"))
            continue
        t = r["type"].split()[0] if r["type"] else "301"
        if t not in VALID_TYPES:
            issues.append((r["line"], "BAD TYPE", f"redirect type '{r['type']}' is not one of {sorted(VALID_TYPES)}; using 301"))
            t = "301"
        r["type"] = t
        if t != "410" and not r["new"]:
            issues.append((r["line"], "NO TARGET", f"{r['old']} has type {t} but no New URL"))
            continue
        if t != "410" and r["new"] == r["old"]:
            issues.append((r["line"], "SELF", f"{r['old']} redirects to itself; skipped"))
            continue
        if r["old"] in mapping:
            prev = mapping[r["old"]]
            if prev["new"] == r["new"]:
                issues.append((r["line"], "DUPLICATE", f"{r['old']} repeated (same target as line {prev['line']}); kept once"))
            else:
                issues.append((r["line"], "CONFLICT", f"{r['old']} maps to {r['new']} here but to {prev['new']} on line {prev['line']}; kept line {prev['line']}"))
            continue
        mapping[r["old"]] = r

    # Lookup by full key and by path, so "https://site.com/a" and "/a" are treated as the same source.
    by_path = {}
    for old, r in mapping.items():
        by_path.setdefault(path_of(old), r)

    def next_hop(url):
        r = mapping.get(url)
        if r is None and not urlsplit(url).netloc:
            r = by_path.get(url)
        return r

    final = {}
    for old, r in mapping.items():
        if r["type"] == "410":
            final[old] = r
            continue
        seen = [old]
        target = r["new"]
        status = "ok"
        while True:
            hop = next_hop(target)
            if hop is None:
                break
            if hop["old"] in seen or target in seen:
                status = "loop"
                break
            seen.append(hop["old"])
            if hop["type"] == "410":
                status = "to410"
                break
            target = hop["new"]
        if status == "loop":
            issues.append((r["line"], "LOOP", " -> ".join(seen + [target])))
            continue
        if status == "to410":
            issues.append((r["line"], "CHAIN TO 410", f"{old} redirects to {r['new']}, which is retired (410). Pick a live target."))
            final[old] = r
            continue
        if len(seen) > 1:
            if flatten:
                issues.append((r["line"], "CHAIN FLATTENED", f"{old} -> {r['new']} now points to final {target}"))
                final[old] = dict(r, new=target)
            else:
                issues.append((r["line"], "CHAIN", " -> ".join(seen + [target])))
                final[old] = r
        else:
            final[old] = r
    return final, issues


def esc_apache(path):
    return path.replace(" ", "%20")


def write_outputs(final, issues, out_dir):
    os.makedirs(out_dir, exist_ok=True)
    rules = sorted(final.values(), key=lambda r: r["line"])

    with open(os.path.join(out_dir, "apache.htaccess"), "w", encoding="utf-8") as f:
        f.write("# Generated by validate_redirects.py (Site Migration SEO Kit)\n")
        f.write("# Paste above other rewrite rules. Uses mod_alias. Query-string URLs need mod_rewrite (see report).\n")
        for r in rules:
            src = path_of(r["old"])
            if "?" in src:
                continue
            if r["type"] == "410":
                f.write(f"Redirect gone {esc_apache(src)}\n")
            else:
                f.write(f"Redirect {r['type']} {esc_apache(src)} {r['new']}\n")

    with open(os.path.join(out_dir, "nginx.conf"), "w", encoding="utf-8") as f:
        f.write("# Generated by validate_redirects.py (Site Migration SEO Kit)\n")
        f.write("# Include inside your server {} block. For many thousands of rules, a map{} block is faster.\n")
        for r in rules:
            src = path_of(r["old"])
            if "?" in src:
                continue
            if r["type"] == "410":
                f.write(f"location = {src} {{ return 410; }}\n")
            else:
                f.write(f"location = {src} {{ return {r['type']} {r['new']}; }}\n")

    with open(os.path.join(out_dir, "_redirects"), "w", encoding="utf-8") as f:
        f.write("# Generated by validate_redirects.py (Site Migration SEO Kit) - Netlify / Cloudflare Pages\n")
        f.write("# Retired (410) URLs are listed as comments: with no rule they return your 404 page.\n")
        for r in rules:
            src = path_of(r["old"])
            if "?" in src:
                continue
            if r["type"] == "410":
                f.write(f"# retired: {src}\n")
            else:
                f.write(f"{src} {r['new']} {r['type']}\n")

    with open(os.path.join(out_dir, "redirects.csv"), "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["Redirect from", "Redirect to", "Type"])
        for r in rules:
            if r["type"] != "410":
                w.writerow([path_of(r["old"]), r["new"], r["type"]])

    query_rules = [r for r in rules if "?" in path_of(r["old"])]
    with open(os.path.join(out_dir, "report.txt"), "w", encoding="utf-8") as f:
        f.write(report_text(final, issues, query_rules))


def report_text(final, issues, query_rules):
    lines = [f"Rules written: {len(final)}", f"Issues found: {len(issues)}", ""]
    for line, kind, msg in issues:
        lines.append(f"line {line}: {kind}: {msg}")
    if query_rules:
        lines.append("")
        lines.append(f"{len(query_rules)} old URLs contain a query string. They are in redirects.csv only, because")
        lines.append("Apache Redirect, Nginx location and _redirects can't match them as written. Add RewriteCond / map rules by hand:")
        for r in query_rules:
            lines.append(f"  {path_of(r['old'])} -> {r['new']}")
    return "\n".join(lines) + "\n"


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("csv", help="mapping CSV with Old URL / New URL / Redirect type columns")
    ap.add_argument("--out", default="redirects", help="output folder (default: redirects)")
    ap.add_argument("--no-flatten", action="store_true", help="report chains but do not flatten them")
    args = ap.parse_args(argv)

    rows = read_mapping(args.csv)
    final, issues = validate(rows, flatten=not args.no_flatten)
    write_outputs(final, issues, args.out)
    query_rules = [r for r in final.values() if "?" in path_of(r["old"])]
    print(report_text(final, issues, query_rules), end="")
    print(f"Files written to {args.out}/")
    blocking = [i for i in issues if i[1] in ("LOOP", "CONFLICT", "NO TARGET", "CHAIN TO 410")]
    return 1 if blocking else 0


if __name__ == "__main__":
    sys.exit(main())
