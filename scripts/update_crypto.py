"""ZAFA crypto terminal data: CoinLore top 100 and global stats, alternative.me Fear & Greed history.

Both sources are free, keyless and allow reuse with attribution. No prices are invented: a failed source keeps
its last good section with its own date. A daily snapshot of market-wide numbers is kept so the page builds its
own history over time (only real observations, one per UTC day).
"""
import json
import time
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import Request, urlopen

OUT = Path("data/crypto.json")
UA = "ZAFA-Dashboard/1.0 (https://zafa77.github.io/FIN-DASHBOARD/)"
STABLE = {"USDT", "USDC", "DAI", "FDUSD", "USDE", "PYUSD", "TUSD", "USDD", "FRAX", "USDS", "RLUSD", "USD1", "USDP", "GUSD", "BUSD", "LUSD", "USDB", "USDX", "USD0", "SUSDE", "EURC", "EURS", "XAUT", "PAXG", "BFUSD", "USDF", "USDG"}
# Wrapped, staked or bridged copies of another coin: the same asset counted twice. Flag 2 (stables are 1); both are left out of breadth.
WRAPPED = {"STETH", "WSTETH", "WBTC", "WBETH", "WETH", "WEETH", "RETH", "CBETH", "CBBTC", "BTCB", "LBTC", "SOLVBTC", "EZETH", "RSETH", "METH", "LSETH", "SWETH", "OSETH", "TBTC", "JITOSOL", "MSOL", "BNSOL", "JUPSOL", "WBNB", "WTRX", "WHYPE", "KHYPE", "SUSDS", "SYRUPUSDC", "USDTB", "USDT0", "BSC-USD", "AETHUSDT", "AETHUSDC", "AETHWETH", "AETHWBTC", "AETHWSTETH", "AETHWEETH", "ABASUSDC"}
SNAP_DAYS = 400


def iso():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def get(url):
    with urlopen(Request(url, headers={"User-Agent": UA, "Accept": "application/json"}), timeout=45) as r:
        raw = r.read(4_000_001)
    if len(raw) > 4_000_000:
        raise ValueError("response too large")
    return json.loads(raw)


def fnum(v):
    try:
        x = float(v)
    except (TypeError, ValueError):
        return None
    return x if x == x and abs(x) != float("inf") else None


def coins():
    j = get("https://api.coinlore.net/api/tickers/?start=0&limit=100")
    rows = []
    for c in j.get("data", []):
        price, cap = fnum(c.get("price_usd")), fnum(c.get("market_cap_usd"))
        if price is None or cap is None or cap <= 0:
            continue
        sym = str(c.get("symbol") or "")[:12]
        rows.append([int(c.get("rank") or 0), sym, str(c.get("name") or "")[:40], price,
                     fnum(c.get("percent_change_1h")), fnum(c.get("percent_change_24h")), fnum(c.get("percent_change_7d")),
                     round(cap), round(fnum(c.get("volume24")) or 0), fnum(c.get("csupply")), fnum(c.get("msupply")),
                     1 if sym.upper() in STABLE else 2 if sym.upper() in WRAPPED else 0, str(c.get("nameid") or "")[:40]])
    if len(rows) < 50:
        raise ValueError("CoinLore returned too few coins")
    rows.sort(key=lambda r: r[0] or 999)
    ts = (j.get("info") or {}).get("time")
    as_of = datetime.fromtimestamp(ts, timezone.utc).isoformat(timespec="seconds") if ts else iso()
    return {"source": "CoinLore public API, top 100 by market capitalisation", "licence": "Free public API; attribution to CoinLore",
            "url": "https://www.coinlore.com/cryptocurrency-data-api", "asOf": as_of,
            "fields": ["rank", "symbol", "name", "priceUSD", "ch1h", "ch24h", "ch7d", "mcapUSD", "vol24USD", "circulating", "maxSupply", "stable", "slug"],
            "rows": rows}


def market():
    g = get("https://api.coinlore.net/api/global/")
    g = g[0] if isinstance(g, list) and g else g
    out = {"source": "CoinLore global market statistics", "licence": "Free public API; attribution to CoinLore",
           "url": "https://www.coinlore.com/cryptocurrency-data-api", "asOf": iso(),
           "mcap": fnum(g.get("total_mcap")), "volume": fnum(g.get("total_volume")), "btcD": fnum(g.get("btc_d")), "ethD": fnum(g.get("eth_d")),
           "mcapChange": fnum(g.get("mcap_change")), "volumeChange": fnum(g.get("volume_change")), "avgChange": fnum(g.get("avg_change_percent")),
           "coins": int(g.get("coins_count") or 0), "markets": int(g.get("active_markets") or 0)}
    if not out["mcap"] or out["btcD"] is None:
        raise ValueError("CoinLore global incomplete")
    return out


