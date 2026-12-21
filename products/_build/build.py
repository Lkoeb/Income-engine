#!/usr/bin/env python3
"""Build every template pack into products/<pack>/dist/.

Needs: python3 with openpyxl, pandoc, and Playwright with Chromium (for PDFs and cover images).
Run from anywhere:  python3 products/_build/build.py
"""
import json
import os
import shutil
import subprocess
import sys
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)

import schema_templates  # noqa: E402
import workbooks  # noqa: E402

BRAND = "LK Tools"
CSS = os.path.join(HERE, "guide.css")

PACKS = {
    "seo-audit-kit": {
        "name": "SEO Audit Kit",
        "zip": "SEO-Audit-Kit.zip",
        "tagline": "Checklist, scoring dashboard and client report template",
        "bullets": ["78-check audit workbook", "Auto-scoring dashboard", "Client report template (.docx)", "Step-by-step guide (PDF)"],
        "color": "#2F6FED",
    },
    "core-web-vitals-playbook": {
        "name": "Core Web Vitals Fix Playbook",
        "zip": "Core-Web-Vitals-Fix-Playbook.zip",
        "tagline": "Diagnose and fix LCP, INP and CLS template by template",
        "bullets": ["Decision trees for LCP, INP, CLS", "17 fix recipes with code", "WordPress, Shopify, Next.js notes", "Tracker with auto status (xlsx)"],
        "color": "#0E9F6E",
    },
    "schema-starter-kit": {
        "name": "Schema Markup Starter Kit",
        "zip": "Schema-Markup-Starter-Kit.zip",
        "tagline": "17 copy-paste JSON-LD templates, updated for 2026",
        "bullets": ["17 validated JSON-LD templates", "Page-type planner and rollout tracker", "Retired rich results list", "Implementation guide (PDF)"],
        "color": "#9333EA",
    },
    "site-migration-kit": {
        "name": "Site Migration SEO Kit",
        "zip": "Site-Migration-SEO-Kit.zip",
        "tagline": "URL mapping, redirect rules and a 46-step launch checklist",
        "bullets": ["URL mapping sheet with live error flags", "Apache, Nginx, Netlify rule generator", "Redirect validator script", "Launch checklist and monitoring log"],
        "color": "#D9480F",
    },
}


def run(cmd):
    subprocess.run(cmd, check=True)


def md_to_html(md_path, html_path):
    run(["pandoc", md_path, "-s", "-o", html_path, "--css", CSS, "--embed-resources",
         "--toc", "--toc-depth=2", "--number-sections", "--highlight-style=tango",
         "--metadata", "lang=en", "--template", os.path.join(HERE, "guide-template.html")])


def render(jobs, tmp):
    """Run render.js (Node Playwright) on a list of jobs."""
    jp = os.path.join(tmp, "jobs.json")
    with open(jp, "w") as f:
        json.dump(jobs, f)
    run(["node", os.path.join(HERE, "render.js"), jp])


def pdf_job(html_path, pdf_path):
    return {"type": "pdf", "html": html_path, "out": pdf_path, "footer": ('<div style="font-size:8px;color:#8a93a6;width:100%;padding:0 0.75in;'
                              'display:flex;justify-content:space-between;font-family:Helvetica,Arial,sans-serif">'
                              f'<span>{BRAND}</span><span class="pageNumber"></span></div>')}


def cover_jobs(pack, dist):
    return [{"type": "png", "content": cover_html(pack, w, h), "width": w, "height": h, "out": os.path.join(dist, name)}
            for (w, h, name) in ((1280, 720, "cover.png"), (600, 600, "thumbnail.png"))]


def cover_html(pack, w, h):
    big = w > h
    bullets = "".join(f"<li>{b}</li>" for b in pack["bullets"])
    return f"""<!doctype html><html><head><style>
    body{{margin:0;width:{w}px;height:{h}px;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;
         background:linear-gradient(135deg,#141c2f 0%,#1f2a44 60%,{pack['color']} 160%);color:#fff;overflow:hidden}}
    .wrap{{padding:{64 if big else 48}px;height:100%;box-sizing:border-box;display:flex;flex-direction:column}}
    .brand{{font-size:{22 if big else 20}px;letter-spacing:3px;text-transform:uppercase;color:#aab4c8;font-weight:600}}
    .bar{{width:72px;height:6px;background:{pack['color']};border-radius:3px;margin:{28 if big else 22}px 0}}
    h1{{font-size:{70 if big else 50}px;line-height:1.05;margin:0 0 18px;font-weight:800;max-width:{900 if big else 520}px}}
    p{{font-size:{28 if big else 22}px;color:#d4dbe8;margin:0 0 28px;max-width:{900 if big else 520}px;line-height:1.3}}
    ul{{list-style:none;padding:0;margin:0;{'columns:2;column-gap:40px;' if big else ''}font-size:{24 if big else 20}px}}
    li{{margin:0 0 12px;padding-left:34px;position:relative;break-inside:avoid}}
    li:before{{content:'✓';position:absolute;left:0;color:{pack['color']};font-weight:900;
              background:#fff;border-radius:50%;width:24px;height:24px;line-height:24px;text-align:center;font-size:15px}}
    .foot{{margin-top:auto;font-size:18px;color:#8d98ae}}
    </style></head><body><div class="wrap">
    <div class="brand">{BRAND} · SEO templates</div><div class="bar"></div>
    <h1>{pack['name']}</h1><p>{pack['tagline']}</p>
    {'<ul>' + bullets + '</ul>' if big else ''}
    <div class="foot">Excel · Google Sheets · PDF{' · Word' if 'docx' in ''.join(pack['bullets']).lower() else ''}</div>
    </div></body></html>"""


