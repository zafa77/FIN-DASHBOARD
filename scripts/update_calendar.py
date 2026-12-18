#!/usr/bin/env python3
"""Own economic calendar: official US release schedules only (Federal Reserve, BEA, Census).

Writes data/calendar.json. Times are published in US Eastern time and stored in UTC.
No forecasts and no results: the sources publish schedules, not numbers. BLS (CPI, jobs) refuses
scripted requests, so those releases are absent and the page says so.
"""
import html
import json
import re
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from urllib.request import Request, urlopen

OUT = Path("data/calendar.json")
UA = "ZAFA-Dashboard/1.0 (public research page)"
PD = "Lucrare a guvernului SUA, domeniu public"
MONTHS = {m: i + 1 for i, m in enumerate("january february march april may june july august september october november december".split())}
# Releases markets watch most; matched on the official title, lower case.
KEY = ("fomc meeting", "fomc press", "fomc minutes", "fomc statement", "summary of economic projections", "beige book", "gdp", "gross domestic product", "personal income and outlays",
       "advance monthly sales for retail", "retail", "durable goods", "new residential construction", "new residential sales", "international trade in goods and services",
       "industrial production", "consumer credit", "testimony - chair", "speech - chair")


def get(url, limit=4_000_000):
    with urlopen(Request(url, headers={"User-Agent": UA}), timeout=60) as r:
        return r.read(limit).decode("utf-8-sig", "replace")


def nth_sunday(year, month, n):
    d = date(year, month, 1)
    d += timedelta(days=(6 - d.weekday()) % 7)
    return d + timedelta(days=7 * (n - 1))


def eastern_to_utc(d, hh, mm):
    """US Eastern wall time to UTC: daylight time runs from the 2nd Sunday of March to the 1st Sunday of November."""
    dst = nth_sunday(d.year, 3, 2) <= d < nth_sunday(d.year, 11, 1)
    return datetime(d.year, d.month, d.day, hh, mm, tzinfo=timezone.utc) + timedelta(hours=4 if dst else 5)


def clock(text):
    m = re.search(r"(\d{1,2})(?::(\d{2}))?\s*([ap])\.?\s*m", text or "", re.I)
    if not m:
        return None
    h = int(m.group(1)) % 12 + (12 if m.group(3).lower() == "p" else 0)
    return h, int(m.group(2) or 0)


def clean(s):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", html.unescape(s or "")))).strip()


def event(d, t, title, src, kind, url):
    title = clean(title)[:160]
    if not title:
        return None
    c = clock(t)
    when = eastern_to_utc(d, *c) if c else None
    low = title.lower()
    return {"day": d.isoformat(), "utc": when.isoformat(timespec="minutes").replace("+00:00", "Z") if when else None, "title": title, "src": src, "kind": kind,
            "key": any(k in low for k in KEY), "url": url}


def parse_fed(text):
    out = []
    for e in json.loads(text).get("events", []):
        try:
            y, m = (int(x) for x in str(e["month"]).split("-"))
            days = [int(x) for x in re.findall(r"\d+", str(e.get("days", "")))]
        except (KeyError, ValueError):
            continue
        kind = {"FOMC": "Fed", "Speeches": "Discurs", "Testimony": "Audiere", "Beige": "Fed", "Stat": "Statistică", "Board": "Fed"}.get(e.get("type"))
        if not kind or not days:
            continue
        try:
            d = date(y, m, days[-1] if e.get("type") == "FOMC" and "meeting" in str(e.get("title", "")).lower() else days[0])
        except ValueError:
            continue
        ev = event(d, e.get("time"), e.get("title"), "Federal Reserve", kind, "https://www.federalreserve.gov/newsevents/calendar.htm")
        if ev:
            out.append(ev)
    return out


def parse_fomc(text):
    """Scheduled FOMC meetings from the Fed's own calendar page: the decision is published at 2:00 p.m. Eastern on the last day."""
    out = []
    for block in re.split(r"(?=<h4[^>]*>\s*(?:<a[^>]*>)?\s*\d{4} FOMC Meetings)", text):
        ym = re.match(r"<h4[^>]*>\s*(?:<a[^>]*>)?\s*(\d{4}) FOMC Meetings", block)
        if not ym:
            continue
        year = int(ym.group(1))
        for mm, dd in re.findall(r'fomc-meeting__month[^>]*>\s*<strong>([^<]+)</strong>\s*</div>\s*<div[^>]*fomc-meeting__date[^>]*>([^<]+)<', block):
            if "unscheduled" in dd.lower() or "notation" in dd.lower():
                continue
            month = mm.strip().split("/")[-1].lower()
            month = next((k for k in MONTHS if k.startswith(month[:3])), None)
            days = re.findall(r"\d{1,2}", dd)
            if not month or not days:
                continue
            try:
                d = date(year, MONTHS[month], int(days[-1]))
            except ValueError:
                continue
            ev = event(d, "2:00 p.m.", "FOMC Meeting" + (" · with Summary of Economic Projections" if "*" in dd else ""), "Federal Reserve", "Fed",
                       "https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm")
            if ev:
                out.append(ev)
    return out