def fear_greed():
    j = get("https://api.alternative.me/fng/?limit=0&format=json")
    pts = {}
    for d in j.get("data", []):
        try:
            t = datetime.fromtimestamp(int(d["timestamp"]), timezone.utc).date().isoformat()
            v = int(d["value"])
        except (KeyError, ValueError, TypeError):
            continue
        if 0 <= v <= 100:
            pts[t] = v
    if len(pts) < 365:
        raise ValueError("Fear & Greed history too short")
    dates = sorted(pts)
    return {"source": "Crypto Fear & Greed Index, alternative.me", "licence": "Free API; attribution to alternative.me shown next to the data",
            "url": "https://alternative.me/crypto/fear-and-greed-index/", "asOf": dates[-1], "dates": dates, "values": [pts[d] for d in dates]}


HIST = (("BTC", "bitcoin"), ("ETH", "ethereum"))


def history_rows(j):
    """Daily points from a CoinGecko market_chart answer: one value per UTC day, the last one seen."""
    pts = {}
    for row in j.get("prices") or []:
        try:
            ts, v = row[0], fnum(row[1])
        except (TypeError, IndexError):
            continue
        if v and v > 0:
            pts[datetime.fromtimestamp(ts / 1000, timezone.utc).date().isoformat()] = round(v, 2)
    dates = sorted(pts)
    return dates, [pts[d] for d in dates]


def history():
    items = []
    for i, (sym, cid) in enumerate(HIST):
        if i:
            time.sleep(3)   # keyless public endpoint: stay far below its limit
        dates, values = history_rows(get(f"https://api.coingecko.com/api/v3/coins/{cid}/market_chart?vs_currency=usd&days=365&interval=daily"))
        if len(dates) < 200:
            raise ValueError(sym + " history too short")
        items.append({"sym": sym, "dates": dates, "values": values})
    return {"source": "CoinGecko, prețuri zilnice pe un an (BTC, ETH)", "licence": "API public gratuit, cu atribuire; uz personal",
            "url": "https://www.coingecko.com/", "asOf": max(x["dates"][-1] for x in items), "items": items}


def snapshot(old, sec):
    """One real observation per UTC day of market-wide numbers; never back-filled."""
    snaps = [s for s in (old.get("snapshots") or []) if isinstance(s, dict) and s.get("date")]
    c, m, f = sec.get("coins"), sec.get("market"), sec.get("fng")
    if not c or not m:
        return snaps
    rows = c["rows"]
    ch = sorted(r[5] for r in rows if r[5] is not None and not r[11])
    by = {r[1]: r for r in rows}
    s = {"date": c["asOf"][:10], "mcap": m["mcap"], "volume": m["volume"], "btcD": m["btcD"], "ethD": m["ethD"],
         "up24": sum(1 for x in ch if x > 0), "n24": len(ch), "median24": ch[len(ch) // 2] if ch else None,
         "stableShare": round(100 * sum(r[7] for r in rows if r[11]) / m["mcap"], 3),
         "btc": by["BTC"][3] if "BTC" in by else None, "eth": by["ETH"][3] if "ETH" in by else None,
         "fng": f["values"][-1] if f else None}
    snaps = [x for x in snaps if x["date"] != s["date"]] + [s]
    snaps.sort(key=lambda x: x["date"])
    return snaps[-SNAP_DAYS:]


def main():
    old = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {}
    sec = dict(old.get("sections") or {})
    errors = {}
    for k, fn in (("coins", coins), ("market", market), ("fng", fear_greed), ("history", history)):
        try:
            v = fn()
            if v["asOf"] < (sec.get(k) or {}).get("asOf", ""):
                raise ValueError("Source older than stored observation")
            sec[k] = v
            print(k, v["asOf"])
        except Exception as e:
            errors[k] = f"{type(e).__name__}: {e}"[:200]
            print(k, "unavailable", errors[k])
    if not sec:
        raise SystemExit("no crypto data at all")
    payload = {"version": 1, "checkedAt": iso(), "sections": sec, "snapshots": snapshot(old, sec), "errors": errors}
    OUT.parent.mkdir(exist_ok=True)
    tmp = OUT.with_suffix(".tmp")
    tmp.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    tmp.replace(OUT)


if __name__ == "__main__":
    main()
