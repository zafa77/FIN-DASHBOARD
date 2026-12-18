"""ZAFA Rates terminal: official rates and macro data whose terms allow commercial reuse.

Sources (each figure keeps its own date; a failed source keeps its last good data):
- Federal Reserve Board H.15 (public domain): Treasury constant-maturity yields, TIPS real yields, effective fed funds.
- BIS central bank policy rates (cite BIS; no extra charge for including them).
- ECB euro foreign exchange reference rates ("Source: ECB statistics").
- Eurostat HICP annual rate (EU, euro area and EU/EFTA countries; source acknowledged).
- US BLS CPI-U (public domain), UK ONS CPIH/CPI D7G7 (Open Government Licence v3.0).
- US EIA spot prices: WTI, Brent, Henry Hub (public domain; needs EIA_API_KEY).
Nothing is estimated to fill a gap.
"""
import csv, io, json, os, re, zipfile
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

OUT = Path("data/rates.json")
UA = "ZAFA-Dashboard/1.0 (public research dashboard; github.com/zafa77/FIN-DASHBOARD)"
YEARS = 3

TENORS = [("1M", "RIFLGFCM01_N.B"), ("3M", "RIFLGFCM03_N.B"), ("6M", "RIFLGFCM06_N.B"), ("1Y", "RIFLGFCY01_N.B"),
          ("2Y", "RIFLGFCY02_N.B"), ("3Y", "RIFLGFCY03_N.B"), ("5Y", "RIFLGFCY05_N.B"), ("7Y", "RIFLGFCY07_N.B"),
          ("10Y", "RIFLGFCY10_N.B"), ("20Y", "RIFLGFCY20_N.B"), ("30Y", "RIFLGFCY30_N.B")]
REAL = [("5Y", "RIFLGFCY05_XII_N.B"), ("7Y", "RIFLGFCY07_XII_N.B"), ("10Y", "RIFLGFCY10_XII_N.B"),
        ("20Y", "RIFLGFCY20_XII_N.B"), ("30Y", "RIFLGFCY30_XII_N.B")]
EFFR = "RIFSPFF_N.B"

BANKS = {  # BIS REF_AREA -> (Romanian name, central bank)
    "US": ("SUA", "Federal Reserve"), "XM": ("Zona euro", "BCE"), "GB": ("Regatul Unit", "Bank of England"),
    "JP": ("Japonia", "Bank of Japan"), "CH": ("Elveția", "BNS"), "CA": ("Canada", "Bank of Canada"),
    "AU": ("Australia", "RBA"), "NZ": ("Noua Zeelandă", "RBNZ"), "SE": ("Suedia", "Riksbank"),
    "NO": ("Norvegia", "Norges Bank"), "DK": ("Danemarca", "Danmarks Nationalbank"), "IS": ("Islanda", "Seðlabanki"),
    "RO": ("România", "BNR"), "PL": ("Polonia", "NBP"), "HU": ("Ungaria", "MNB"), "CZ": ("Cehia", "ČNB"),
    "RS": ("Serbia", "NBS"), "MK": ("Macedonia de Nord", "NBRM"), "TR": ("Turcia", "TCMB"), "RU": ("Rusia", "Banca Rusiei"),
    "IL": ("Israel", "Bank of Israel"), "SA": ("Arabia Saudită", "SAMA"), "KW": ("Kuweit", "CBK"), "MA": ("Maroc", "Bank Al-Maghrib"),
    "ZA": ("Africa de Sud", "SARB"), "CN": ("China", "PBoC"), "HK": ("Hong Kong", "HKMA"), "IN": ("India", "RBI"),
    "ID": ("Indonezia", "Bank Indonesia"), "KR": ("Coreea de Sud", "Bank of Korea"), "MY": ("Malaezia", "BNM"),
    "PH": ("Filipine", "BSP"), "TH": ("Thailanda", "Bank of Thailand"), "BR": ("Brazilia", "BCB"), "MX": ("Mexic", "Banxico"),
    "CL": ("Chile", "BCCh"), "CO": ("Columbia", "BanRep"), "PE": ("Peru", "BCRP"), "AR": ("Argentina", "BCRA"),
}
FX = {"USD": "Dolar SUA", "GBP": "Liră sterlină", "JPY": "Yen japonez", "CHF": "Franc elvețian", "CNY": "Yuan chinezesc",
      "RON": "Leu românesc", "PLN": "Zlot polonez", "HUF": "Forint maghiar", "CZK": "Coroană cehă", "TRY": "Liră turcească",
      "SEK": "Coroană suedeză", "NOK": "Coroană norvegiană", "CAD": "Dolar canadian", "AUD": "Dolar australian"}
