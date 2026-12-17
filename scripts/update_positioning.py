"""Build data/positioning.json from official CFTC Commitments of Traders files.

Financial contracts come from the Traders in Financial Futures report (speculators =
Leveraged Funds, other side = Asset Managers). Commodities come from the Disaggregated
report (speculators = Managed Money, other side = Producer/Merchant). Futures only,
three calendar years of annual archives plus the current-week files. No API key.
"""
import csv
import io
import json
import sys
import zipfile
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import Request, urlopen

OUTPUT = Path("data/positioning.json")
NOW = datetime.now(timezone.utc)
YEARS = [NOW.year - 2, NOW.year - 1, NOW.year]
UA = {"User-Agent": "Mozilla/5.0 (ZAFA personal CFTC research)", "Accept": "*/*"}

REPORTS = {
    "tff": {
        "archive": "https://www.cftc.gov/files/dea/history/fut_fin_txt_{year}.zip",
        "weekly": "https://www.cftc.gov/dea/newcot/FinFutWk.txt",
        "spec": ("Lev_Money_Positions_Long_All", "Lev_Money_Positions_Short_All"),
        "other": ("Asset_Mgr_Positions_Long_All", "Asset_Mgr_Positions_Short_All"),
        "specName": "Leveraged Funds",
        "otherName": "Asset Managers",
    },
    "disagg": {
        "archive": "https://www.cftc.gov/files/dea/history/fut_disagg_txt_{year}.zip",
        "weekly": "https://www.cftc.gov/dea/newcot/f_disagg.txt",
        "spec": ("M_Money_Positions_Long_All", "M_Money_Positions_Short_All"),
        "other": ("Prod_Merc_Positions_Long_All", "Prod_Merc_Positions_Short_All"),
        "specName": "Managed Money",
        "otherName": "Producers / Merchants",
    },
}

# (symbol, CFTC code, display name, group, report)
CONTRACTS = [
    ("ES", "13874+", "S&P 500", "Indici", "tff"),
    ("NQ", "20974+", "Nasdaq-100", "Indici", "tff"),
    ("RTY", "239742", "Russell 2000", "Indici", "tff"),
    ("YM", "12460+", "Dow Jones", "Indici", "tff"),
    ("VX", "1170E1", "VIX", "Indici", "tff"),
    ("EM", "244042", "MSCI Emerging", "Indici", "tff"),
    ("ZT", "042601", "Treasury 2Y", "Dobânzi", "tff"),
    ("ZF", "044601", "Treasury 5Y", "Dobânzi", "tff"),
    ("ZN", "043602", "Treasury 10Y", "Dobânzi", "tff"),
    ("TN", "043607", "Ultra 10Y", "Dobânzi", "tff"),
    ("ZB", "020601", "Treasury Bond", "Dobânzi", "tff"),
    ("UB", "020604", "Ultra Bond", "Dobânzi", "tff"),
    ("SR3", "134741", "SOFR 3M", "Dobânzi", "tff"),
    ("ZQ", "045601", "Fed Funds", "Dobânzi", "tff"),
    ("6E", "099741", "Euro", "Valute", "tff"),
    ("6J", "097741", "Yen japonez", "Valute", "tff"),
    ("6B", "096742", "Liră sterlină", "Valute", "tff"),
    ("6A", "232741", "Dolar australian", "Valute", "tff"),
    ("6C", "090741", "Dolar canadian", "Valute", "tff"),
    ("6S", "092741", "Franc elvețian", "Valute", "tff"),
    ("6M", "095741", "Peso mexican", "Valute", "tff"),
    ("6N", "112741", "Dolar NZ", "Valute", "tff"),
    ("BTC", "133741", "Bitcoin (CME)", "Crypto", "tff"),
    ("ETH", "146021", "Ether (CME)", "Crypto", "tff"),
    ("CL", "067651", "Petrol WTI", "Energie", "disagg"),
    ("NG", "023651", "Gaz natural", "Energie", "disagg"),
    ("RB", "111659", "Benzină RBOB", "Energie", "disagg"),
    ("HO", "022651", "Motorină ULSD", "Energie", "disagg"),
    ("GC", "088691", "Aur", "Metale", "disagg"),
    ("SI", "084691", "Argint", "Metale", "disagg"),
    ("HG", "085692", "Cupru", "Metale", "disagg"),
    ("PL", "076651", "Platină", "Metale", "disagg"),
    ("PA", "075651", "Paladiu", "Metale", "disagg"),
    ("ZC", "002602", "Porumb", "Agricole", "disagg"),
    ("ZS", "005602", "Soia", "Agricole", "disagg"),
    ("ZW", "001602", "Grâu SRW", "Agricole", "disagg"),
    ("ZL", "007601", "Ulei de soia", "Agricole", "disagg"),
    ("ZM", "026603", "Șrot de soia", "Agricole", "disagg"),
    ("SB", "080732", "Zahăr", "Agricole", "disagg"),
    ("KC", "083731", "Cafea", "Agricole", "disagg"),
    ("CC", "073732", "Cacao", "Agricole", "disagg"),
    ("CT", "033661", "Bumbac", "Agricole", "disagg"),
    ("LE", "057642", "Vite vii", "Agricole", "disagg"),
    ("HE", "054642", "Porci", "Agricole", "disagg"),
]


def download(url, limit=40_000_000):
    with urlopen(Request(url, headers=UA), timeout=90) as response:
        data = response.read(limit + 1)
    if len(data) > limit:
        raise ValueError("oversized download " + url)
    return data


