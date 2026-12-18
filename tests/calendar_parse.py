"""Own calendar: parsers and the Eastern-to-UTC rule, on fixed samples (no network)."""
import importlib.util
import json
from datetime import date
from pathlib import Path

spec = importlib.util.spec_from_file_location("uc", Path(__file__).resolve().parent.parent / "scripts" / "update_calendar.py")
uc = importlib.util.module_from_spec(spec); spec.loader.exec_module(uc)

assert uc.eastern_to_utc(date(2026, 12, 18), 8, 30).isoformat() == "2026-12-18T13:30:00+00:00"   # winter, UTC-5
assert uc.eastern_to_utc(date(2026, 7, 1), 14, 0).isoformat() == "2026-07-01T18:00:00+00:00"     # summer, UTC-4
assert uc.eastern_to_utc(date(2026, 3, 8), 8, 30).hour == 12 and uc.eastern_to_utc(date(2026, 3, 7), 8, 30).hour == 13
assert uc.clock("2:30 p.m.") == (14, 30) and uc.clock("12:00 AM") == (0, 0) and uc.clock("10:00 AM") == (10, 0) and uc.clock("") is None

fed = uc.parse_fed(json.dumps({"events": [
    {"title": "FOMC Press Conference", "time": "2:30 p.m.", "month": "2026-12", "days": "9", "type": "FOMC"},
    {"title": "FOMC Meeting", "time": "", "month": "2026-12", "days": "8-9", "type": "FOMC"},
    {"description": "&lt;p&gt;x&lt;/p&gt;", "title": "Holiday", "month": "2026-12", "days": "25", "type": "Other"},
    {"title": "G.17 - Industrial Production and Capacity Utilization", "time": "9:15 a.m.", "month": "2026-12", "days": "16", "type": "Stat"},
    {"title": "bad", "month": "x", "days": "1", "type": "Stat"}]}))
assert [(e["day"], e["utc"], e["key"]) for e in fed] == [("2026-12-09", "2026-12-09T19:30Z", True), ("2026-12-09", None, True), ("2026-12-16", "2026-12-16T14:15Z", True)], fed

bea = uc.parse_bea('<caption>Year 2026</caption><tr><td><div class="release-date">December 23</div> <small class="text-muted">8:30 AM</small></td><td>N</td>'
                   '<td class="release-title views-field">GDP (Third Estimate), 3rd Quarter 2026 </td></tr><tr><td><div class="release-date">Smarch 1</div></td><td class="release-title">x</td></tr>')
assert bea == [{"day": "2026-12-23", "utc": "2026-12-23T13:30Z", "title": "GDP (Third Estimate), 3rd Quarter 2026", "src": "BEA", "kind": "Statistică", "key": True, "url": "https://www.bea.gov/news/schedule"}], bea

cen = uc.parse_census('<tr><td><a href="/x">Construction Spending</a></td><td sorttable_customkey="1">January 4, 2027</td><td>10:00 AM</td><td>November 2026</td></tr><tr><th>Indicator</th></tr>')
assert [(e["day"], e["utc"], e["title"], e["key"]) for e in cen] == [("2027-01-04", "2027-01-04T15:00Z", "Construction Spending · November 2026", False)], cen

fomc = uc.parse_fomc('<div><h4><a id="1">2026 FOMC Meetings</a></h4><div class="row fomc-meeting"><div class="fomc-meeting__month col"><strong>December</strong></div> <div class="fomc-meeting__date col">8-9*</div></div></div>'
                     '<h4><a id="2">2027 FOMC Meetings</a></h4><div class="fomc-meeting__month a"><strong>January</strong></div><div class="fomc-meeting__date b">26-27</div>'
                     '<div class="fomc-meeting__month a"><strong>Apr/May</strong></div><div class="fomc-meeting__date b">30-1</div>'
                     '<div class="fomc-meeting__month a"><strong>March</strong></div><div class="fomc-meeting__date b">3 (unscheduled)</div>')
assert [(e["day"], e["utc"], e["title"], e["key"]) for e in fomc] == [("2026-12-09", "2026-12-09T19:00Z", "FOMC Meeting · with Summary of Economic Projections", True),
    ("2027-01-27", "2027-01-27T19:00Z", "FOMC Meeting", True), ("2027-05-01", "2027-05-01T18:00Z", "FOMC Meeting", True)], fomc
assert len([e for e in uc.window(fed + fomc, date(2026, 12, 8)) if e["title"].startswith("FOMC Meeting") and e["day"] == "2026-12-09"]) == 1   # the same meeting from two Fed sources shows once

w = uc.window(fed + fed + bea + cen, date(2026, 12, 18))
assert [e["day"] for e in w] == ["2026-12-16", "2026-12-23", "2027-01-04"], w   # older than 2 days dropped, duplicates removed, sorted
print("calendar parsers ok")