HICP_GEO = {"EU": "Uniunea Europeană", "EA": "Zona euro", "RO": "România", "DE": "Germania", "FR": "Franța", "IT": "Italia",
            "ES": "Spania", "NL": "Țările de Jos", "BE": "Belgia", "AT": "Austria", "PL": "Polonia", "HU": "Ungaria",
            "CZ": "Cehia", "BG": "Bulgaria", "GR": "Grecia", "PT": "Portugalia", "IE": "Irlanda", "SE": "Suedia",
            "DK": "Danemarca", "FI": "Finlanda", "SK": "Slovacia", "SI": "Slovenia", "HR": "Croația", "LT": "Lituania",
            "LV": "Letonia", "EE": "Estonia", "LU": "Luxemburg", "CY": "Cipru", "MT": "Malta", "NO": "Norvegia", "CH": "Elveția"}
ENERGY = [("WTI", "Petrol WTI (Cushing)", "petroleum/pri/spt", "RWTC", "$/baril"),
          ("BRENT", "Petrol Brent (Europa)", "petroleum/pri/spt", "RBRTE", "$/baril"),
          ("HH", "Gaz natural Henry Hub", "natural-gas/pri/fut", "RNGWHHD", "$/MMBtu")]


def get(url, timeout=90, data=None, headers=None):
    h = {"User-Agent": UA, "Accept": "*/*"}
    h.update(headers or {})
    with urlopen(Request(url, data=data, headers=h), timeout=timeout) as r:
        return r.read()


def iso_now():
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def num(v):
    try:
        x = float(v)
    except (TypeError, ValueError):
        return None
    return x if x == x and abs(x) < 1e7 else None


# ---------- Federal Reserve Board H.15 ----------
def parse_h15(xml_text, start):
    """Return {series_name: [(date_iso, value), ...]} for the series we use, from the H.15 SDMX file."""
    want = set(s for _, s in TENORS) | set(s for _, s in REAL) | {EFFR}
    out = {}
    for m in re.finditer(r'<kf:Series\b([^>]*)>(.*?)</kf:Series>', xml_text, re.S):
        name = re.search(r'SERIES_NAME="([^"]+)"', m.group(1))
        if not name or name.group(1) not in want:
            continue
        rows = []
        for o in re.finditer(r'<frb:Obs\b([^>]*)/?>', m.group(2)):
            a = o.group(1)
            t = re.search(r'TIME_PERIOD="([^"]+)"', a)
            v = re.search(r'OBS_VALUE="([^"]+)"', a)
            st = re.search(r'OBS_STATUS="([^"]+)"', a)
            if not t or not v or (st and st.group(1) not in ("A",)):
                continue
            x = num(v.group(1))
            if x is not None and t.group(1) >= start:
                rows.append((t.group(1), x))
        out[name.group(1)] = sorted(rows)
    return out


def h15():
    start = (date.today() - timedelta(days=365 * YEARS + 10)).isoformat()
    raw = get("https://www.federalreserve.gov/datadownload/Output.aspx?rel=H15&filetype=zip", timeout=180)
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        xml = z.read("H15_data.xml").decode("utf-8", "replace")
    s = parse_h15(xml, start)
    return build_curve(s)


