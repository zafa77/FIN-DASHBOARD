"""Point-in-time history archive for research and backtests (data/history/).

Every series is a CSV with the columns date,value,known_from:
  date        observation date (what the value refers to)
  value       the value as published
  known_from  first UTC date the value was public (a revision adds a new row)

Kinds of series:
  alfred  revised macro data; full vintage history from ALFRED (FRED API, needs FRED_API_KEY)
  fred    unrevised FRED series (rates, balance sheet); first publication estimated as date+lag
  cboe    Cboe volatility index closes; known on the observation date
  cftc    CFTC Commitments of Traders; Tuesday positions, known_from = Friday release

For fred, cboe and cftc the file is append-only: an existing row is never rewritten.
A value that changes later is appended with known_from = the day this archive saw it.
History starts in 2015 (2013 for the alfred observations, so year-on-year changes
can be computed from January 2015).
"""
import csv
import io
import json
import math
import os
import sys
import time
import zipfile
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

sys.path.insert(0, str(Path(__file__).resolve().parent))
import update_positioning as cot  # noqa: E402  (reuses the CFTC contract list and parser)

OUT = Path("data/history")
START = date(2015, 1, 1)
ALFRED_OBS_START = "2013-01-01"
ALFRED_RT_START = "2013-01-01"
UA = {"User-Agent": "Mozilla/5.0 (compatible; ZAFA-history/1.0)", "Accept": "*/*"}
TODAY = datetime.now(timezone.utc).date()

# id, label (ro), source id, frequency, unit, lag days (fred only), note
ALFRED = [
    ("us_cpi", "CPI SUA (index, ajustat sezonier)", "CPIAUCSL", "monthly", "index 1982-84=100", "Revised; seasonal factors change every February."),
    ("us_core_cpi", "CPI de bază SUA (index)", "CPILFESL", "monthly", "index 1982-84=100", ""),
    ("us_core_pce", "PCE de bază SUA (index)", "PCEPILFE", "monthly", "index 2017=100", ""),
    ("us_unemployment", "Rata șomajului SUA", "UNRATE", "monthly", "%", ""),
    ("us_payrolls", "Locuri de muncă non-agricole SUA", "PAYEMS", "monthly", "thousands", "Revised twice, then benchmarked yearly."),
    ("us_initial_claims", "Cereri inițiale de șomaj SUA", "ICSA", "weekly", "claims", ""),
    ("us_real_gdp", "PIB real SUA", "GDPC1", "quarterly", "bn chained 2017 USD", ""),
    ("us_industrial_production", "Producția industrială SUA", "INDPRO", "monthly", "index 2017=100", ""),
    ("us_retail_sales", "Vânzări retail SUA", "RSAFS", "monthly", "mn USD", ""),
    ("us_housing_starts", "Construcții noi de locuințe SUA", "HOUST", "monthly", "thousands, SAAR", ""),
    ("us_m2", "Masa monetară M2 SUA", "M2SL", "monthly", "bn USD", ""),
]
FRED = [
    ("fed_target_upper", "Fed: limita superioară a țintei", "DFEDTARU", "daily", "%", 0, ""),
    ("fed_target_lower", "Fed: limita inferioară a țintei", "DFEDTARL", "daily", "%", 0, ""),
    ("fed_funds_effective", "Fed funds efectiv", "DFF", "daily", "%", 1, ""),
    ("sofr", "SOFR", "SOFR", "daily", "%", 1, "Starts April 2018."),
    ("ust_3m", "Randament Treasury 3 luni", "DGS3MO", "daily", "%", 1, ""),
    ("ust_2y", "Randament Treasury 2 ani", "DGS2", "daily", "%", 1, ""),
    ("ust_10y", "Randament Treasury 10 ani", "DGS10", "daily", "%", 1, ""),
    ("ust_30y", "Randament Treasury 30 ani", "DGS30", "daily", "%", 1, ""),
    ("ust_10y_2y", "Panta 10 ani - 2 ani", "T10Y2Y", "daily", "pp", 1, ""),
    ("ust_10y_3m", "Panta 10 ani - 3 luni", "T10Y3M", "daily", "pp", 1, ""),
    ("ust_10y_real", "Randament real 10 ani (TIPS)", "DFII10", "daily", "%", 1, ""),
    ("breakeven_10y", "Inflație implicită 10 ani", "T10YIE", "daily", "%", 1, ""),
    ("fed_reverse_repo", "Reverse repo la Fed (ON RRP)", "RRPONTSYD", "daily", "bn USD", 0, ""),
    ("fed_total_assets", "Activele totale ale Fed", "WALCL", "weekly", "mn USD", 1, "Wednesday level, released Thursday."),
    ("treasury_general_account", "Contul Trezoreriei la Fed (TGA)", "WTREGEN", "weekly", "mn USD", 1, "Wednesday level, released Thursday."),
    ("bank_reserves", "Rezervele băncilor la Fed", "WRESBAL", "weekly", "bn USD", 1, "Wednesday level, released Thursday."),
    ("usd_broad", "Dolarul (indice larg, Fed)", "DTWEXBGS", "daily", "index Jan 2006=100", 7, "H.10 is released weekly on Mondays."),
    ("eurusd", "EUR/USD (Fed H.10)", "DEXUSEU", "daily", "USD per EUR", 7, "H.10 is released weekly on Mondays."),
    ("usdjpy", "USD/JPY (Fed H.10)", "DEXJPUS", "daily", "JPY per USD", 7, "H.10 is released weekly on Mondays."),
]
CBOE = [
    ("vix", "VIX", "VIX"), ("vix9d", "VIX 9 zile", "VIX9D"), ("vix3m", "VIX 3 luni", "VIX3M"),
    ("vix6m", "VIX 6 luni", "VIX6M"), ("vvix", "VVIX (volatilitatea VIX)", "VVIX"),
    ("ovx", "OVX (volatilitatea petrolului)", "OVX"), ("skew", "SKEW", "SKEW"),
]
COT_LAG = 3
COT_NOTE = ("Tuesday positions, normally released Friday. Reports delayed by US government shutdowns "
            "(Dec 2018-Jan 2019, Oct-Nov 2025) were published weeks later than known_from says.")


