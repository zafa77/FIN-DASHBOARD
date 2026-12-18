#!/usr/bin/env python3
"""US public money for the Fiscal terminal: Treasury auctions, public debt, Treasury cash (TGA), federal contracts.

Sources: U.S. Treasury Fiscal Data API and USAspending API. Both are U.S. government works (public domain), no key.
A section that fails keeps its previous published values and is listed in `errors`. Numbers are never estimated."""
import json, math, sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import quote
from urllib.request import Request, urlopen

OUT = Path("data/fiscal.json")
UA = "ZAFA-Dashboard/1.0 (public research page)"
FD = "https://api.fiscaldata.treasury.gov/services/api/fiscal_service"
US = "https://api.usaspending.gov/api/v2/search"
PD = "Lucrare a guvernului SUA, domeniu public"


def get(url, body=None, limit=8_000_000):
    h = {"User-Agent": UA, "Accept": "application/json"}
    if body is not None:
        h["Content-Type"] = "application/json"
    req = Request(url, data=json.dumps(body).encode() if body is not None else None, headers=h)
    with urlopen(req, timeout=60) as r:
        return json.loads(r.read(limit))


def num(x):
    try:
        v = float(x)
        return v if math.isfinite(v) else None
    except (TypeError, ValueError):
        return None


def day(x):
    datetime.strptime(x, "%Y-%m-%d")
    return x


def term_key(sec_type, term):
    """Group reopenings with their original line: '9-Year 10-Month' Note -> '10Y'."""
    t = str(term)
    parts = t.replace("-", " ").split()
    y = m = w = d = 0
    for i in range(0, len(parts) - 1, 2):
        try:
            n = int(parts[i])
        except ValueError:
            continue
        u = parts[i + 1].lower()
        if u.startswith("year"): y = n
        elif u.startswith("month"): m = n
        elif u.startswith("week"): w = n
        elif u.startswith("day"): d = n
    if y or m:
        months = y * 12 + m
        yrs = round(months / 12)
        return f"{yrs}Y" if yrs >= 1 else f"{months}M"
    if w:
        return f"{w}W"
    return f"{d}D" if d else t


def parse_auctions(rows, today):
    done, ahead = [], []
    for r in rows:
        try:
            d = day(r["auction_date"])
            typ = str(r["security_type"])
            term = str(r["security_term"])
            off = num(r.get("offering_amt"))
        except (KeyError, ValueError):
            continue
        kind = "TIPS" if r.get("inflation_index_security") == "Yes" else "FRN" if r.get("floating_rate") == "Yes" else "CMB" if r.get("cash_management_bill_cmb") == "Yes" else typ
        key = term_key(typ, term)
        btc = num(r.get("bid_to_cover_ratio"))
        rate = num(r.get("high_yield"))
        if rate is None:
            rate = num(r.get("high_investment_rate"))
        acc, ten = num(r.get("total_accepted")), num(r.get("total_tendered"))
        ind, dirb, pdl, comp = (num(r.get(k)) for k in ("indirect_bidder_accepted", "direct_bidder_accepted", "primary_dealer_accepted", "comp_accepted"))
        if btc is not None and acc and ten and 1 <= btc <= 20:
            base = comp if comp and comp > 0 else (ind or 0) + (dirb or 0) + (pdl or 0)
            sh = [round(100 * x / base, 1) if (x is not None and base > 0) else None for x in (ind, dirb, pdl)]
            done.append([d, kind, key, term, round(off / 1e9, 2) if off else None, round(btc, 2), round(rate, 3) if rate is not None else None,
                         round(acc / 1e9, 2), round(ten / 1e9, 2), sh[0], sh[1], sh[2], 1 if r.get("reopening") == "Yes" else 0])
        elif btc is None and d >= today and off:
            ahead.append([d, kind, key, term, round(off / 1e9, 2)])
    done.sort(key=lambda x: (x[0], x[2]))
    ahead.sort(key=lambda x: (x[0], x[2]))
    if len(done) < 40:
        raise ValueError("too few completed auctions")
    return done, ahead