def build_curve(s):
    tenor_maps = [dict(s.get(code, [])) for _, code in TENORS]
    dates = sorted(set().union(*[set(m) for m in tenor_maps]))
    dates = [d for d in dates if sum(1 for m in tenor_maps if d in m) >= 8]
    if len(dates) < 50:
        raise ValueError("H.15 Treasury yields incomplete")
    vals = [[tenor_maps[i].get(d) for i in range(len(TENORS))] for d in dates]
    real_maps = [dict(s.get(code, [])) for _, code in REAL]
    rdates = sorted(set().union(*[set(m) for m in real_maps]))
    effr = s.get(EFFR, [])
    return {
        "source": "Federal Reserve Board, H.15 Selected Interest Rates (Treasury constant maturities, TIPS real yields, effective federal funds rate)",
        "url": "https://www.federalreserve.gov/releases/h15/",
        "licence": "Public domain (Federal Reserve Board); cite the Board",
        "asOf": dates[-1],
        "tenors": [t for t, _ in TENORS],
        "dates": dates,
        "values": vals,
        "real": {"tenors": [t for t, _ in REAL], "dates": rdates,
                 "values": [[real_maps[i].get(d) for i in range(len(REAL))] for d in rdates]},
        "effr": {"dates": [d for d, _ in effr], "values": [v for _, v in effr]},
    }


# ---------- BIS central bank policy rates ----------
def bis():
    start = (date.today() - timedelta(days=365 * YEARS + 10)).isoformat()
    raw = get("https://stats.bis.org/api/v2/data/dataflow/BIS/WS_CBPOL/1.0/D." + "+".join(BANKS) + "?" +
              urlencode({"startPeriod": start, "format": "csv", "detail": "dataonly"}), timeout=120).decode("utf-8-sig")
    return parse_bis(raw)


def parse_bis(text):
    series = {}
    for r in csv.DictReader(io.StringIO(text)):
        x = num(r.get("OBS_VALUE"))
        if x is None or r.get("REF_AREA") not in BANKS:
            continue
        series.setdefault(r["REF_AREA"], []).append((r["TIME_PERIOD"], x))
    banks = []
    for code, rows in series.items():
        rows.sort()
        if not rows:
            continue
        changes = []
        for i in range(1, len(rows)):
            if abs(rows[i][1] - rows[i - 1][1]) > 1e-9:
                changes.append({"date": rows[i][0], "from": rows[i - 1][1], "to": rows[i][1]})
        weekly = rows[::5] if rows[-1] in rows[::5] else rows[::5] + [rows[-1]]
        name, cb = BANKS[code]
        banks.append({"code": code, "country": name, "bank": cb, "rate": rows[-1][1], "asOf": rows[-1][0],
                      "changes": changes[-12:], "history": {"dates": [d for d, _ in weekly], "values": [v for _, v in weekly]}})
    if len(banks) < 20:
        raise ValueError("BIS policy rates incomplete")
    banks.sort(key=lambda b: list(BANKS).index(b["code"]))
    return {"source": "BIS, central bank policy rates (WS_CBPOL)", "url": "https://data.bis.org/topics/CBPOL",
            "licence": "BIS terms: cite BIS as the source; no extra charge for including the statistics",
            "asOf": max(b["asOf"] for b in banks),
            "note": "For the Federal Reserve BIS reports the midpoint of the target range.", "banks": banks}


# ---------- ECB euro reference rates ----------
def ecb_fx():
    start = (date.today() - timedelta(days=365 * 2 + 10)).isoformat()
    raw = get("https://data-api.ecb.europa.eu/service/data/EXR/D." + "+".join(FX) + ".EUR.SP00.A?" +
              urlencode({"startPeriod": start, "format": "csvdata"}), timeout=120).decode("utf-8-sig")
    return parse_ecb(raw)