def decode(data):
    for enc in ("utf-8-sig", "cp1252", "latin1"):
        try:
            return data.decode(enc)
        except UnicodeDecodeError:
            pass
    raise ValueError("cannot decode CFTC text")


def num(value):
    s = str(value).strip().replace(",", "")
    if s in ("", "."):
        return 0
    v = int(float(s))
    if v < 0:
        raise ValueError("negative position")
    return v


def day(value):
    s = str(value).strip()
    for fmt in ("%Y-%m-%d", "%m/%d/%Y", "%y%m%d", "%Y%m%d"):
        try:
            return datetime.strptime(s, fmt).strftime("%Y-%m-%d")
        except ValueError:
            pass
    raise ValueError("bad date " + s)


def parse(text, report, header=None):
    rows = list(csv.reader(io.StringIO(text)))
    if not rows:
        return {}, header
    first = [c.strip().strip('"') for c in rows[0]]
    if "CFTC_Contract_Market_Code" in first:
        header, rows = first, rows[1:]
    if header is None:
        raise ValueError("no header for " + report)
    cfg = REPORTS[report]
    idx = {name: header.index(name) for name in (
        "CFTC_Contract_Market_Code", "Open_Interest_All", *cfg["spec"], *cfg["other"])}
    date_col = header.index("Report_Date_as_YYYY-MM-DD") if "Report_Date_as_YYYY-MM-DD" in header else 2
    wanted = {c[1]: c[0] for c in CONTRACTS if c[4] == report}
    out = {}
    for row in rows:
        try:
            code = row[idx["CFTC_Contract_Market_Code"]].strip().strip('"')
            sym = wanted.get(code)
            if not sym:
                continue
            oi = num(row[idx["Open_Interest_All"]])
            if oi <= 0:
                continue
            rec = {
                "oi": oi,
                "sl": num(row[idx[cfg["spec"][0]]]),
                "ss": num(row[idx[cfg["spec"][1]]]),
                "ol": num(row[idx[cfg["other"][0]]]),
                "os": num(row[idx[cfg["other"][1]]]),
            }
            out.setdefault(sym, {})[day(row[date_col])] = rec
        except (ValueError, IndexError):
            continue
    return out, header


def merge(into, part):
    for sym, obs in part.items():
        into.setdefault(sym, {}).update(obs)


def collect():
    data, errors = {}, []
    for report, cfg in REPORTS.items():
        header = None
        for year in YEARS:
            try:
                blob = download(cfg["archive"].format(year=year))
                if not blob.startswith(b"PK"):
                    raise ValueError("not a zip")
                with zipfile.ZipFile(io.BytesIO(blob)) as z:
                    name = max(z.namelist(), key=lambda n: z.getinfo(n).file_size)
                    part, header = parse(decode(z.read(name)), report)
                merge(data, part)
            except Exception as exc:  # keep other years/reports
                errors.append(f"{report} {year}: {exc}")
        try:
            part, _ = parse(decode(download(cfg["weekly"])), report, header)
            merge(data, part)
        except Exception as exc:
            errors.append(f"{report} weekly: {exc}")
    return data, errors


def build(data, errors):
    today = NOW.strftime("%Y-%m-%d")
    weeks = sorted({d for obs in data.values() for d in obs if d <= today})
    weeks = weeks[-160:]
    contracts = []
    for sym, code, name, group, report in CONTRACTS:
        obs = data.get(sym, {})
        series = [obs.get(w) for w in weeks]
        if sum(1 for s in series if s) < 26:
            errors.append(f"{sym}: fewer than 26 weeks, skipped")
            continue
        def col(key):
            return [s[key] if s else None for s in series]
        contracts.append({
            "sym": sym, "code": code, "name": name, "group": group, "report": report,
            "oi": col("oi"), "specLong": col("sl"), "specShort": col("ss"),
            "otherLong": col("ol"), "otherShort": col("os"),
        })
    if len(contracts) < 20:
        raise SystemExit("too few contracts: " + "; ".join(errors))
    return {
        "source": "CFTC Commitments of Traders, futures only",
        "sourceUrls": [
            "https://www.cftc.gov/MarketReports/CommitmentsofTraders/index.htm",
            "https://www.cftc.gov/MarketReports/CommitmentsofTraders/HistoricalCompressed/index.htm",
        ],
        "method": "Speculators = Leveraged Funds (TFF) or Managed Money (Disaggregated). "
                  "Net = long - short; net % OI = net / open interest. Positions as of Tuesday, "
                  "normally published Friday.",
        "groups": {k: {"spec": v["specName"], "other": v["otherName"]} for k, v in REPORTS.items()},
        "updatedAt": NOW.replace(microsecond=0).isoformat(),
        "asOf": weeks[-1],
        "weeks": weeks,
        "contracts": contracts,
        "warnings": errors,
    }


def main():
    data, errors = collect()
    out = build(data, errors)
    if OUTPUT.exists():
        old = json.loads(OUTPUT.read_text(encoding="utf-8"))
        if old.get("asOf", "") > out["asOf"]:
            print("existing file is newer; keeping it")
            return
    OUTPUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("contracts", len(out["contracts"]), "weeks", len(out["weeks"]), "asOf", out["asOf"])
    for w in out["warnings"]:
        print("warning:", w, file=sys.stderr)


if __name__ == "__main__":
    main()
