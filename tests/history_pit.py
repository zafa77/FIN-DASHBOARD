"""History archive: append-only merge, file round trip, CFTC series, and no look-ahead in zafa_data."""
import importlib.util, json, pathlib, sys, tempfile
from datetime import date

root = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root / "scripts"))
sp = importlib.util.spec_from_file_location("hist", root / "scripts" / "update_history.py")
h = importlib.util.module_from_spec(sp); sp.loader.exec_module(h)

today = date(2026, 12, 20)
# backfill: estimated release = date + lag, capped at today
rows = h.merge_first_seen([], {"2026-12-16": 4.0, "2026-12-19": 4.1}, 1, today)
assert sorted(rows) == [("2026-12-16", 4.0, "2026-12-17"), ("2026-12-19", 4.1, "2026-12-20")], rows
# same value again: nothing appended; a changed value: new row stamped today; old row kept
again = h.merge_first_seen(rows, {"2026-12-16": 4.0}, 1, date(2026, 12, 22))
assert sorted(again) == sorted(rows), again
rev = h.merge_first_seen(rows, {"2026-12-16": 4.05}, 1, date(2026, 12, 22))
assert ("2026-12-16", 4.0, "2026-12-17") in rev and ("2026-12-16", 4.05, "2026-12-22") in rev, rev
# CSV round trip, sorted and stable
with tempfile.TemporaryDirectory() as tmp:
    p = pathlib.Path(tmp) / "x.csv"
    assert h.write_rows(p, rev) == 3
    assert sorted(h.read_rows(p)) == sorted(rev)
    first = p.read_text()
    h.write_rows(p, list(reversed(rev)))
    assert p.read_text() == first
# CFTC: net and % of open interest, outside the 2015..today window dropped
net, pct = h.cot_series({"2026-12-15": {"oi": 200, "sl": 70, "ss": 20, "ol": 0, "os": 0},
                         "2014-12-30": {"oi": 100, "sl": 1, "ss": 0, "ol": 0, "os": 0}})
assert net == {"2026-12-15": 50.0} and pct == {"2026-12-15": 25.0}, (net, pct)
print("history archive ok")

try:
    import pandas as pd
except ImportError:
    print("pandas missing: zafa_data checks skipped")
    sys.exit(0)

sys.path.insert(0, str(root / "research"))
import zafa_data as zd

with tempfile.TemporaryDirectory() as tmp:
    base = tmp + "/"
    # CPI-like monthly series: Jan 2020 first printed 100 (known 2020-02-12), revised to 101 (known 2020-03-11)
    (pathlib.Path(tmp) / "cpi.csv").write_text(
        "date,value,known_from\n"
        "2019-01-01,98,2019-02-13\n"
        "2019-02-01,99,2019-03-12\n"
        "2020-01-01,100,2020-02-12\n"
        "2020-01-01,101,2020-03-11\n"
        "2020-02-01,102,2020-03-11\n")
    (pathlib.Path(tmp) / "catalog.json").write_text(json.dumps({"series": [{"id": "cpi", "rows": 5}]}))
    assert list(zd.catalog(base).index) == ["cpi"]
    assert len(zd.vintages("cpi", base)) == 5
    # snapshot before the revision sees the first print; after it, the revised value
    s = zd.snapshot("cpi", "2020-03-01", base=base)
    assert s[pd.Timestamp("2020-01-01")] == 100 and pd.Timestamp("2020-02-01") not in s.index, s
    s = zd.snapshot("cpi", "2020-03-20", base=base)
    assert s[pd.Timestamp("2020-01-01")] == 101 and s[pd.Timestamp("2020-02-01")] == 102, s
    # default delay: a value released on D is usable from D+1 00:00 UTC, never on D itself
    t = pd.DatetimeIndex(["2020-02-12 23:59", "2020-02-13 00:00", "2020-03-11 12:00", "2020-03-12 00:00"], tz="UTC")
    p = zd.pit("cpi", t, base=base)
    assert p["value"].iloc[0] == 99 and p["value"].iloc[1] == 100, p
    assert p["value"].iloc[2] == 100 and p["value"].iloc[3] == 102, p
    assert p["obs_date"].iloc[3] == pd.Timestamp("2020-02-01"), p
    # explicit release-time delay for intraday use
    p = zd.pit("cpi", pd.DatetimeIndex(["2020-02-12 13:29", "2020-02-12 13:30"], tz="UTC"), delay="13h30min", base=base)
    assert p["value"].iloc[0] == 99 and p["value"].iloc[1] == 100, p
    # year-on-year uses the year-ago value known at that time
    y = zd.pit("cpi", pd.DatetimeIndex(["2020-02-14", "2020-03-13"], tz="UTC"), transform="yoy", base=base)
    assert abs(y["value"].iloc[0] - (100 / 98 - 1) * 100) < 1e-9, y
    assert abs(y["value"].iloc[1] - (102 / 99 - 1) * 100) < 1e-9, y
    # input order kept; naive timestamps refused
    u = pd.DatetimeIndex(["2020-03-13", "2020-02-14"], tz="UTC")
    assert list(zd.pit("cpi", u, base=base)["value"]) == [102, 100]
    try:
        zd.pit("cpi", pd.DatetimeIndex(["2020-03-13"]), base=base); raise AssertionError("naive accepted")
    except ValueError:
        pass
    f = zd.features(["cpi"], u, base=base)
    assert list(f.columns) == ["cpi"] and list(f["cpi"]) == [102, 100]
print("zafa_data point-in-time ok")

# MT5 server time (New York + 7 h) to UTC: 09:30 NY is 14:30 UTC in winter, 13:30 UTC in summer
import calendar
from datetime import datetime as _dt
w = calendar.timegm(_dt(2026, 1, 15, 16, 30).timetuple())   # server 16:30 = NY 09:30 (EST)
s = calendar.timegm(_dt(2026, 7, 15, 16, 30).timetuple())   # server 16:30 = NY 09:30 (EDT)
u = zd.mt5_time_to_utc([w, s])
assert str(u[0]) == "2026-01-15 14:30:00+00:00" and str(u[1]) == "2026-07-15 13:30:00+00:00", u
print("mt5 time ok")