def auctions(today):
    start = (today - timedelta(days=760)).isoformat()
    f = "auction_date,security_type,security_term,offering_amt,bid_to_cover_ratio,high_yield,high_investment_rate,total_accepted,total_tendered,indirect_bidder_accepted,direct_bidder_accepted,primary_dealer_accepted,comp_accepted,reopening,cash_management_bill_cmb,inflation_index_security,floating_rate"
    rows = []
    for page in range(1, 5):
        j = get(f"{FD}/v1/accounting/od/auctions_query?fields={f}&filter=auction_date:gte:{start}&sort=auction_date&page%5Bsize%5D=1000&page%5Bnumber%5D={page}")
        rows += j.get("data", [])
        if page >= int(j.get("meta", {}).get("total-pages", 1)):
            break
    done, ahead = parse_auctions(rows, today.isoformat())
    return {"source": "U.S. Treasury Fiscal Data, Treasury Securities Auctions Data", "url": "https://fiscaldata.treasury.gov/datasets/treasury-securities-auctions-data/", "licence": PD,
            "asOf": done[-1][0], "cols": ["date", "kind", "line", "term", "offeringBn", "bidToCover", "ratePct", "acceptedBn", "tenderedBn", "indirectPct", "directPct", "dealerPct", "reopening"],
            "rows": done, "upcoming": ahead[:40],
            "note": "Rata: randamentul maxim acceptat (note, obligațiuni) sau rata de investiție (bilete). Ponderile cumpărătorilor sunt din suma competitivă acceptată."}


def parse_series(rows, field, scale, lo, hi):
    out = []
    for r in rows:
        try:
            d = day(r["record_date"])
        except (KeyError, ValueError):
            continue
        v = num(r.get(field))
        if v is None:
            continue
        v = v * scale
        if lo <= v <= hi:
            out.append([d, round(v, 3)])
    out.sort()
    ded = {}
    for d, v in out:
        ded[d] = v
    return [[d, ded[d]] for d in sorted(ded)]


def debt(today):
    start = (today - timedelta(days=1100)).isoformat()
    j = get(f"{FD}/v2/accounting/od/debt_to_penny?fields=record_date,tot_pub_debt_out_amt,debt_held_public_amt,intragov_hold_amt&filter=record_date:gte:{start}&sort=record_date&page%5Bsize%5D=1500")
    rows = j.get("data", [])
    tot = parse_series(rows, "tot_pub_debt_out_amt", 1e-12, 20, 80)
    pub = dict(parse_series(rows, "debt_held_public_amt", 1e-12, 10, 80))
    if len(tot) < 200:
        raise ValueError("debt series too short")
    return {"source": "U.S. Treasury Fiscal Data, Debt to the Penny", "url": "https://fiscaldata.treasury.gov/datasets/debt-to-the-penny/", "licence": PD, "asOf": tot[-1][0], "unit": "trilioane USD",
            "dates": [d for d, _ in tot], "total": [v for _, v in tot], "public": [pub.get(d) for d, _ in tot]}


def cash(today):
    start = (today - timedelta(days=1100)).isoformat()
    acct = quote("Treasury General Account (TGA) Closing Balance")
    j = get(f"{FD}/v1/accounting/dts/operating_cash_balance?fields=record_date,account_type,open_today_bal&filter=record_date:gte:{start},account_type:in:({acct})&sort=record_date&page%5Bsize%5D=1500")
    s = parse_series(j.get("data", []), "open_today_bal", 1e-3, 1, 3000)
    if len(s) < 200:
        raise ValueError("TGA series too short")
    return {"source": "U.S. Treasury Fiscal Data, Daily Treasury Statement (Operating Cash Balance)", "url": "https://fiscaldata.treasury.gov/datasets/daily-treasury-statement/", "licence": PD, "asOf": s[-1][0],
            "unit": "miliarde USD", "dates": [d for d, _ in s], "tga": [v for _, v in s]}


NY = "https://markets.newyorkfed.org/api"


def parse_soma(j):
    """Weekly Fed securities holdings (SOMA), trillions USD."""
    out = {}
    for r in (j.get("soma") or {}).get("summary", []) if isinstance(j.get("soma"), dict) else j.get("soma", []):
        try:
            d = day(r["asOfDate"])
        except (KeyError, ValueError, TypeError):
            continue
        v = num(r.get("total"))
        if v is not None and 1e11 < v < 2e13:
            out[d] = round(v * 1e-12, 4)
    return [[d, out[d]] for d in sorted(out)]


def parse_rrp(j):
    """Reverse repo accepted per day (all operations of the day summed), billions USD."""
    out = {}
    for o in (j.get("repo") or {}).get("operations", []):
        if o.get("operationType") != "Reverse Repo":
            continue
        try:
            d = day(o["operationDate"])
        except (KeyError, ValueError, TypeError):
            continue
        v = num(o.get("totalAmtAccepted"))
        if v is not None and 0 <= v < 5e12:
            out[d] = out.get(d, 0) + v
    return [[d, round(out[d] * 1e-9, 3)] for d in sorted(out)]


def parse_sofr(j):
    out = {}
    for r in j.get("refRates", []):
        try:
            d = day(r["effectiveDate"])
        except (KeyError, ValueError, TypeError):
            continue
        v = num(r.get("percentRate"))
        if r.get("type") == "SOFR" and v is not None and -1 < v < 25:
            out[d] = [round(v, 3), num(r.get("volumeInBillions"))]
    return [[d] + out[d] for d in sorted(out)]


