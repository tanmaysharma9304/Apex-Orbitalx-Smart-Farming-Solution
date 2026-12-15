"""
Reader for crop reports exported by the DES crop portal (Area, Production, Yield).

The portal's "Excel" download is an HTML table saved as .xls, so Excel libraries
reject it. The real format is taken from the CONTENT, never from the file name.
A real Excel workbook is refused with a clear message, not guessed at.

    Wheat | State, District, Year | crop > season > Area (Hectare), Production
    (Tonnes), Yield (Tonne/Hectare)  ->  one row per crop x season x year, with
    the same column names as the team's prepared CSV (yield_data.PREPARED_HEADER)

Read-only, standard library only. Nothing is filled in: an empty cell stays "".
"""

from __future__ import annotations

import re
from html.parser import HTMLParser

TABLE_ID = "apyreport"          # id of the portal's report table
UNITS = {                       # exact unit texts (spaces and case ignored) -> yield_data names
    ("tonnes", "tonne/hectare"): ("tonnes", "tonnes_per_hectare"),
    ("bales", "bales/hectare"): ("bales", "bales_per_hectare"),
}
MAX_SPAN = 500                  # a larger span is damage, not a report


class ReportError(ValueError):
    """The file is not a report this module can read safely."""


def file_format(data: bytes) -> str:
    """'xls', 'xlsx', 'html' or 'unknown', from the first bytes."""
    if data.startswith(b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1"):
        return "xls"
    if data.startswith(b"PK\x03\x04"):
        return "xlsx"
    if re.match(rb"(\xef\xbb\xbf)?\s*<(!doctype html|html|table|!--)", data[:2000], re.I):
        return "html"
    return "unknown"


class _Tables(HTMLParser):
    """Cells of every report table. HTML comments (the portal leaves some) are ignored."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.tables, self._in, self._cell = [], False, None

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "table":
            if self._in:
                raise ReportError("nested tables")
            if a.get("id") == TABLE_ID:
                self._in = True
                self.tables.append([])
        elif self._in and tag == "tr":
            self._cell = None
            self.tables[-1].append([])
        elif self._in and tag in ("td", "th"):
            if not self.tables[-1]:
                raise ReportError("a cell outside a row")
            span = [a.get(k) or "1" for k in ("rowspan", "colspan")]
            if not all(re.fullmatch(r"[0-9]{1,3}", s) and 1 <= int(s) <= MAX_SPAN for s in span):
                raise ReportError("unreadable cell span")
            span = [int(s) for s in span]
            self._cell = {"text": "", "rows": span[0], "cols": span[1]}
            self.tables[-1][-1].append(self._cell)

    def handle_endtag(self, tag):
        if tag == "table":
            self._in, self._cell = False, None
        elif tag in ("td", "th", "tr"):
            self._cell = None

    def handle_data(self, data):
        if self._in and self._cell is not None:
            self._cell["text"] += data


def _grid(rows):
    """Merged cells written out, so that every row has one text per column."""
    out, pending = [], {}
    for cells in rows:
        line, queue, col = [], list(cells), 0
        while queue or col in pending:
            if col in pending:
                text, left = pending.pop(col)
                if left > 1:
                    pending[col] = (text, left - 1)
                line.append(text)
                col += 1
                continue
            c = queue.pop(0)
            text = " ".join(c["text"].split())
            for _ in range(c["cols"]):
                if col in pending:
                    raise ReportError("overlapping merged cells")
                if c["rows"] > 1:
                    pending[col] = (text, c["rows"] - 1)
                line.append(text)
                col += 1
        out.append(line)
    return out


def _unit(text, measure):
    """'Area (Hectare)' -> 'hectare'. The measure must be the expected one."""
    m = re.fullmatch(rf"{measure}\s*\((.+)\)", text, re.I)
    if not m:
        raise ReportError(f"column '{text}' is not '{measure} (unit)'")
    return m.group(1).replace(" ", "").lower()


def parse(data: bytes):
    """List of rows (dicts of text) in the prepared layout, in file order."""
    kind = file_format(data)
    if kind in ("xls", "xlsx"):
        raise ReportError(f"this is a real Excel workbook ({kind}), not a portal report: export it to the prepared CSV layout")
    if kind != "html":
        raise ReportError("not an HTML report")
    p = _Tables()
    p.feed(data.decode("utf-8-sig"))
    p.close()
    if len(p.tables) != 1:
        raise ReportError(f"expected one '{TABLE_ID}' table, found {len(p.tables)}")
    grid = _grid(p.tables[0])
    if len(grid) < 4 or len({len(r) for r in grid}) != 1:
        raise ReportError("the table is incomplete: rows have different widths")
    crops, seasons, measures, *body = grid
    if [x.lower() for x in crops[:3]] != ["state", "district", "year"] or crops[:3] != measures[:3]:
        raise ReportError("the first columns are not State, District, Year")
    if (len(crops) - 3) % 3 or len(crops) == 3:
        raise ReportError("columns are not groups of area, production and yield")

    series, seen = [], set()
    for c in range(3, len(crops), 3):
        if len(set(crops[c:c + 3])) != 1 or len(set(seasons[c:c + 3])) != 1 or not crops[c] or not seasons[c]:
            raise ReportError("crop or season is missing or split across a group")
        if (crops[c], seasons[c]) in seen:
            raise ReportError(f"{crops[c]} {seasons[c]} is listed twice")
        seen.add((crops[c], seasons[c]))
        if _unit(measures[c], "Area") != "hectare":
            raise ReportError(f"area is not in hectares: {measures[c]}")
        pair = _unit(measures[c + 1], "Production"), _unit(measures[c + 2], "Yield")
        if pair not in UNITS:
            raise ReportError(f"unknown or mismatched units: {measures[c + 1]}, {measures[c + 2]}")
        series.append((c, *UNITS[pair]))

    number = re.compile(r"\d+\. *")         # the portal numbers its places: "1. Raichur"
    rows = []
    for r in body:
        state, district = (number.sub("", x, count=1) if number.match(x) else x for x in r[:2])
        if not re.fullmatch(r"\d{4} ?- ?\d{4}", r[2]):
            raise ReportError(f"unreadable year or unexpected row: '{r[2]}'")
        for c, production_unit, yield_unit in series:
            area, production, reported = r[c:c + 3]
            if not (area or production or reported):
                continue                    # this crop and season has no entry in this year
            rows.append({"state": state, "district": district, "taluk": "", "crop": crops[c], "season": seasons[c],
                         "agricultural_year": r[2], "area_hectares": area, "production_value": production,
                         "production_unit": production_unit, "reported_yield": reported, "yield_unit": yield_unit})
    if not rows:
        raise ReportError("the report has no data rows")
    return rows


def read(path):
    with open(path, "rb") as fh:
        return parse(fh.read())