def build_schema_files(src_dir):
    out = os.path.join(src_dir, "json-ld")
    os.makedirs(out, exist_ok=True)
    for fname, (ttl, use, feat, notes, data) in schema_templates.TEMPLATES.items():
        text = json.dumps(data, indent=2, ensure_ascii=False)
        json.loads(text)  # sanity
        with open(os.path.join(out, fname + ".json"), "w", encoding="utf-8") as f:
            f.write(text + "\n")
        with open(os.path.join(out, fname + ".html"), "w", encoding="utf-8") as f:
            f.write(f"<!-- {ttl}\n     Use on: {use}\n     Google feature: {feat}\n     Notes: {notes}\n"
                    "     Replace every UPPER_SNAKE_CASE value and example.com URL before publishing. -->\n")
            f.write('<script type="application/ld+json">\n' + text + "\n</script>\n")
    return out


def write_zip(zip_path, files):
    """files: list of (absolute source path, path inside zip). Fixed timestamps for reproducible zips."""
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as z:
        for src, arc in files:
            info = zipfile.ZipInfo(arc, date_time=(2026, 12, 21, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            with open(src, "rb") as f:
                z.writestr(info, f.read())


def main():
    stats = {}
    for slug, pack in PACKS.items():
        pdir = os.path.join(ROOT, slug)
        src = os.path.join(pdir, "src")
        dist = os.path.join(pdir, "dist")
        build = os.path.join(pdir, "build")
        shutil.rmtree(build, ignore_errors=True)
        os.makedirs(build)
        os.makedirs(dist, exist_ok=True)
        top = pack["zip"][:-4]
        files = []

        # Guide PDF + covers: 1280x720 (Gumroad cover) and 600x600 (thumbnail)
        html = os.path.join(build, "guide.html")
        md_to_html(os.path.join(src, "guide.md"), html)
        pdf = os.path.join(build, "guide.pdf")
        render([pdf_job(html, pdf)] + cover_jobs(pack, dist), build)
        files.append((pdf, f"{top}/{top}-Guide.pdf"))

        if slug == "seo-audit-kit":
            x = os.path.join(build, "SEO-Audit-Checklist.xlsx")
            stats["audit_checks"], stats["audit_areas"] = workbooks.build_audit_workbook(x)
            files.append((x, f"{top}/SEO-Audit-Checklist.xlsx"))
            docx = os.path.join(build, "SEO-Audit-Report-Template.docx")
            run(["pandoc", os.path.join(src, "report-template.md"), "-o", docx,
                 "--reference-doc", os.path.join(HERE, "reference.docx")])
            files.append((docx, f"{top}/SEO-Audit-Report-Template.docx"))
        elif slug == "core-web-vitals-playbook":
            x = os.path.join(build, "Core-Web-Vitals-Tracker.xlsx")
            workbooks.build_cwv_workbook(x)
            files.append((x, f"{top}/Core-Web-Vitals-Tracker.xlsx"))
        elif slug == "schema-starter-kit":
            x = os.path.join(build, "Schema-Planner.xlsx")
            workbooks.build_schema_workbook(x)
            files.append((x, f"{top}/Schema-Planner.xlsx"))
            jdir = build_schema_files(build)
            for fn in sorted(os.listdir(jdir)):
                files.append((os.path.join(jdir, fn), f"{top}/json-ld/{fn}"))
        elif slug == "site-migration-kit":
            x = os.path.join(build, "Migration-URL-Mapping.xlsx")
            stats["migration_tasks"] = workbooks.build_migration_workbook(x)
            files.append((x, f"{top}/Migration-URL-Mapping.xlsx"))
            files.append((os.path.join(src, "validate_redirects.py"), f"{top}/validate_redirects.py"))
            files.append((os.path.join(src, "sample-mapping.csv"), f"{top}/sample-mapping.csv"))

        files.append((os.path.join(HERE, "LICENSE.txt"), f"{top}/LICENSE.txt"))
        write_zip(os.path.join(dist, pack["zip"]), files)
        shutil.copy(pdf, os.path.join(dist, "guide-preview.pdf"))
        shutil.rmtree(build)
        print("built", slug)

    # Bundle of all four zips
    bundle_root = os.path.join(ROOT, "seo-template-bundle")
    bundle_dir = os.path.join(bundle_root, "dist")
    os.makedirs(bundle_dir, exist_ok=True)
    bfiles = [(os.path.join(ROOT, slug, "dist", pack["zip"]), f"SEO-Template-Bundle/{pack['zip']}")
              for slug, pack in PACKS.items()]
    bfiles.append((os.path.join(HERE, "LICENSE.txt"), "SEO-Template-Bundle/LICENSE.txt"))
    write_zip(os.path.join(bundle_dir, "SEO-Template-Bundle.zip"), bfiles)
    bundle = {"name": "Complete SEO Template Bundle", "tagline": "All four kits: audit, Core Web Vitals, schema and migration",
              "bullets": ["SEO Audit Kit", "Core Web Vitals Fix Playbook", "Schema Markup Starter Kit", "Site Migration SEO Kit"],
              "color": "#F59E0B"}
    render(cover_jobs(bundle, bundle_dir), bundle_dir)
    os.remove(os.path.join(bundle_dir, "jobs.json"))
    print("built bundle", stats)


if __name__ == "__main__":
    main()