def parse_ecb(text):
    cur = {}
    for r in csv.DictReader(io.StringIO(text)):
        x = num(r.get("OBS_VALUE"))
        if x is None or r.get("CURRENCY") not in FX:
            continue
        cur.setdefault(r["CURRENCY"], []).append((r["TIME_PERIOD"], x))
    if len(cur) < 8:
        raise ValueError("ECB reference rates incomplete")
    out = []
    for c in FX:
        rows = sorted(cur.get(c, []))
        if rows:
            out.append({"code": c, "name": FX[c], "asOf": rows[-1][0], "dates": [d for d, _ in rows], "values": [v for _, v in rows]})
    return {"source": "ECB euro foreign exchange reference rates", "url": "https://data.ecb.europa.eu/data/datasets/EXR",
            "licence": "Source: ECB statistics; free reuse, commercial or not", "asOf": max(x["asOf"] for x in out),
            "base": "EUR", "currencies": out}


# ---------- Inflation ----------
def eurostat_hicp():
    q = [("format", "JSON"), ("lang", "EN"), ("unit", "RCH_A"), ("coicop18", "TOTAL"), ("lastTimePeriod", "36")] + [("geo", g) for g in HICP_GEO]
    d = json.loads(get("https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/prc_hicp_minr?" + urlencode(q), timeout=120))
    return parse_eurostat(d)


def parse_eurostat(d):
    dims = d["id"]
    size = d["size"]
    idx = {k: d["dimension"][k]["category"]["index"] for k in dims}
    times = sorted(idx["time"], key=lambda t: idx["time"][t])
    stride = {}
    acc = 1
    for k, n in reversed(list(zip(dims, size))):
        stride[k] = acc
        acc *= n
    rows = {}
    for g in HICP_GEO:
        if g not in idx["geo"]:
            continue
        vals = []
        for t in times:
            pos = sum(stride[k] * (idx[k][g] if k == "geo" else idx[k][t] if k == "time" else 0) for k in dims)
            vals.append(num(d["value"].get(str(pos))))
        if any(v is not None for v in vals):
            rows[g] = vals
    if len(rows) < 10:
        raise ValueError("Eurostat HICP incomplete")
    return {"months": times, "rows": rows, "updated": d.get("updated")}


def bls_cpi():
    end = date.today().year
    data = []
    for a, b in ((end - 5, end - 3), (end - 2, end)):  # keyless requests return at most three years each
        body = json.dumps({"seriesid": ["CUUR0000SA0"], "startyear": str(a), "endyear": str(b)}).encode()
        j = json.loads(get("https://api.bls.gov/publicAPI/v2/timeseries/data/", data=body, headers={"Content-Type": "application/json"}))
        if j.get("status") != "REQUEST_SUCCEEDED":
            raise ValueError("BLS request failed")
        data += j["Results"]["series"][0]["data"]
    lv = {}
    for r in data:
        if r["period"].startswith("M") and r["period"] != "M13":
            x = num(r["value"])
            if x is not None:
                lv[f'{r["year"]}-{r["period"][1:]}'] = x
    out = {}
    for m, v in lv.items():
        y, mo = m.split("-")
        prev = lv.get(f"{int(y) - 1}-{mo}")
        if prev:
            out[m] = round(100 * (v / prev - 1), 1)
    return out


def ons_cpi():
    j = json.loads(get("https://www.ons.gov.uk/economy/inflationandpriceindices/timeseries/d7g7/mm23/data"))
    mon = {"JAN": "01", "FEB": "02", "MAR": "03", "APR": "04", "MAY": "05", "JUN": "06", "JUL": "07", "AUG": "08", "SEP": "09", "OCT": "10", "NOV": "11", "DEC": "12"}
    out = {}
    for r in j.get("months", []):
        p = r["date"].split()
        x = num(r["value"])
        if len(p) == 2 and p[1] in mon and x is not None:
            out[f"{p[0]}-{mon[p[1]]}"] = x
    return out


