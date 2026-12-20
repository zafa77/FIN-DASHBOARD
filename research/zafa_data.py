"""zafa_data: point-in-time access to the FIN-DASHBOARD history archive (data/history/).

Copy this single file next to your strategy code. It needs pandas.

    import zafa_data as zd
    zd.catalog()                                   # every series: id, label, frequency, rows...
    zd.vintages("us_cpi")                          # every published value, with known_from
    zd.snapshot("us_cpi", "2020-04-01")            # the whole series as it was known then
    zd.pit("us_cpi", bars.index, transform="yoy")  # last known value at each bar, no look-ahead

A row with known_from = D becomes usable at D 00:00 UTC + delay. The default delay of one
day is conservative: most releases happen during the US day (08:30 ET for CPI and
payrolls), so the value is used from the next UTC midnight. For intraday work set the
delay to the real release time, e.g. delay="13h30min" for an 08:30 ET release in winter
(12h30min in US summer time).

Data source: the published site by default; set ZAFA_DATA_URL or pass base= to read a
local clone (for example base="C:/code/FIN-DASHBOARD/data/history").
"""
import bisect
import functools
import json
import os
from urllib.request import urlopen

import pandas as pd

DEFAULT_BASE = "https://zafa77.github.io/FIN-DASHBOARD/data/history/"
TRANSFORMS = ("level", "diff", "pct", "yoy")


def _base(base):
    b = base or os.environ.get("ZAFA_DATA_URL") or DEFAULT_BASE
    return b if b.endswith(("/", "\\")) else b + "/"


def _is_url(b):
    return b.startswith(("http://", "https://"))


@functools.lru_cache(maxsize=None)
def _catalog_json(base):
    if _is_url(base):
        with urlopen(base + "catalog.json", timeout=60) as res:
            return json.loads(res.read().decode("utf-8"))
    with open(base + "catalog.json", encoding="utf-8") as f:
        return json.load(f)


@functools.lru_cache(maxsize=None)
def _read(series, base):
    df = pd.read_csv(base + series + ".csv", dtype={"date": str, "known_from": str})
    df["date"] = pd.to_datetime(df["date"])
    df["known_from"] = pd.to_datetime(df["known_from"], utc=True)
    return df.sort_values(["date", "known_from"]).reset_index(drop=True)


def catalog(base=None):
    """DataFrame of the available series (id, label, source, frequency, unit, rows, first, last...)."""
    return pd.DataFrame(_catalog_json(_base(base))["series"]).set_index("id")


def vintages(series, base=None):
    """Every archived row: date, value, known_from (UTC). Revisions appear as extra rows."""
    return _read(series, _base(base)).copy()


def _cutoff(as_of, delay):
    t = pd.Timestamp(as_of)
    t = t.tz_localize("UTC") if t.tzinfo is None else t.tz_convert("UTC")
    return t - pd.Timedelta(delay)


def snapshot(series, as_of, delay="1D", base=None):
    """The series as it was known at as_of: one value per observation date (latest vintage)."""
    v = vintages(series, base)
    v = v[v["known_from"] <= _cutoff(as_of, delay)]
    return v.groupby("date")["value"].last().rename(series)


def _apply(keys, snap, transform):
    """Value of the transform on the newest observation of a snapshot."""
    d = keys[-1]
    x = snap[d]
    if transform == "level":
        return d, x
    if transform in ("diff", "pct"):
        if len(keys) < 2:
            return d, None
        p = snap[keys[-2]]
        if transform == "diff":
            return d, x - p
        return d, (x / p - 1) * 100 if p else None
    target = d - pd.DateOffset(years=1)
    i = bisect.bisect_right(keys, target) - 1
    if i < 0 or (target - keys[i]).days > 7:
        return d, None
    p = snap[keys[i]]
    return d, (x / p - 1) * 100 if p else None


def events(series, transform="level", delay="1D", base=None):
    """When the newest known value (after transform) changed: available_at, obs_date, value.

    Each transform is computed on the snapshot known at that moment, so a year-on-year
    change uses the year-ago value as it was published then, not as revised later.
    """
    if transform not in TRANSFORMS:
        raise ValueError(f"transform must be one of {TRANSFORMS}")
    v = vintages(series, base)
    v["available_at"] = v["known_from"] + pd.Timedelta(delay)
    snap, keys, out = {}, [], []
    for at, grp in v.groupby("available_at", sort=True):
        for d, x in zip(grp["date"], grp["value"]):
            if d not in snap:
                bisect.insort(keys, d)
            snap[d] = x
        obs, val = _apply(keys, snap, transform)
        if val is not None:
            out.append((at, obs, val))
    ev = pd.DataFrame(out, columns=["available_at", "obs_date", "value"])
    same = (ev["obs_date"] == ev["obs_date"].shift()) & (ev["value"] == ev["value"].shift())
    return ev[~same].reset_index(drop=True)


def pit(series, times, transform="level", delay="1D", base=None):
    """Point-in-time feature: for each timestamp, the newest value public before it.

    times: timezone-aware DatetimeIndex (or Series) such as the open time of your bars.
    Returns a DataFrame indexed like times with the columns value and obs_date (the
    observation the value refers to; NaN before the first release).
    """
    idx = pd.DatetimeIndex(times)
    if idx.tz is None:
        raise ValueError("times must be timezone-aware (for example UTC)")
    left = pd.DataFrame({"t": idx.tz_convert("UTC"), "pos": range(len(idx))}).sort_values("t")
    ev = events(series, transform, delay, base)
    out = pd.merge_asof(left, ev, left_on="t", right_on="available_at", direction="backward")
    out = out.sort_values("pos")
    return pd.DataFrame({"value": out["value"].to_numpy(), "obs_date": out["obs_date"].to_numpy()}, index=idx)


def mt5_time_to_utc(seconds, offset_hours=7):
    """MT5 bar times (epoch seconds in server wall-clock time) to a UTC DatetimeIndex.

    Brokers such as FTMO keep the server clock at New York + 7 hours all year, so the
    stored seconds are not real UTC. Server time minus offset_hours is New York wall time,
    which is then converted to UTC with the US daylight-saving rules.
    """
    ny = pd.to_datetime(pd.Series(seconds), unit="s") - pd.Timedelta(hours=offset_hours)
    ny = ny.dt.tz_localize("America/New_York", ambiguous="NaT", nonexistent="shift_forward")
    return pd.DatetimeIndex(ny.dt.tz_convert("UTC"))


def features(series_list, times, transform="level", delay="1D", base=None):
    """Several series at once: one column per series (values only)."""
    return pd.DataFrame({s: pit(s, times, transform, delay, base)["value"] for s in series_list})
