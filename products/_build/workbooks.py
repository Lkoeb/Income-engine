"""Builds the .xlsx workbooks for all packs with openpyxl.

Formulas stick to functions that work in Excel 2019+, Google Sheets and LibreOffice.
"""
from openpyxl import Workbook
from openpyxl.formatting.rule import CellIsRule, FormulaRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation

import audit_checks
import migration_checks
import schema_templates

NAVY = "1F2A44"
ACCENT = "2F6FED"
LIGHT = "EEF3FD"
GREY = "F5F6F8"
GREEN_BG, GREEN_FG = "D9F2E3", "116A3A"
AMBER_BG, AMBER_FG = "FFF1CC", "8A5A00"
RED_BG, RED_FG = "FBDADA", "9B1C1C"
GREY_FG = "6B7280"

HEADER_FONT = Font(bold=True, color="FFFFFF", name="Calibri", size=11)
HEADER_FILL = PatternFill("solid", fgColor=NAVY)
TITLE_FONT = Font(bold=True, size=18, color=NAVY, name="Calibri")
SUB_FONT = Font(size=11, color=GREY_FG, name="Calibri", italic=True)
BOLD = Font(bold=True, name="Calibri")
WRAP_TOP = Alignment(wrap_text=True, vertical="top")
CENTER = Alignment(horizontal="center", vertical="center", wrap_text=True)
THIN = Side(style="thin", color="D6DAE1")
BOX = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
INPUT_FILL = PatternFill("solid", fgColor="FFFBEA")
EXAMPLE_FONT = Font(italic=True, color="7A8394", name="Calibri")


def fill(c):
    return PatternFill("solid", fgColor=c)


def header_row(ws, row, headers, widths=None, height=30):
    for i, h in enumerate(headers, start=1):
        c = ws.cell(row=row, column=i, value=h)
        c.font = HEADER_FONT
        c.fill = HEADER_FILL
        c.alignment = CENTER
        c.border = BOX
    ws.row_dimensions[row].height = height
    if widths:
        for i, w in enumerate(widths, start=1):
            ws.column_dimensions[get_column_letter(i)].width = w


def title(ws, text, sub=None):
    ws["A1"] = text
    ws["A1"].font = TITLE_FONT
    ws.row_dimensions[1].height = 30
    if sub:
        ws["A2"] = sub
        ws["A2"].font = SUB_FONT


def status_colours(ws, rng, good=("Pass", "Done", "Good", "Valid", "OK", "Yes"),
                   warn=("Needs improvement", "In progress", "Warnings", "Not checked", "To do"),
                   bad=("Fail", "Poor", "Errors", "Blocked", "No")):
    first = rng.split(":")[0]
    col = "".join(ch for ch in first if ch.isalpha())
    row = "".join(ch for ch in first if ch.isdigit())
    ref = f"${col}{row}"
    for vals, bg, fg in ((good, GREEN_BG, GREEN_FG), (warn, AMBER_BG, AMBER_FG), (bad, RED_BG, RED_FG)):
        cond = "OR(" + ",".join(f'{ref}="{v}"' for v in vals) + ")"
        ws.conditional_formatting.add(rng, FormulaRule(formula=[cond], fill=fill(bg), font=Font(color=fg, bold=True)))


def notes_sheet(wb, name, heading, paragraphs, first=False):
    ws = wb.active if first else wb.create_sheet(name)
    ws.title = name
    ws.sheet_view.showGridLines = False
    ws.column_dimensions["A"].width = 110
    ws["A1"] = heading
    ws["A1"].font = TITLE_FONT
    r = 3
    for p in paragraphs:
        c = ws.cell(row=r, column=1, value=p)
        if p.startswith("## "):
            c.value = p[3:]
            c.font = Font(bold=True, size=13, color=ACCENT)
        else:
            c.alignment = Alignment(wrap_text=True, vertical="top")
        r += 1
    return ws