def inflation():
    es = eurostat_hicp()
    months = es["months"]
    rows = [{"code": g, "name": HICP_GEO[g], "source": "Eurostat HICP", "values": es["rows"][g]} for g in HICP_GEO if g in es["rows"]]
    errs = {}
    for code, name, src, fn in (("US", "SUA", "BLS CPI-U", bls_cpi), ("UK", "Regatul Unit", "ONS CPI", ons_cpi)):
        try:
            m = fn()
            rows.insert(2 if code == "US" else 3, {"code": code, "name": name, "source": src, "values": [m.get(t) for t in months]})
        except Exception as e:
            errs[code] = str(e)[:120]
    last = max((months[i] for r in rows for i, v in enumerate(r["values"]) if v is not None), default=months[-1])
    return {"source": "Eurostat HICP annual rate (prc_hicp_minr); US BLS CPI-U (CUUR0000SA0, own YoY); UK ONS CPI (D7G7)",
            "licence": "Eurostat: source acknowledged (EU/EFTA data, commercial reuse allowed); BLS public domain; ONS Open Government Licence v3.0",
            "url": "https://ec.europa.eu/eurostat/databrowser/view/prc_hicp_minr/default/table", "asOf": last,
            "months": months, "rows": rows, "errors": errs}


# ---------- EIA energy spot ----------
def eia():
    key = os.environ.get("EIA_API_KEY", "")
    if not key:
        raise ValueError("EIA_API_KEY not configured")
    start = (date.today() - timedelta(days=365 * YEARS + 10)).isoformat()   # same window as the other charts
    out = []
    for code, name, route, series, unit in ENERGY:
        q = [("api_key", key), ("frequency", "daily"), ("data[0]", "value"), ("facets[series][]", series),
             ("start", start), ("sort[0][column]", "period"), ("sort[0][direction]", "asc"), ("length", "5000")]
        try:
            j = json.loads(get(f"https://api.eia.gov/v2/{route}/data/?" + urlencode(q)))
        except Exception:
            raise ValueError("EIA request failed") from None  # never echo the URL (it holds the key)
        rows = [(r["period"], num(r["value"])) for r in j.get("response", {}).get("data", []) if num(r.get("value")) is not None]
        if rows:
            out.append({"code": code, "name": name, "unit": unit, "series": series, "asOf": rows[-1][0],
                        "dates": [d for d, _ in rows], "values": [v for _, v in rows]})
    if not out:
        raise ValueError("EIA spot prices unavailable")
    return {"source": "U.S. Energy Information Administration, spot prices (RWTC, RBRTE, RNGWHHD)", "url": "https://www.eia.gov/dnav/pet/pet_pri_spt_s1_d.htm",
            "licence": "Public domain; Source: U.S. Energy Information Administration", "asOf": max(x["asOf"] for x in out), "items": out}


COLLECTORS = {"curve": h15, "policy": bis, "fx": ecb_fx, "inflation": inflation, "energy": eia}


def main():
    old = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {}
    sections = dict(old.get("sections", {}))
    errors = {}
    for k, fn in COLLECTORS.items():
        try:
            v = fn()
            if v["asOf"] < sections.get(k, {}).get("asOf", ""):
                raise ValueError("Source older than stored observation")
            sections[k] = v
            print(k, v["asOf"])
        except Exception as e:
            errors[k] = str(e)[:200]
            print(k, "unavailable:", errors[k])
    if not sections:
        raise SystemExit("No rates source available")
    OUT.parent.mkdir(exist_ok=True)
    tmp = OUT.with_suffix(".tmp")
    tmp.write_text(json.dumps({"version": 1, "checkedAt": iso_now(), "sections": sections, "errors": errors},
                              ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    tmp.replace(OUT)


if __name__ == "__main__":
    main()