def liquidity(today):
    start = (today - timedelta(days=1100)).isoformat()
    soma = [x for x in parse_soma(get(f"{NY}/soma/summary.json")) if x[0] >= start]
    rrp = parse_rrp(get(f"{NY}/rp/reverserepo/propositions/search.json?startDate={start}&endDate={today.isoformat()}"))
    sofr = parse_sofr(get(f"{NY}/rates/secured/sofr/last/780.json"))
    if len(soma) < 50 or len(rrp) < 200 or len(sofr) < 200:
        raise ValueError("liquidity series too short")
    return {"source": "Federal Reserve Bank of New York, Markets Data", "url": "https://www.newyorkfed.org/markets/data-hub", "licence": "Date publice NY Fed; termenii de reutilizare nu au putut fi citiți automat",
            "asOf": max(soma[-1][0], rrp[-1][0], sofr[-1][0]),
            "soma": {"asOf": soma[-1][0], "unit": "trilioane USD", "dates": [d for d, _ in soma], "values": [v for _, v in soma]},
            "rrp": {"asOf": rrp[-1][0], "unit": "miliarde USD", "dates": [d for d, _ in rrp], "values": [v for _, v in rrp]},
            "sofr": {"asOf": sofr[-1][0], "unit": "%", "dates": [r[0] for r in sofr], "values": [r[1] for r in sofr], "volume": [r[2] for r in sofr]}}


def parse_cat(j, n):
    out = []
    for r in j.get("results", []):
        v = num(r.get("amount"))
        name = str(r.get("name") or "").strip()
        if v is None or v <= 0 or not name:
            continue
        out.append([name[:90], round(v / 1e9, 3), str(r.get("code") or "")[:12]])
    out.sort(key=lambda x: -x[1])
    return out[:n]


def parse_months(j):
    out = []
    for r in j.get("results", []):
        try:
            fy, m = int(r["time_period"]["fiscal_year"]), int(r["time_period"]["month"])
        except (KeyError, ValueError, TypeError):
            continue
        v = num(r.get("aggregated_amount"))
        if v is None or not 1 <= m <= 12:
            continue
        cm = m + 9 if m <= 3 else m - 3          # fiscal month 1 = October
        cy = fy - 1 if m <= 3 else fy
        out.append([f"{cy:04d}-{cm:02d}", round(v / 1e9, 2)])
    out.sort()
    return out


def contracts(today):
    end = today.isoformat()
    start = (today - timedelta(days=90)).isoformat()
    flt = {"time_period": [{"start_date": start, "end_date": end}], "award_type_codes": ["A", "B", "C", "D"]}
    ag = parse_cat(get(f"{US}/spending_by_category/awarding_agency/", {"filters": flt, "limit": 25, "page": 1}), 20)
    rc = parse_cat(get(f"{US}/spending_by_category/recipient/", {"filters": flt, "limit": 50, "page": 1}), 40)
    nx = parse_cat(get(f"{US}/spending_by_category/naics/", {"filters": flt, "limit": 25, "page": 1}), 20)
    fy0 = today.year - 3
    mo = parse_months(get(f"{US}/spending_over_time/", {"group": "month", "filters": {"time_period": [{"start_date": f"{fy0}-10-01", "end_date": end}], "award_type_codes": ["A", "B", "C", "D"]}}))
    if len(ag) < 5 or len(rc) < 10 or len(mo) < 12:
        raise ValueError("USAspending totals incomplete")
    return {"source": "USAspending.gov, contract obligations (award types A-D)", "url": "https://www.usaspending.gov/", "licence": PD, "asOf": end, "window": [start, end], "unit": "miliarde USD",
            "agencies": ag, "recipients": rc, "industries": nx, "months": mo,
            "note": "Obligații contractuale raportate, nu plăți. Agențiile raportează cu întârziere (Apărarea până la 90 de zile), deci ultimele luni cresc după publicare."}


def main():
    today = datetime.now(timezone.utc).date()
    try:
        old = json.loads(OUT.read_text(encoding="utf-8"))
    except Exception:
        old = {}
    out = {"version": 1, "checkedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"), "sections": {}, "errors": {}}
    for name, fn in (("auctions", auctions), ("debt", debt), ("cash", cash), ("liquidity", liquidity), ("contracts", contracts)):
        try:
            out["sections"][name] = fn(today)
        except Exception as e:  # keep last good values, say so
            out["errors"][name] = f"{type(e).__name__}: {str(e)[:160]}"
            if old.get("sections", {}).get(name):
                out["sections"][name] = old["sections"][name]
    if not out["sections"]:
        print("no section available; keeping previous file", out["errors"]); sys.exit(1)
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print({k: v.get("asOf") for k, v in out["sections"].items()}, "errors:", out["errors"])


if __name__ == "__main__":
    main()