def fetch(url, limit=60_000_000, timeout=90):
    with urlopen(Request(url, headers=UA), timeout=timeout) as res:
        data = res.read(limit + 1)
    if len(data) > limit:
        raise ValueError("oversized download " + url.split("?")[0])
    return data


def number(text):
    v = float(str(text).strip().replace(",", ""))
    if not math.isfinite(v):
        raise ValueError("not finite")
    return v


def fmt(v):
    return format(v, ".10g")


# ---------- files ----------

def read_rows(path):
    if not path.exists():
        return []
    with path.open(encoding="utf-8", newline="") as f:
        return [(r["date"], float(r["value"]), r["known_from"]) for r in csv.DictReader(f)]


def write_rows(path, rows):
    rows = sorted(set((d, fmt(v), k) for d, v, k in rows), key=lambda r: (r[0], r[2]))
    buf = io.StringIO()
    w = csv.writer(buf, lineterminator="\n")
    w.writerow(("date", "value", "known_from"))
    w.writerows(rows)
    text = buf.getvalue()
    if not path.exists() or path.read_text(encoding="utf-8") != text:
        path.write_text(text, encoding="utf-8")
    return len(rows)


def merge_first_seen(existing, fetched, lag, today):
    """Append-only merge. fetched: {iso date: value}. Returns the new row list.

    A date never seen gets known_from = date + lag (estimated first release), but never
    later than today. A date whose latest archived value differs gets a new row with
    known_from = today: the archive only knows the revision from the day it saw it.
    """
    rows = list(existing)
    latest = {}
    for d, v, k in sorted(existing, key=lambda r: (r[0], r[2])):
        latest[d] = v
    for d, v in sorted(fetched.items()):
        if d not in latest:
            k = min(date.fromisoformat(d) + timedelta(days=lag), today)
            rows.append((d, v, k.isoformat()))
        elif not math.isclose(latest[d], v, rel_tol=1e-9, abs_tol=1e-9):
            rows.append((d, v, today.isoformat()))
    return rows


# ---------- sources ----------