def parse_bea(text):
    out, year = [], None
    for m in re.finditer(r"<tr[^>]*>([\s\S]*?)</tr>|Year(?:\s|&nbsp;)+(\d{4})", text):
        if m.group(2):
            year = int(m.group(2)); continue
        row = m.group(1)
        ym = re.search(r"Year(?:\s|&nbsp;)+(\d{4})", row)
        if ym:
            year = int(ym.group(1))
        dm = re.search(r'class="release-date">\s*([A-Za-z]+)\s+(\d{1,2})', row)
        tm = re.search(r"<small[^>]*>([^<]*)</small>", row)
        ti = re.search(r'class="release-title[^"]*"[^>]*>([\s\S]*?)</td>', row)
        if not (year and dm and ti and dm.group(1).lower() in MONTHS):
            continue
        try:
            d = date(year, MONTHS[dm.group(1).lower()], int(dm.group(2)))
        except ValueError:
            continue
        ev = event(d, tm.group(1) if tm else "", ti.group(1), "BEA", "Statistică", "https://www.bea.gov/news/schedule")
        if ev:
            out.append(ev)
    return out


def parse_census(text):
    out = []
    for row in re.findall(r"<tr[^>]*>([\s\S]*?)</tr>", text):
        td = re.findall(r"<td[^>]*>([\s\S]*?)</td>", row)
        if len(td) < 3:
            continue
        dm = re.match(r"\s*([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})", clean(td[1]))
        if not dm or dm.group(1).lower() not in MONTHS:
            continue
        try:
            d = date(int(dm.group(3)), MONTHS[dm.group(1).lower()], int(dm.group(2)))
        except ValueError:
            continue
        period = clean(td[3]) if len(td) > 3 else ""
        ev = event(d, clean(td[2]), clean(td[0]) + (" · " + period if period else ""), "Census Bureau", "Statistică", "https://www.census.gov/economic-indicators/calendar-listview.html")
        if ev:
            out.append(ev)
    return out


SOURCES = (("fed", "Federal Reserve", "https://www.federalreserve.gov/json/calendar.json", parse_fed),
           ("fomc", "Federal Reserve, FOMC calendar", "https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm", parse_fomc),
           ("bea", "Bureau of Economic Analysis", "https://www.bea.gov/news/schedule", parse_bea),
           ("census", "U.S. Census Bureau", "https://www.census.gov/economic-indicators/calendar-listview.html", parse_census))


def window(events, today, back=2, ahead=60):
    lo, hi = (today - timedelta(days=back)).isoformat(), (today + timedelta(days=ahead)).isoformat()
    seen, out = set(), []
    for e in sorted(events, key=lambda e: (e["day"], e["utc"] or "", e["title"])):
        k = (e["day"], "fomc meeting" if e["title"].lower().startswith("fomc meeting") else e["title"].lower())
        if lo <= e["day"] <= hi and k not in seen:
            seen.add(k); out.append(e)
    return out


def main():
    today = datetime.now(timezone.utc).date()
    try:
        old = json.loads(OUT.read_text(encoding="utf-8"))
    except Exception:
        old = {}
    out = {"version": 1, "checkedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"), "licence": PD, "sources": {}, "errors": {}, "events": [],
           "missing": "BLS (inflația CPI, locurile de muncă) refuză cererile automate; aceste publicări nu apar aici."}
    events = []
    for key, name, url, parse in SOURCES:
        try:
            got = parse(get(url))
            if not got:
                raise ValueError("no events parsed")
            events += got
            out["sources"][key] = {"name": name, "url": url, "events": len(got)}
        except Exception as e:  # keep that source's last good events, say so
            out["errors"][key] = f"{type(e).__name__}: {str(e)[:160]}"
            events += [x for x in old.get("events", []) if x.get("src") == {"fed": "Federal Reserve", "fomc": "Federal Reserve", "bea": "BEA", "census": "Census Bureau"}[key]]
    out["events"] = window(events, today)
    if not out["events"]:
        print("no events; keeping previous file", out["errors"]); sys.exit(1)
    out["asOf"] = out["checkedAt"][:10]
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(len(out["events"]), "events", {k: v["events"] for k, v in out["sources"].items()}, "errors:", out["errors"])


if __name__ == "__main__":
    main()