# --------------------------------------------------------------------------
# Pack 1: SEO Audit Checklist
# --------------------------------------------------------------------------
def build_audit_workbook(path):
    checks = audit_checks.CHECKS
    areas = []
    for c in checks:
        if c[0] not in areas:
            areas.append(c[0])
    n = len(checks)
    last = n + 1  # header on row 1

    wb = Workbook()
    notes_sheet(wb, "Start here", "SEO Audit Checklist", [
        f"{n} checks across {len(areas)} areas. Work through the Checklist sheet, set a Status for each check, and the Dashboard scores the site for you.",
        "",
        "## How to use",
        "1. Dashboard: type the site, audit date and your name in the yellow cells.",
        "2. Checklist: for each check set Status to Pass, Fail or N/A (use the dropdown). Add evidence in Notes: how many pages, an example URL.",
        "3. Dashboard: read the score per area and the overall score. High priority checks count 3x, Medium 2x, Low 1x. N/A and Not checked are left out.",
        "4. Priority Matrix: see how failed checks split into Quick wins, Big projects, Fill-ins and Later, then filter the Checklist's Quadrant column to list them.",
        "5. Copy findings into the SEO Audit Report template.",
        "",
        "## Priority and effort",
        "Priority: High = can block indexing, rankings or conversions site-wide. Medium = clear improvement. Low = polish.",
        "Effort: S = under an hour, M = up to a day, L = more than a day or needs a developer project.",
        "",
        "## Tools mentioned",
        "Google Search Console and PageSpeed Insights are free. 'Apify: lktools/...' tools are pay-per-use cloud tools made by the author of this kit; any crawler or checker that gives the same data works just as well.",
        "",
        "## Re-auditing",
        "Duplicate this file for each audit. Comparing the Dashboard before and after fixes is the easiest way to show progress.",
    ], first=True)

    # Checklist
    ws = wb.create_sheet("Checklist")
    headers = ["ID", "Area", "Check", "Why it matters", "How to test", "Tools", "Priority", "Effort",
               "Status", "Notes / evidence", "Owner", "Quadrant"]
    header_row(ws, 1, headers, [7, 20, 46, 44, 46, 28, 10, 8, 14, 36, 14, 14])
    for i, (area, check, why, how, tools, prio, effort) in enumerate(checks, start=2):
        code = "".join(w[0] for w in area.replace("&", "").split())[:3].upper()
        vals = [f"{code}-{i-1:02d}", area, check, why, how, tools, prio, effort, "Not checked", "", ""]
        for j, v in enumerate(vals, start=1):
            c = ws.cell(row=i, column=j, value=v)
            c.alignment = WRAP_TOP
            c.border = BOX
        ws.cell(row=i, column=12, value=(
            f'=IF(I{i}="Fail",IF(G{i}="High",IF(H{i}="S","Quick win","Big project"),'
            f'IF(H{i}="L","Later","Fill-in")),"")')).border = BOX
        for col in (1, 7, 8, 9, 12):
            ws.cell(row=i, column=col).alignment = CENTER
        ws.cell(row=i, column=9).fill = INPUT_FILL
        ws.cell(row=i, column=10).fill = INPUT_FILL
        ws.cell(row=i, column=11).fill = INPUT_FILL
        if i % 2 == 0:
            for col in (1, 2, 3, 4, 5, 6):
                ws.cell(row=i, column=col).fill = fill(GREY)
    dv = DataValidation(type="list", formula1='"Not checked,Pass,Fail,N/A"', allow_blank=True)
    ws.add_data_validation(dv)
    dv.add(f"I2:I{last}")
    status_colours(ws, f"I2:I{last}")
    ws.conditional_formatting.add(f"G2:G{last}", CellIsRule(operator="equal", formula=['"High"'], font=Font(bold=True, color=RED_FG)))
    ws.freeze_panes = "D2"
    ws.auto_filter.ref = f"A1:L{last}"

    # Dashboard
    d = wb.create_sheet("Dashboard", 1)
    d.sheet_view.showGridLines = False
    title(d, "SEO Audit Dashboard", "Scores update as you set statuses on the Checklist sheet.")
    for r, label in ((4, "Website"), (5, "Audit date"), (6, "Audited by")):
        d.cell(row=r, column=1, value=label).font = BOLD
        c = d.cell(row=r, column=2)
        c.fill = INPUT_FILL
        c.border = BOX
    d.merge_cells("B4:D4"); d.merge_cells("B5:D5"); d.merge_cells("B6:D6")

    rng = lambda col: f"Checklist!${col}$2:${col}${last}"
    weight = f'(({rng("G")}="High")*3+({rng("G")}="Medium")*2+({rng("G")}="Low")*1)'
    d["F4"] = "Overall score (weighted)"; d["F4"].font = BOLD
    d["G4"] = (f'=IFERROR(SUMPRODUCT(({rng("I")}="Pass")*{weight})/'
               f'SUMPRODUCT((({rng("I")}="Pass")+({rng("I")}="Fail"))*{weight}),"")')
    d["G4"].number_format = "0%"; d["G4"].font = Font(bold=True, size=20, color=ACCENT)
    d["F5"] = "Open High priority failures"; d["F5"].font = BOLD
    d["G5"] = f'=COUNTIFS({rng("I")},"Fail",{rng("G")},"High")'
    d["G5"].font = Font(bold=True, size=14, color=RED_FG)
    d["F6"] = "Checks completed"; d["F6"].font = BOLD
    d["G6"] = f'=TEXT(COUNTIF({rng("I")},"Pass")+COUNTIF({rng("I")},"Fail")+COUNTIF({rng("I")},"N/A"),"0")&" of {n}"'

    hdr = 9
    header_row(d, hdr, ["Area", "Checks", "Pass", "Fail", "N/A", "Not checked", "Score", "Weighted score", "High fails", "Status"],
               [32, 9, 9, 9, 9, 12, 10, 15, 11, 16])
    d.column_dimensions["F"].width = 28
    for k, area in enumerate(areas):
        r = hdr + 1 + k
        d.cell(row=r, column=1, value=area)
        d.cell(row=r, column=2, value=f'=COUNTIF({rng("B")},A{r})')
        for col, st in ((3, "Pass"), (4, "Fail"), (5, "N/A"), (6, "Not checked")):
            d.cell(row=r, column=col, value=f'=COUNTIFS({rng("B")},$A{r},{rng("I")},"{st}")')
        d.cell(row=r, column=7, value=f'=IF(C{r}+D{r}=0,"",C{r}/(C{r}+D{r}))').number_format = "0%"
        d.cell(row=r, column=8, value=(
            f'=IFERROR(SUMPRODUCT(({rng("B")}=$A{r})*({rng("I")}="Pass")*{weight})/'
            f'SUMPRODUCT(({rng("B")}=$A{r})*(({rng("I")}="Pass")+({rng("I")}="Fail"))*{weight}),"")')).number_format = "0%"
        d.cell(row=r, column=9, value=f'=COUNTIFS({rng("B")},$A{r},{rng("I")},"Fail",{rng("G")},"High")')
        d.cell(row=r, column=10, value=(
            f'=IF(H{r}="","Not started",IF(OR(I{r}>0,H{r}<0.5),"Critical",IF(H{r}<0.8,"Needs work","Good")))'))
        for col in range(1, 11):
            d.cell(row=r, column=col).border = BOX
            if col > 1:
                d.cell(row=r, column=col).alignment = CENTER
    end = hdr + len(areas)
    status_colours(d, f"J{hdr+1}:J{end}", good=("Good",), warn=("Needs work",), bad=("Critical",))
    d.cell(row=end + 2, column=1, value="Status: Good = weighted score 80%+ and no open High failures. Needs work = 50-79%. Critical = under 50% or any open High failure.").font = SUB_FONT

    # Priority matrix
    m = wb.create_sheet("Priority Matrix", 2)
    m.sheet_view.showGridLines = False
    title(m, "Priority Matrix", "Failed checks grouped by impact and effort. Filter the Checklist's Quadrant column to list each group.")
    m.column_dimensions["A"].width = 18
    m.column_dimensions["B"].width = 42
    m.column_dimensions["C"].width = 42
    m["B4"] = "Small effort"; m["C4"] = "Larger effort"
    m["A5"] = "High priority"; m["A6"] = "Medium / Low"
    for ref in ("B4", "C4", "A5", "A6"):
        m[ref].font = BOLD; m[ref].alignment = CENTER
    quads = {"B5": ("Quick win", "DO FIRST", GREEN_BG), "C5": ("Big project", "PLAN AND SCHEDULE", AMBER_BG),
             "B6": ("Fill-in", "BATCH WHEN FREE", LIGHT), "C6": ("Later", "REVISIT NEXT QUARTER", GREY)}
    q_rng = f"Checklist!$L$2:$L${last}"
    for ref, (q, label, bg) in quads.items():
        m[ref] = f'="{q.upper()}S: "&COUNTIF({q_rng},"{q}")&CHAR(10)&"{label}"'
        m[ref].alignment = CENTER
        m[ref].font = Font(bold=True, size=14, color=NAVY)
        m[ref].fill = fill(bg)
        m[ref].border = BOX
    m.row_dimensions[5].height = 90
    m.row_dimensions[6].height = 90
    m["A8"] = ("Quick win = High priority + effort S. Big project = High + effort M or L. "
               "Fill-in = Medium/Low + effort S or M. Later = Medium/Low + effort L.")
    m["A8"].font = SUB_FONT
    wb.save(path)
    return n, len(areas)