def alfred_rows(series_id, key):
    """All vintages: one row per (observation, value) with the date it became public."""
    rows, offset = [], 0
    while True:
        q = urlencode({
            "series_id": series_id, "api_key": key, "file_type": "json",
            "observation_start": ALFRED_OBS_START, "realtime_start": ALFRED_RT_START,
            "realtime_end": "9999-12-31", "output_type": 1, "limit": 100000, "offset": offset,
        })
        obs = json.loads(fetch("https://api.stlouisfed.org/fred/series/observations?" + q))["observations"]
        for o in obs:
            try:
                rows.append((o["date"], number(o["value"]), o["realtime_start"]))
            except (KeyError, ValueError):
                continue  # "." = no value in that vintage
        if len(obs) < 100000:
            break
        offset += 100000
    if not rows:
        raise ValueError("no ALFRED observations")
    # ALFRED clips realtime_start to the requested start: those rows were public by then.
    return rows


def fred_values(series_id, key):
    """Current values since START: FRED API when a key is set, else the public CSV (retried)."""
    if key:
        q = urlencode({"series_id": series_id, "api_key": key, "file_type": "json",
                       "observation_start": START.isoformat()})
        obs = json.loads(fetch("https://api.stlouisfed.org/fred/series/observations?" + q))["observations"]
        rows = [(o.get("date"), o.get("value")) for o in obs]
    else:
        q = urlencode({"id": series_id, "cosd": START.isoformat()})
        text = None
        for wait in (0, 8, 20, 45):
            time.sleep(wait or 2)  # fredgraph refuses bursts with HTTP 403
            try:
                text = fetch("https://fred.stlouisfed.org/graph/fredgraph.csv?" + q).decode("utf-8-sig")
                break
            except Exception as exc:
                last = exc
        if text is None:
            raise last
        rows = [(r.get("observation_date") or r.get("DATE") or r.get("date"), r.get(series_id))
                for r in csv.DictReader(io.StringIO(text))]
    out = {}
    for d, v in rows:
        try:
            if d and date.fromisoformat(d) <= TODAY:
                out[d] = number(v)
        except (TypeError, ValueError):
            continue  # "." = no observation that day
    if not out:
        raise ValueError("no FRED observations")
    return out


def cboe_csv(symbol):
    url = f"https://cdn.cboe.com/api/global/us_indices/daily_prices/{symbol}_History.csv"
    out = {}
    for r in csv.DictReader(io.StringIO(fetch(url, 5_000_000).decode("utf-8-sig"))):
        try:
            d = datetime.strptime(r["DATE"], "%m/%d/%Y").date()
            v = number(r.get("CLOSE") or r.get(symbol) or r.get("Close") or "")
            if START <= d <= TODAY and 0 < v < 1000:
                out[d.isoformat()] = v
        except (KeyError, ValueError):
            continue
    if not out:
        raise ValueError("no Cboe observations")
    return out


def cftc_data(years, errors):
    data = {}
    for report, cfg in cot.REPORTS.items():
        header = None
        for year in years:
            try:
                blob = fetch(cfg["archive"].format(year=year))
                if not blob.startswith(b"PK"):
                    raise ValueError("not a zip")
                with zipfile.ZipFile(io.BytesIO(blob)) as z:
                    name = max(z.namelist(), key=lambda n: z.getinfo(n).file_size)
                    part, header = cot.parse(cot.decode(z.read(name)), report)
                cot.merge(data, part)
            except Exception as exc:
                errors.append(f"cftc {report} {year}: {exc}")
        try:
            part, _ = cot.parse(cot.decode(fetch(cfg["weekly"])), report, header)
            cot.merge(data, part)
        except Exception as exc:
            errors.append(f"cftc {report} weekly: {exc}")
    return data


def cot_series(obs):
    """Speculator net contracts and net % of open interest per report date."""
    net, pct = {}, {}
    for d, r in obs.items():
        if d < START.isoformat() or d > TODAY.isoformat():
            continue
        n = r["sl"] - r["ss"]
        net[d] = float(n)
        pct[d] = round(100.0 * n / r["oi"], 4)
    return net, pct


# ---------- build ----------

