"""ZAFA Pulse data: public attention (Wikipedia pageviews) and official announcements.

Attention: daily user pageviews of a fixed list of English Wikipedia articles (Wikimedia REST API, CC0 data).
Each topic is compared only with its own history; views measure reader interest, not sentiment and not money.
Official: latest press items from Federal Reserve, ECB, SEC and EIA feeds (title, link, date only).
Nothing is estimated: a topic or feed that fails is left out, and a section that fails keeps its last good copy.
"""
import json
import re
import statistics
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from urllib.parse import quote
from urllib.request import Request, urlopen

OUT = Path("data/pulse.json")
UA = "ZAFA-Dashboard/1.0 (https://zafa77.github.io/FIN-DASHBOARD/)"
DAYS = 180
BASE = 28

# (id, group, Romanian label, English Wikipedia article)
TOPICS = [
    ("inflation", "Macro", "Inflație", "Inflation"),
    ("recession", "Macro", "Recesiune", "Recession"),
    ("unemployment", "Macro", "Șomaj", "Unemployment"),
    ("rates", "Macro", "Dobânzi", "Interest_rate"),
    ("fed", "Macro", "Federal Reserve", "Federal_Reserve"),
    ("stagflation", "Macro", "Stagflație", "Stagflation"),
    ("yieldcurve", "Macro", "Curba randamentelor", "Yield_curve"),
    ("usdebt", "Macro", "Datoria SUA", "National_debt_of_the_United_States"),
    ("tariff", "Macro", "Tarife vamale", "Tariff"),
    ("tradewar", "Macro", "Război comercial", "Trade_war"),
    ("crash", "Piețe", "Crah bursier", "Stock_market_crash"),
    ("bubble", "Piețe", "Bulă bursieră", "Stock_market_bubble"),
    ("short", "Piețe", "Vânzare în lipsă", "Short_(finance)"),
    ("vix", "Piețe", "VIX", "VIX"),
    ("sp500", "Piețe", "S&P 500", "S&P_500"),
    ("ndx", "Piețe", "Nasdaq-100", "Nasdaq-100"),
    ("gold", "Piețe", "Aur", "Gold_as_an_investment"),
    ("hedgefund", "Piețe", "Fonduri hedge", "Hedge_fund"),
    ("ipo", "Piețe", "Listări (IPO)", "Initial_public_offering"),
    ("bankrun", "Risc", "Retrageri masive din bănci", "Bank_run"),
    ("crisis", "Risc", "Criză financiară", "Financial_crisis"),
    ("bankruptcy", "Risc", "Faliment", "Bankruptcy"),
    ("layoff", "Risc", "Concedieri", "Layoff"),
    ("default", "Risc", "Default", "Default_(finance)"),
    ("cds", "Risc", "Credit default swap", "Credit_default_swap"),
    ("oil", "Energie", "Prețul petrolului", "Price_of_oil"),
    ("opec", "Energie", "OPEC", "OPEC"),
    ("natgas", "Energie", "Gaz natural", "Natural_gas"),
    ("hormuz", "Energie", "Strâmtoarea Hormuz", "Strait_of_Hormuz"),
    ("suez", "Energie", "Canalul Suez", "Suez_Canal"),
    ("nuclear", "Energie", "Energie nucleară", "Nuclear_power"),
    ("uranium", "Energie", "Uraniu", "Uranium"),
    ("sanctions", "Geopolitică", "Sancțiuni", "International_sanctions"),
    ("taiwan", "Geopolitică", "Taiwan", "Taiwan"),
    ("ukraine", "Geopolitică", "Războiul din Ucraina", "Russian_invasion_of_Ukraine"),
    ("scs", "Geopolitică", "Marea Chinei de Sud", "South_China_Sea"),
    ("nato", "Geopolitică", "NATO", "NATO"),
    ("ai", "Tehnologie", "Inteligență artificială", "Artificial_intelligence"),
    ("nvidia", "Tehnologie", "Nvidia", "Nvidia"),
    ("semis", "Tehnologie", "Semiconductori", "Semiconductor"),
    ("chatgpt", "Tehnologie", "ChatGPT", "ChatGPT"),
    ("datacenter", "Tehnologie", "Centre de date", "Data_center"),
    ("tsmc", "Tehnologie", "TSMC", "TSMC"),
    ("quantum", "Tehnologie", "Calcul cuantic", "Quantum_computing"),
    ("bitcoin", "Crypto", "Bitcoin", "Bitcoin"),
    ("ethereum", "Crypto", "Ethereum", "Ethereum"),
    ("stablecoin", "Crypto", "Stablecoin", "Stablecoin"),
    ("crypto", "Crypto", "Criptomonede", "Cryptocurrency"),
]