# --------------------------------------------------------------------------
# Pack 2: Core Web Vitals tracker
# --------------------------------------------------------------------------
def build_cwv_workbook(path, rows=500):
    wb = Workbook()
    notes_sheet(wb, "Start here", "Core Web Vitals Tracker", [
        "Track Core Web Vitals per URL and per template, and log every fix with before and after numbers.",
        "",
        "## How to use",
        "1. URLs: paste one row per URL and device (mobile and desktop are rated separately). Enter LCP in seconds, INP in milliseconds, CLS as a decimal. Status columns fill themselves.",
        "2. Use field data (CrUX / Search Console / PageSpeed 'real users' section) when you have it. Mark lab-only numbers as 'Lab' in Source: lab data has no INP.",
        "3. Templates: type your template names (Home, Product, Blog post...) in column A. The sheet shows the worst value per template and which metric to fix first.",
        "4. Fix Log: record each fix with the recipe code from the playbook (L1-L7, N1-N5, C1-C5) and the before and after values.",
        "5. Grey italic rows are examples: delete them before you start.",
        "",
        "## Thresholds (75th percentile of real visits)",
        "LCP: good <= 2.5 s, poor > 4 s.   INP: good <= 200 ms, poor > 500 ms.   CLS: good <= 0.1, poor > 0.25.",
        "",
        "## Bulk data",
        "To fill the URLs sheet for many pages at once, export results from any bulk PageSpeed tool (for example lktools/bulk-pagespeed-checker on Apify) and paste the matching columns.",
    ], first=True)

    ws = wb.create_sheet("URLs")
    headers = ["URL", "Template", "Device", "LCP (s)", "INP (ms)", "CLS", "TTFB (s)", "Source", "Date",
               "LCP status", "INP status", "CLS status", "Overall"]
    header_row(ws, 1, headers, [48, 16, 10, 9, 9, 8, 9, 9, 12, 17, 17, 17, 14])
    examples = [
        ("https://www.example.com/", "Home", "Mobile", 3.1, 180, 0.02, 0.6, "Field"),
        ("https://www.example.com/products/blue-mug/", "Product", "Mobile", 2.2, 340, 0.18, 0.5, "Field"),
        ("https://www.example.com/blog/how-to-brew/", "Blog post", "Mobile", 1.9, 120, 0.04, 0.4, "Field"),
    ]
    for r in range(2, rows + 2):
        if r - 2 < len(examples):
            for j, v in enumerate(examples[r - 2], start=1):
                c = ws.cell(row=r, column=j, value=v)
                c.font = EXAMPLE_FONT
        ws.cell(row=r, column=10, value=f'=IF(D{r}="","",IF(D{r}<=2.5,"Good",IF(D{r}<=4,"Needs improvement","Poor")))')
        ws.cell(row=r, column=11, value=f'=IF(E{r}="","",IF(E{r}<=200,"Good",IF(E{r}<=500,"Needs improvement","Poor")))')
        ws.cell(row=r, column=12, value=f'=IF(F{r}="","",IF(F{r}<=0.1,"Good",IF(F{r}<=0.25,"Needs improvement","Poor")))')
        ws.cell(row=r, column=13, value=(f'=IF(A{r}="","",IF(OR(J{r}="Poor",K{r}="Poor",L{r}="Poor"),"Poor",'
                                         f'IF(OR(J{r}="Needs improvement",K{r}="Needs improvement",L{r}="Needs improvement"),"Needs improvement",'
                                         f'IF(AND(J{r}="Good",K{r}="Good",L{r}="Good"),"Good","Incomplete"))))'))
        ws.cell(row=r, column=9).number_format = "yyyy-mm-dd"
    for col, fmt in (("D", "0.0"), ("E", "0"), ("F", "0.00"), ("G", "0.00")):
        for r in range(2, rows + 2):
            ws[f"{col}{r}"].number_format = fmt
    dv_dev = DataValidation(type="list", formula1='"Mobile,Desktop"', allow_blank=True)
    dv_src = DataValidation(type="list", formula1='"Field,Lab"', allow_blank=True)
    ws.add_data_validation(dv_dev); ws.add_data_validation(dv_src)
    dv_dev.add(f"C2:C{rows+1}"); dv_src.add(f"H2:H{rows+1}")
    status_colours(ws, f"J2:M{rows+1}")
    ws.freeze_panes = "B2"
    ws.auto_filter.ref = f"A1:M{rows+1}"

    t = wb.create_sheet("Templates")
    header_row(t, 1, ["Template", "URLs", "Worst LCP (s)", "Worst INP (ms)", "Worst CLS", "LCP", "INP", "CLS", "Fix first"],
               [22, 8, 13, 14, 11, 17, 17, 17, 16])
    U = f"URLs!$B$2:$B${rows+1}"
    for i, name in enumerate(["Home", "Product", "Blog post"] + [""] * 17, start=2):
        c = t.cell(row=i, column=1, value=name or None)
        if name:
            c.font = EXAMPLE_FONT
        c.fill = INPUT_FILL
        t.cell(row=i, column=2, value=f'=IF(A{i}="","",COUNTIF({U},A{i}))')
        for col, src in ((3, "D"), (4, "E"), (5, "F")):
            t.cell(row=i, column=col, value=f'=IF(OR(A{i}="",COUNTIFS({U},A{i},URLs!${src}$2:${src}${rows+1},"<>")=0),"",_xlfn.MAXIFS(URLs!${src}$2:${src}${rows+1},{U},A{i}))')
        t.cell(row=i, column=6, value=f'=IF(C{i}="","",IF(C{i}<=2.5,"Good",IF(C{i}<=4,"Needs improvement","Poor")))')
        t.cell(row=i, column=7, value=f'=IF(D{i}="","",IF(D{i}<=200,"Good",IF(D{i}<=500,"Needs improvement","Poor")))')
        t.cell(row=i, column=8, value=f'=IF(E{i}="","",IF(E{i}<=0.1,"Good",IF(E{i}<=0.25,"Needs improvement","Poor")))')
        # Fix first: worst rated metric, ties broken by how far over the "good" threshold it is
        t.cell(row=i, column=9, value=(
            f'=IF(A{i}="","",IF(AND(N(C{i})<=2.5,N(D{i})<=200,N(E{i})<=0.1),"All good",'
            f'IF(N(C{i})/2.5>=MAX(N(D{i})/200,N(E{i})/0.1),"LCP",IF(N(D{i})/200>=N(E{i})/0.1,"INP","CLS"))))'))
        t.cell(row=i, column=3).number_format = "0.0"
        t.cell(row=i, column=5).number_format = "0.00"
    status_colours(t, "F2:H21")
    t.cell(row=23, column=1, value="Fix first = the metric furthest above its 'good' threshold (value divided by threshold).").font = SUB_FONT

    f = wb.create_sheet("Fix Log")
    header_row(f, 1, ["Date", "Template / URL", "Metric", "Problem found", "Fix applied", "Recipe", "Before", "After", "Change", "Verified in field data?"],
               [12, 30, 9, 40, 40, 9, 10, 10, 10, 14])
    ex = ["2027-01-05", "Product", "CLS", "Review widget inserted above description", "Reserved 320px min-height for widget", "C2", 0.18, 0.03]
    for j, v in enumerate(ex, start=1):
        f.cell(row=2, column=j, value=v).font = EXAMPLE_FONT
    for r in range(2, 202):
        f.cell(row=r, column=9, value=f'=IF(OR(G{r}="",H{r}=""),"",(H{r}-G{r})/G{r})').number_format = "0%"
        for col in range(1, 11):
            f.cell(row=r, column=col).alignment = WRAP_TOP
    dv_m = DataValidation(type="list", formula1='"LCP,INP,CLS,TTFB"', allow_blank=True)
    dv_v = DataValidation(type="list", formula1='"Yes,No,Waiting"', allow_blank=True)
    f.add_data_validation(dv_m); f.add_data_validation(dv_v)
    dv_m.add("C2:C201"); dv_v.add("J2:J201")
    status_colours(f, "J2:J201", good=("Yes",), warn=("Waiting",), bad=("No",))
    f.freeze_panes = "A2"
    wb.save(path)