def summary(rows):
    if not rows:
        return {"rows": 0}
    dates = sorted(r[0] for r in rows)
    return {"rows": len(rows), "first": dates[0], "last": dates[-1],
            "lastKnownFrom": max(r[2] for r in rows), "revisedDates": len(rows) - len(set(dates))}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    key = os.environ.get("FRED_API_KEY", "").strip()
    errors, catalog = [], []

    def entry(sid, label, source, source_id, kind, freq, unit, lag, note, rows):
        catalog.append({"id": sid, "label": label, "source": source, "sourceId": source_id,
                        "kind": kind, "frequency": freq, "unit": unit, "lagDays": lag,
                        "note": note, "file": sid + ".csv", **summary(rows)})

    for sid, label, src, freq, unit, note in ALFRED:
        path = OUT / (sid + ".csv")
        rows = read_rows(path)
        if key:
            try:
                fresh = alfred_rows(src, key)
                if len(fresh) >= 0.9 * len(rows):
                    rows = fresh
                    write_rows(path, rows)
                else:
                    errors.append(f"{sid}: ALFRED returned fewer rows than archived; kept archive")
            except Exception as exc:
                errors.append(f"{sid}: {type(exc).__name__}: {exc}")
        else:
            errors.append(f"{sid}: FRED_API_KEY missing; archive not refreshed")
        entry(sid, label, "ALFRED (St. Louis Fed)", src, "alfred", freq, unit, None, note, rows)

    for sid, label, src, freq, unit, lag, note in FRED:
        path = OUT / (sid + ".csv")
        rows = read_rows(path)
        try:
            rows = merge_first_seen(rows, fred_values(src, key), lag, TODAY)
            write_rows(path, rows)
        except Exception as exc:
            errors.append(f"{sid}: {type(exc).__name__}: {exc}")
        entry(sid, label, "FRED (St. Louis Fed)", src, "fred", freq, unit, lag, note, rows)

    for sid, label, src in CBOE:
        path = OUT / (sid + ".csv")
        rows = read_rows(path)
        try:
            rows = merge_first_seen(rows, cboe_csv(src), 0, TODAY)
            write_rows(path, rows)
        except Exception as exc:
            errors.append(f"{sid}: {type(exc).__name__}: {exc}")
        entry(sid, label, "Cboe", src, "cboe", "daily", "points", 0, "Daily close.", rows)

    full = os.environ.get("HISTORY_FULL") == "1" or not (OUT / "cot_es_spec_net.csv").exists()
    years = list(range(START.year, TODAY.year + 1)) if full else [TODAY.year]
    data = cftc_data(years, errors)
    for sym, code, name, group, report in cot.CONTRACTS:
        net, pct = cot_series(data.get(sym, {}))
        side = cot.REPORTS[report]["specName"]
        for suffix, values, label, unit in (
            ("spec_net", net, f"CFTC {name}: {side} net", "contracts"),
            ("spec_net_pct", pct, f"CFTC {name}: {side} net % OI", "% of open interest"),
        ):
            sid = f"cot_{sym.lower()}_{suffix}"
            path = OUT / (sid + ".csv")
            rows = read_rows(path)
            if values:
                rows = merge_first_seen(rows, values, COT_LAG, TODAY)
                write_rows(path, rows)
            else:
                errors.append(f"{sid}: no CFTC rows this run")
            entry(sid, label, "CFTC Commitments of Traders", code, "cftc", "weekly", unit, COT_LAG, COT_NOTE, rows)

    usable = sum(1 for c in catalog if c["rows"])
    if usable < 0.5 * len(catalog):
        print("\n".join(errors), file=sys.stderr)
        raise SystemExit(f"only {usable}/{len(catalog)} series have data; catalog not written")
    out = {
        "version": 1,
        "updatedAt": datetime.now(timezone.utc).replace(microsecond=0).isoformat(),
        "columns": {"date": "observation date", "value": "value as published",
                    "known_from": "first UTC date the value was public; revisions add rows"},
        "method": ("alfred: vintages from ALFRED. fred/cboe/cftc: append-only archive; backfilled "
                   "rows use date + lagDays as the estimated release date, later changes are stamped "
                   "with the day the archive saw them. For a decision at time t use only rows with "
                   "known_from before t (research/zafa_data.py does this)."),
        "series": catalog,
        "errors": errors,
    }
    path = OUT / "catalog.json"
    old = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    if {k: v for k, v in old.items() if k != "updatedAt"} != {k: v for k, v in out.items() if k != "updatedAt"}:
        path.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"series {usable}/{len(catalog)}, rows {sum(c['rows'] for c in catalog)}")
    for e in errors:
        print("warning:", e, file=sys.stderr)


if __name__ == "__main__":
    main()