# (id, name, feed, required link prefix, licence note)
FEEDS = [
    ("fed", "Federal Reserve", "https://www.federalreserve.gov/feeds/press_all.xml", "https://www.federalreserve.gov/", "Public domain (US government work)"),
    ("ecb", "BCE", "https://www.ecb.europa.eu/rss/press.html", "https://www.ecb.europa.eu/", "ECB: free reuse with source"),
    ("sec", "SEC", "https://www.sec.gov/news/pressreleases.rss", "https://www.sec.gov/", "Public domain (US government work)"),
    ("eia", "EIA", "https://www.eia.gov/rss/todayinenergy.xml", "https://www.eia.gov/", "Public domain (US government work)"),
]


def iso(d=None):
    return (d or datetime.now(timezone.utc)).isoformat(timespec="seconds")


def fetch(url, accept="application/json", limit=3_000_000):
    with urlopen(Request(url, headers={"User-Agent": UA, "Accept": accept}), timeout=40) as r:
        raw = r.read(limit + 1)
    if len(raw) > limit:
        raise ValueError("response too large")
    return raw


def series(items, days):
    """Wikimedia items -> list aligned to `days` (ISO dates); a missing day stays None."""
    got = {}
    for x in items:
        ts, v = str(x.get("timestamp", ""))[:8], x.get("views")
        if len(ts) == 8 and isinstance(v, int) and v >= 0:
            got[ts[:4] + "-" + ts[4:6] + "-" + ts[6:8]] = v
    return [got.get(d) for d in days]


def measure(views):
    """Latest day against the topic's own previous 28 days. Returns None when there is not enough history."""
    idx = [i for i, v in enumerate(views) if v is not None]
    if not idx:
        return None
    last = idx[-1]
    prior = [v for v in views[max(0, last - BASE):last] if v is not None]
    if len(prior) < 14:
        return None
    base = statistics.median(prior)
    if base <= 0:
        return None
    week = [v for v in views[max(0, last - 6):last + 1] if v is not None]
    before = [v for v in views[max(0, last - 6 - BASE):max(0, last - 6)] if v is not None]
    wbase = statistics.median(before) if len(before) >= 14 else None
    known = sorted(v for v in views if v is not None)
    below = sum(1 for v in known if v < views[last])
    return {
        "lastIndex": last,
        "last": views[last],
        "base": round(base, 1),
        "ratio": round(views[last] / base, 3),
        "ratio7": round(statistics.mean(week) / wbase, 3) if wbase and len(week) >= 4 else None,
        "pct": round(100 * below / len(known), 1) if len(known) >= 60 else None,
    }


def attention(now=None, read=None):
    now = now or datetime.now(timezone.utc)
    read = read or (lambda u: json.loads(fetch(u)))
    end = now.date() - timedelta(days=1)
    days = [(end - timedelta(days=DAYS - 1 - i)).isoformat() for i in range(DAYS)]
    a, b = days[0].replace("-", "") + "00", days[-1].replace("-", "") + "00"
    topics, failed = [], []
    for tid, group, label, article in TOPICS:
        url = ("https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/"
               + quote(article, safe="") + "/daily/" + a + "/" + b)
        try:
            views = series(read(url).get("items", []), days)
            m = measure(views)
            if not m:
                raise ValueError("not enough history")
            if m["lastIndex"] < DAYS - 5:
                raise ValueError("latest day too old")
            topics.append({"id": tid, "group": group, "label": label, "article": article, "views": views, **m})
        except Exception as e:  # one bad article never stops the rest
            failed.append(tid)
            print("Wikimedia", article, type(e).__name__, str(e)[:120])
    if len(topics) < 20:
        raise ValueError("too few Wikipedia topics: %d" % len(topics))
    as_of = max(days[t["lastIndex"]] for t in topics)
    return {
        "source": "Wikimedia pageviews API, English Wikipedia, daily user views",
        "url": "https://wikimedia.org/api/rest_v1/",
        "licence": "CC0 1.0 (Wikimedia analytics data)",
        "method": "Each article is compared with its own previous 28 days (median). Views are reader interest, not sentiment.",
        "asOf": as_of, "days": days, "topics": topics, "missing": failed,
    }