# --------------------------------------------------------------------------
# Pack 3: Schema planner
# --------------------------------------------------------------------------
def build_schema_workbook(path):
    wb = Workbook()
    notes_sheet(wb, "Start here", "Schema Markup Planner", [
        "Plan which structured data goes on which page type, track the rollout, and avoid retired rich result types.",
        "",
        "## Sheets",
        "Planner: recommended schema per page type, with the template numbers from the json-ld folder.",
        "Templates: index of all 17 templates with where to use them and notes.",
        "Rollout: one row per template on your site. Track how it is implemented and whether it validates.",
        "Retired types: rich result types Google has removed or restricted. Check Google's Search Gallery for the latest list.",
    ], first=True)

    p = wb.create_sheet("Planner")
    header_row(p, 1, ["Page type", "Recommended schema", "Template files", "What it can earn", "Your example URL", "Currently has", "Status"],
               [28, 40, 16, 40, 40, 24, 14])
    for i, row in enumerate(schema_templates.PLANNER, start=2):
        for j, v in enumerate(row, start=1):
            p.cell(row=i, column=j, value=v).alignment = WRAP_TOP
        for col in (5, 6, 7):
            p.cell(row=i, column=col).fill = INPUT_FILL
    last = len(schema_templates.PLANNER) + 1
    dv = DataValidation(type="list", formula1='"To do,In progress,Done,Not needed"', allow_blank=True)
    p.add_data_validation(dv); dv.add(f"G2:G{last}")
    status_colours(p, f"G2:G{last}")
    p.freeze_panes = "B2"

    t = wb.create_sheet("Templates")
    header_row(t, 1, ["File", "Type", "Use on", "Google feature", "Notes"], [28, 30, 40, 40, 70])
    for i, (fname, (ttl, use, feat, notes, _)) in enumerate(schema_templates.TEMPLATES.items(), start=2):
        for j, v in enumerate([fname + ".json", ttl, use, feat, notes], start=1):
            t.cell(row=i, column=j, value=v).alignment = WRAP_TOP

    r = wb.create_sheet("Rollout")
    header_row(r, 1, ["Site template", "Example URL", "Schema type(s)", "Implemented via", "Validated", "Errors", "Warnings",
                      "Search Console report", "Last checked", "Notes"],
               [20, 40, 26, 18, 13, 8, 9, 22, 12, 40])
    dv1 = DataValidation(type="list", formula1='"Hard-coded template,CMS plugin,Theme,Tag Manager,Not yet"', allow_blank=True)
    dv2 = DataValidation(type="list", formula1='"Valid,Warnings,Errors,Not tested"', allow_blank=True)
    r.add_data_validation(dv1); r.add_data_validation(dv2)
    dv1.add("D2:D101"); dv2.add("E2:E101")
    status_colours(r, "E2:E101")
    ex = ["Product", "https://www.example.com/products/blue-mug/", "Product, BreadcrumbList", "Theme", "Warnings", 0, 2, "Merchant listings", "2027-01-05", "Missing shipping details"]
    for j, v in enumerate(ex, start=1):
        r.cell(row=2, column=j, value=v).font = EXAMPLE_FONT
    r.freeze_panes = "A2"

    x = wb.create_sheet("Retired types")
    header_row(x, 1, ["Type / feature", "What changed", "When"], [50, 60, 26])
    for i, row in enumerate(schema_templates.RETIRED, start=2):
        for j, v in enumerate(row, start=1):
            x.cell(row=i, column=j, value=v).alignment = WRAP_TOP
    x.cell(row=len(schema_templates.RETIRED) + 3, column=1,
           value="Source: Google Search Central blog and documentation, up to December 2026. Check the Search Gallery before relying on any type.").font = SUB_FONT
    wb.save(path)


# --------------------------------------------------------------------------
# Pack 4: Migration workbook
# --------------------------------------------------------------------------
def build_migration_workbook(path, rows=3000):
    wb = Workbook()
    notes_sheet(wb, "Start here", "Site Migration Workbook", [
        "Map every old URL to its new home, catch redirect problems before launch, generate redirect rules and monitor recovery.",
        "",
        "## How to use",
        "1. URL Mapping: paste every old URL into column A (crawl + sitemaps + Search Console + analytics + backlinks, deduplicated).",
        "2. Add clicks (last 12 months) and linking domains where you have them. Priority fills itself: Critical = 10+ clicks or any linking domain.",
        "3. Fill New URL and Redirect type (blank means 301). Use 410 for retired pages with no equivalent.",
        "4. Fix every flag in the Check column until all rows say OK.",
        "5. Redirect Rules: copy the column for your server (Apache, Nginx, Netlify / Cloudflare Pages). For thousands of rows, or to flatten chains automatically, use validate_redirects.py.",
        "6. Checklist: follow the five phases. Monitoring: log weekly numbers after launch.",
        "",
        "## Tips",
        "Use paths (/blog/post/) for same-domain moves. For domain moves put the full new URL in New URL; Old URL can be a path or a full URL.",
        f"Formulas are filled for {rows} rows. For more, copy the last row down, or use the script.",
        "Grey italic rows are examples: delete them before you start.",
    ], first=True)

    m = wb.create_sheet("URL Mapping")
    header_row(m, 1, ["Old URL", "Clicks (12 mo)", "Linking domains", "Priority", "New URL", "Redirect type", "Check",
                      "Mapped by", "QA staging", "QA live", "Notes"],
               [50, 12, 12, 11, 50, 12, 13, 12, 12, 12, 30])
    examples = [
        ("/services/web-design/", 420, 6, "/web-design/", "301"),
        ("/old-blog/seo-tips-2019/", 35, 2, "/blog/seo-tips/", "301"),
        ("/blog/seo-tips-2021/", 12, 0, "/old-blog/seo-tips-2019/", "301"),
        ("/promo-summer-2020/", 0, 0, "", "410"),
    ]
    A = f"$A$2:$A${rows+1}"
    for r in range(2, rows + 2):
        if r - 2 < len(examples):
            old, clicks, links, new, typ = examples[r - 2]
            for col, v in ((1, old), (2, clicks), (3, links), (5, new), (6, typ)):
                m.cell(row=r, column=col, value=v or None).font = EXAMPLE_FONT
        m.cell(row=r, column=4, value=f'=IF(A{r}="","",IF(OR(N(B{r})>=10,N(C{r})>=1),"Critical","Standard"))')
        m.cell(row=r, column=7, value=(
            f'=IF(A{r}="","",IF(COUNTIF({A},A{r})>1,"DUPLICATE",IF(AND(E{r}="",F{r}<>"410"),"NO TARGET",'
            f'IF(F{r}="410","OK",IF(E{r}=A{r},"SELF",IF(COUNTIF({A},E{r})>0,"CHAIN","OK"))))))'))
    dv_t = DataValidation(type="list", formula1='"301,308,302,307,410"', allow_blank=True)
    dv_q = DataValidation(type="list", formula1='"To do,Pass,Fail"', allow_blank=True)
    m.add_data_validation(dv_t); m.add_data_validation(dv_q)
    dv_t.add(f"F2:F{rows+1}"); dv_q.add(f"I2:J{rows+1}")
    status_colours(m, f"G2:G{rows+1}", good=("OK",), warn=("CHAIN",), bad=("DUPLICATE", "NO TARGET", "SELF"))
    status_colours(m, f"I2:J{rows+1}", good=("Pass",), warn=("To do",), bad=("Fail",))
    m.conditional_formatting.add(f"D2:D{rows+1}", CellIsRule(operator="equal", formula=['"Critical"'], font=Font(bold=True, color=RED_FG)))
    m.freeze_panes = "B2"
    m.auto_filter.ref = f"A1:K{rows+1}"

    rr = wb.create_sheet("Redirect Rules")
    header_row(rr, 1, ["Apache (.htaccess)", "Nginx (server block)", "Netlify / Cloudflare Pages (_redirects)"], [70, 70, 60])
    for r in range(2, rows + 2):
        src = f"'URL Mapping'!A{r}"
        new = f"'URL Mapping'!E{r}"
        typ = f"IF('URL Mapping'!F{r}=\"\",\"301\",'URL Mapping'!F{r})"
        src_path = f'IF(LEFT({src},4)="http",IFERROR(MID({src},FIND("/",{src},9),2000),"/"),{src})'
        skip = f'OR({src}="",\'URL Mapping\'!G{r}="DUPLICATE",\'URL Mapping\'!G{r}="SELF",\'URL Mapping\'!G{r}="NO TARGET",ISNUMBER(FIND("?",{src})))'
        rr.cell(row=r, column=1, value=f'=IF({skip},"",IF({typ}="410","Redirect gone "&{src_path},"Redirect "&{typ}&" "&{src_path}&" "&{new}))')
        rr.cell(row=r, column=2, value=f'=IF({skip},"",IF({typ}="410","location = "&{src_path}&" {{ return 410; }}","location = "&{src_path}&" {{ return "&{typ}&" "&{new}&"; }}"))')
        rr.cell(row=r, column=3, value=f'=IF(OR({skip},{typ}="410"),"",{src_path}&" "&{new}&" "&{typ})')
    rr.freeze_panes = "A2"
    note = rr.cell(row=1, column=4, value="Rows with DUPLICATE, SELF or NO TARGET flags and URLs with ?query strings are skipped. Fix CHAIN rows first or use validate_redirects.py to flatten them.")
    note.alignment = WRAP_TOP
    rr.column_dimensions["D"].width = 50

    c = wb.create_sheet("Checklist")
    header_row(c, 1, ["Phase", "Task", "Why / detail", "Owner", "Priority", "Status", "Done on", "Notes"],
               [24, 60, 60, 16, 10, 12, 12, 30])
    for i, (phase, task, why, owner, prio) in enumerate(migration_checks.CHECKS, start=2):
        for j, v in enumerate([phase, task, why, owner, prio, "To do"], start=1):
            cell = c.cell(row=i, column=j, value=v)
            cell.alignment = WRAP_TOP
            cell.border = BOX
        c.cell(row=i, column=6).fill = INPUT_FILL
    lastc = len(migration_checks.CHECKS) + 1
    dv = DataValidation(type="list", formula1='"To do,In progress,Done,N/A,Blocked"', allow_blank=True)
    c.add_data_validation(dv); dv.add(f"F2:F{lastc}")
    status_colours(c, f"F2:F{lastc}")
    c.freeze_panes = "C2"
    c.auto_filter.ref = f"A1:H{lastc}"

    mo = wb.create_sheet("Monitoring")
    header_row(mo, 1, ["Week", "Week starting", "Organic clicks", "Baseline clicks (same week before)", "vs baseline",
                       "Indexed pages (GSC)", "404s (GSC)", "Old URLs not redirecting", "Organic conversions", "Notes"],
               [8, 14, 14, 18, 12, 14, 11, 14, 14, 40])
    for w in range(1, 27):
        r = w + 1
        mo.cell(row=r, column=1, value=f"{'Pre' if w == 1 else 'W' + str(w - 1)}")
        mo.cell(row=r, column=5, value=f'=IF(OR(C{r}="",N(D{r})=0),"",C{r}/D{r}-1)').number_format = "+0%;-0%;0%"
        mo.cell(row=r, column=2).number_format = "yyyy-mm-dd"
    mo.conditional_formatting.add("E2:E27", CellIsRule(operator="lessThan", formula=["-0.2"], fill=fill(RED_BG), font=Font(color=RED_FG, bold=True)))
    mo.conditional_formatting.add("E2:E27", CellIsRule(operator="greaterThanOrEqual", formula=["-0.05"], fill=fill(GREEN_BG), font=Font(color=GREEN_FG)))
    mo.freeze_panes = "A2"
    wb.save(path)
    return len(migration_checks.CHECKS)