TAG = re.compile(r"<[^>]+>")


def clean(s, n=220):
    s = re.sub(r"\s+", " ", TAG.sub(" ", s or "")).strip()
    return s if len(s) <= n else s[:n - 1].rstrip() + "…"


def parse_feed(raw, prefix, now, max_items=10, max_age_days=30):
    """RSS 2.0 or RDF items -> [{title, link, date}], newest first; only https links on the publisher's own site."""
    root = ET.fromstring(raw)
    out = []
    for el in root.iter():
        if el.tag.split("}")[-1] != "item":
            continue
        f = {}
        for c in el:
            k = c.tag.split("}")[-1]
            if k in ("title", "link", "pubDate", "date") and k not in f:
                f[k] = "".join(c.itertext()).strip()
        title, link, when = clean(f.get("title")), f.get("link", ""), f.get("pubDate") or f.get("date")
        if not title or not link.startswith(prefix) or any(ch in link for ch in '"<> '):
            continue
        try:
            d = parsedate_to_datetime(when) if f.get("pubDate") else datetime.fromisoformat(when.replace("Z", "+00:00"))
            if d.tzinfo is None:
                d = d.replace(tzinfo=timezone.utc)
            d = d.astimezone(timezone.utc)
        except Exception:
            continue
        if d > now + timedelta(hours=2) or (now - d).days > max_age_days:
            continue
        out.append({"title": title, "link": link, "date": iso(d)})
    out.sort(key=lambda x: x["date"], reverse=True)
    seen, uniq = set(), []
    for x in out:
        if x["link"] not in seen:
            seen.add(x["link"]); uniq.append(x)
    return uniq[:max_items]


def official(now=None, read=None):
    now = now or datetime.now(timezone.utc)
    read = read or (lambda u: fetch(u, "application/rss+xml, application/xml, text/xml"))
    items, sources, errors = [], [], {}
    for fid, name, url, prefix, lic in FEEDS:
        try:
            rows = parse_feed(read(url), prefix, now)
            if not rows:
                raise ValueError("no recent items")
            for r in rows:
                items.append({"src": fid, **r})
            sources.append({"id": fid, "name": name, "url": prefix, "licence": lic, "count": len(rows), "latest": rows[0]["date"]})
        except Exception as e:
            errors[fid] = type(e).__name__ + ": " + str(e)[:140]
            print("Feed", fid, errors[fid])
    if not items:
        raise ValueError("no official feed available")
    items.sort(key=lambda x: x["date"], reverse=True)
    return {"asOf": items[0]["date"], "sources": sources, "items": items, "feedErrors": errors}


def main():
    try:
        prev = json.loads(OUT.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        prev = {}
    sections, errors = dict(prev.get("sections") or {}), {}
    for key, fn in (("attention", attention), ("official", official)):
        try:
            sections[key] = fn()
        except Exception as e:
            errors[key] = type(e).__name__ + ": " + str(e)[:200]
            print(key, "kept previous:", errors[key])
    if not sections:
        raise SystemExit("no section available")
    OUT.write_text(json.dumps({"version": 1, "updatedAt": iso(), "sections": sections, "errors": errors},
                              ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    a = sections.get("attention") or {}
    print("pulse:", len(a.get("topics", [])), "topics, as of", a.get("asOf"), "|", len((sections.get("official") or {}).get("items", [])), "official items | errors", errors)


if __name__ == "__main__":
    main()
