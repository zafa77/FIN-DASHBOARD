"""Builds data/sources.json: one register of every data source the site uses, with the
date actually found in the published data file. No network access; reads data/*.json only.
The `commercial` field is the maintainer's reading of each provider's public terms on the
`reviewed` date, not legal advice."""
import json
from datetime import datetime, timezone
from pathlib import Path

OUT = Path("data/sources.json")
REVIEWED = "2026-12-17"
# commercial: yes = allowed, attribution at most; cond = allowed with stated conditions;
# no = personal / non-commercial only; own = the owner's own account, never published.
# (id, group, name, feeds what, pages, licence, commercial, note, url, file, path, error key, max age hours)
R = [
 ("cftc","Piețe","CFTC, Commitments of Traders","Poziționarea speculatorilor pe 44 de piețe futures",["Positioning","Earth · Legături"],"Lucrare a guvernului SUA, domeniu public","yes","","https://www.cftc.gov/MarketReports/CommitmentsofTraders/index.htm","positioning.json","asOf",None,24*11),
 ("yahoo","Piețe","Yahoo Finance","Indici bursieri pe țări, lățimea Nasdaq-100, sesiuni NQ pentru cercetare",["Acasă","Quant Monitor","Earth 3D · Burse"],"Termenii Yahoo: uz personal","no","Pentru uz comercial e nevoie de o licență de date plătită.","https://finance.yahoo.com/","world_markets.json","checkedAt","*",24*4),
 ("cboe","Piețe","Cboe","Închideri VIX, VIX9D, VIX3M, VVIX, OVX",["Acasă","Earth · Legături"],"Termenii Cboe: uz personal, fără redistribuire comercială","no","","https://www.cboe.com/tradable_products/vix/vix_historical_data/","vix_30d.json","asOf",None,24*5),
 ("ssga","Piețe","State Street (SPDR)","Randamentul sectoarelor și ponderile SPY",["Jade Markets"],"Termenii State Street: uz informativ","no","","https://www.ssga.com/","sector_performance.json","asOf",None,24*5),
 ("tradingview","Piețe","TradingView","Graficele și cotațiile din widgeturi",["Acasă"],"Widgeturi oficiale, afișate de TradingView cu atribuire","cond","Datele rămân la TradingView; site-ul nu le stochează.","https://www.tradingview.com/widget/",None,None,None,None),
 ("fed","Rate și macro","Federal Reserve Board, H.15","Curba randamentelor SUA, rata Fed, randamente reale",["Rates"],"Domeniu public; se citează Board-ul","yes","","https://www.federalreserve.gov/releases/h15/","rates.json","sections.curve.asOf","curve",24*6),
 ("bis","Rate și macro","BIS","Ratele de politică ale 39 de bănci centrale",["Rates"],"Termenii BIS: se citează BIS ca sursă","yes","","https://data.bis.org/topics/CBPOL","rates.json","sections.policy.asOf","policy",24*10),
 ("infl","Rate și macro","Eurostat, BLS, ONS","Inflația anuală: UE, zona euro, 27 de țări, SUA, Marea Britanie",["Rates"],"Eurostat: reutilizare liberă cu sursa; BLS: domeniu public; ONS: Open Government Licence","yes","","https://ec.europa.eu/eurostat","rates.json","sections.inflation.asOf","inflation",24*75),
 ("ecb","Rate și macro","Banca Centrală Europeană","14 cursuri de referință față de euro; DXY orientativ",["Rates","Acasă"],"Statistici BCE: reutilizare liberă, comercială sau nu","yes","","https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/","rates.json","sections.fx.asOf","fx",24*5),
 ("eia","Rate și macro","U.S. EIA","Petrol WTI și Brent, gaz Henry Hub; cererea orară de electricitate",["Rates","Earth · Legături"],"Domeniu public; se citează EIA","yes","","https://www.eia.gov/opendata/","rates.json","sections.energy.asOf","energy",24*9),
 ("treasury-auctions","Rate și macro","U.S. Treasury, licitații","Fiecare licitație de titluri de stat: cerere, rată, cumpărători",["Fiscal"],"Lucrare a guvernului SUA, domeniu public","yes","Setul de date poate fi în urmă cu câteva săptămâni.","https://fiscaldata.treasury.gov/datasets/treasury-securities-auctions-data/","fiscal.json","sections.auctions.asOf","auctions",24*14),
 ("treasury-debt","Rate și macro","U.S. Treasury, datorie și cash","Datoria publică zilnică și soldul contului Trezoreriei (TGA)",["Fiscal"],"Lucrare a guvernului SUA, domeniu public","yes","","https://fiscaldata.treasury.gov/datasets/debt-to-the-penny/","fiscal.json","sections.debt.asOf","debt",24*6),
 ("nyfed","Rate și macro","Fed New York, date de piață","Portofoliul Fed (SOMA), reverse repo și rata SOFR",["Fiscal"],"Date publice NY Fed","no","Termenii de reutilizare nu au putut fi citiți automat; tratat ca necomercial până la verificare.","https://www.newyorkfed.org/markets/data-hub","fiscal.json","sections.liquidity.asOf","liquidity",24*5),
 ("us-calendar","Rate și macro","Calendar oficial SUA","Programul publicărilor: Federal Reserve, BEA, Census (fără prognoze)",["Dragon Command"],"Lucrare a guvernului SUA, domeniu public","yes","BLS refuză cererile automate: CPI și locurile de muncă lipsesc.","https://www.federalreserve.gov/newsevents/calendar.htm","calendar.json","checkedAt","*",24*2),
 ("usaspending-totals","Rate și macro","USAspending, totaluri","Contracte federale pe agenții, companii, industrii și luni",["Fiscal"],"Lucrare a guvernului SUA, domeniu public","yes","Obligații raportate, nu plăți; ultimele luni sunt incomplete.","https://www.usaspending.gov/","fiscal.json","sections.contracts.asOf","contracts",24*4),
 ("macro","Rate și macro","BLS și New York Fed","Inflația CPI SUA și intervalul țintă al Fed",["Acasă"],"Domeniu public","yes","FRED e folosit doar ca rezervă; termenii FRED limitează uzul comercial.","https://www.bls.gov/cpi/","macro_indicators.json","updatedAt",None,24*4),
 ("celestrak","Lume","CelesTrak","Elementele orbitale pentru ~12.800 de sateliți",["Earth"],"Date publice ale U.S. Space Force, distribuite de CelesTrak","cond","Fără licență scrisă publicată; de confirmat cu CelesTrak înainte de uz comercial.","https://celestrak.org/NORAD/documentation/gp-data-formats.php","satellites.json","updatedAt",None,30),
 ("firms","Lume","NASA FIRMS","Detecțiile termice din ultimele 24 de ore",["Earth","Acasă"],"Date NASA, reutilizare liberă cu atribuire","yes","","https://firms.modaps.eosdis.nasa.gov/","fires.json","asOf",None,8),
 ("gibs","Lume","NASA GIBS","Imaginile Blue Marble și luminile de noapte Black Marble",["Earth","Acasă"],"Date NASA, reutilizare liberă cu atribuire","yes","","https://www.earthdata.nasa.gov/engage/open-data-services-software/earthdata-developer-portal/gibs-api",None,None,None,None),
 ("s2","Lume","Sentinel-2 cloudless 2016, EOX","Imaginea detaliată la zoom mare",["Earth"],"CC BY 4.0 (conține date Copernicus Sentinel modificate, 2016)","yes","Edițiile de după 2016 sunt doar necomerciale și nu sunt folosite.","https://s2maps.eu/",None,None,None,None),
 ("usgs","Lume","USGS","Cutremure de magnitudine 2,5+ din ultimele 7 zile",["Earth"],"Lucrare a guvernului SUA, domeniu public","yes","","https://earthquake.usgs.gov/earthquakes/feed/","quakes.json","asOf",None,12),
 ("fintraffic","Lume","Fintraffic","Pozițiile navelor din Marea Baltică",["Earth","Acasă"],"CC BY 4.0","yes","","https://www.digitraffic.fi/en/marine-traffic/","mobility.json","feeds.ships.asOf","ships",2),
 ("adsb","Lume","adsb.lol","Avioane mari de linie în jurul a 16 aeroporturi",["Earth","Acasă"],"ODbL 1.0","cond","Cere atribuire, iar baza de date derivată rămâne deschisă sub aceeași licență.","https://www.adsb.lol/docs/open-data/api/","mobility.json","feeds.aircraft.asOf","aircraft",2),
 ("portwatch","Lume","IMF PortWatch","Tranzitele prin 28 de strâmtori și escalele în porturi",["Earth","Earth · Legături","Acasă"],"Termenii IMF: uz necomercial","no","","https://portwatch.imf.org/","intelligence.json","feeds.chokepoints.asOf","chokepoints",24*9),
 ("noaa","Lume","NOAA / National Weather Service","Alertele meteo severe active în SUA",["Earth · Legături","Acasă"],"Lucrare a guvernului SUA, domeniu public","yes","","https://www.weather.gov/documentation/services-web-api","intelligence.json","feeds.weather.asOf","weather",12),
 ("eia930","Lume","U.S. EIA, Form 930","Cererea orară de electricitate pe regiuni",["Earth · Legături","Acasă"],"Domeniu public; se citează EIA","yes","","https://www.eia.gov/electricity/gridmonitor/","intelligence.json","feeds.energy.asOf","energy",14),
 ("tsa","Lume","TSA","Pasagerii verificați zilnic în aeroporturile SUA",["Earth · Legături","Acasă"],"Lucrare a guvernului SUA, domeniu public","yes","","https://www.tsa.gov/travel/passenger-volumes","intelligence.json","feeds.passengers.asOf","passengers",24*5),
 ("usaspending","Lume","USAspending","Contracte federale mari din ultimele 45 de zile",["Acasă"],"Lucrare a guvernului SUA, domeniu public","yes","","https://www.usaspending.gov/","intelligence.json","feeds.contracts.asOf","contracts",24*6),
 ("wikimedia","Lume","Wikimedia","Atenția publicului: vizualizări zilnice de pagini",["Acasă"],"Date de trafic CC0","yes","","https://wikimedia.org/api/rest_v1/","intelligence.json","feeds.attention.asOf","attention",24*4),
 ("fedrss","Lume","Federal Reserve, comunicate","Titlurile comunicatelor oficiale",["Acasă"],"Domeniu public","yes","","https://www.federalreserve.gov/feeds/feeds.htm","intelligence.json","feeds.official.asOf","official",12),
 ("wikimedia-pulse","Lume","Wikimedia, 48 de subiecte","Atenția publicului pe subiecte economice, 180 de zile",["Puls"],"Date de trafic CC0","yes","","https://wikimedia.org/api/rest_v1/","pulse.json","sections.attention.asOf","attention",24*3),
 ("press-official","Lume","Comunicate Fed, BCE, SEC, EIA","Titlul, data și linkul comunicatelor oficiale",["Puls"],"Fed, SEC, EIA: domeniu public; BCE: reutilizare liberă cu sursa","yes","Afișăm doar titlul și linkul către pagina instituției.","https://www.federalreserve.gov/feeds/feeds.htm","pulse.json","sections.official.asOf","official",24*4),
 ("naturalearth","Lume","Natural Earth","Contururile țărilor pe glob",["Acasă","Earth"],"Domeniu public","yes","","https://www.naturalearthdata.com/",None,None,None,None),
 ("coinlore","Crypto","CoinLore","Primele 100 de monede și statisticile pieței",["Crypto"],"API public gratuit, cu atribuire","yes","","https://www.coinlore.com/cryptocurrency-data-api","crypto.json","sections.coins.asOf","coins",8),
 ("fng","Crypto","alternative.me","Indicele Fear & Greed, zilnic din 2018",["Crypto"],"API gratuit; atribuire afișată lângă date","yes","","https://alternative.me/crypto/fear-and-greed-index/","crypto.json","sections.fng.asOf","fng",48),
 ("coingecko","Crypto","CoinGecko","Prețurile zilnice BTC și ETH pe un an; capitalizarea globală în pagina de cercetare",["Crypto","Acasă · Cercetare"],"Plan gratuit: uz personal, cu atribuire","no","În Crypto doar graficul de preț BTC/ETH.","https://www.coingecko.com/en/api","research_sources.json","feeds.crypto.asOf","crypto",8),
 ("defillama","Crypto","DefiLlama","Capitalizarea stablecoin-urilor",["Acasă · Cercetare"],"Termenii DefiLlama pentru API-ul gratuit","no","","https://defillama.com/docs/api","research_sources.json","feeds.stablecoins.asOf","stablecoins",48),
 ("predict","Crypto","Polymarket și Kalshi","Probabilități din piețe de predicție",["Acasă · Cercetare"],"Termenii platformelor: uz informativ","no","Doar afișare; Polymarket nu e accesibil din România.","https://docs.polymarket.com/","research_sources.json","feeds.kalshi.asOf","kalshi",8),
 ("capital","Cont propriu","Capital.com, cont demo","Starea conexiunii CFD; graficul privat",["Terminal privat"],"Contul proprietarului","own","Pe site apare doar starea conexiunii; cotațiile nu se publică.","https://capital.com/","cfd_connection.json","checkedAt",None,24*4),
]
WAITING = [
 ("SEC EDGAR, Form 4","Tranzacțiile directorilor de companii","Lucrare a guvernului SUA, domeniu public","SEC cere un contact declarat: secretul SEC_USER_AGENT pe GitHub."),
 ("Kystverket prin BarentsWatch","Navele de pe coasta Norvegiei","NLOD 2.0","Cere un cont gratuit BarentsWatch și două secrete pe GitHub."),
]

def dig(o, path):
    for k in path.split("."):
        if not isinstance(o, dict) or k not in o: return None
        o = o[k]
    return o

def parse(v):
    """Accepts YYYY-MM, YYYY-MM-DD or ISO date-time; returns (iso string as published, epoch seconds or None)."""
    if not isinstance(v, str) or not v: return None, None
    s = v.strip()
    try:
        if len(s) == 7: t = datetime(int(s[:4]), int(s[5:7]), 1, tzinfo=timezone.utc)
        elif len(s) == 10: t = datetime(int(s[:4]), int(s[5:7]), int(s[8:10]), tzinfo=timezone.utc)
        else:
            t = datetime.fromisoformat(s.replace("Z", "+00:00"))
            if t.tzinfo is None: t = t.replace(tzinfo=timezone.utc)
        return s, t.timestamp()
    except ValueError:
        return s, None

def highlights(cache):
    """A few headline figures for the home page cards, copied from the published files with their dates.
    A figure that cannot be read is simply left out; nothing is estimated."""
    H = {}
    def load(f):
        return cache.get(f)
    try:
        q = load("quakes.json"); f = load("fires.json"); sat = load("satellites.json")
        e = {}
        if sat and isinstance(sat.get("sats"), list): e["satellites"] = len(sat["sats"])
        if q and isinstance(q.get("events"), list) and q["events"]:
            e["quakes"] = len(q["events"]); e["maxMag"] = max(x[3] for x in q["events"] if isinstance(x[3], (int, float)))
        if f and isinstance(f.get("detections"), int): e["fires"] = f["detections"]
        if e: e["asOf"] = (q or {}).get("asOf") or (f or {}).get("asOf"); H["earth"] = e
    except (KeyError, TypeError, ValueError, IndexError): pass
    try:
        p = load("positioning.json")
        H["positioning"] = {"markets": len(p["contracts"]), "weeks": len(p["weeks"]), "asOf": p["asOf"]}
    except (KeyError, TypeError): pass
    try:
        r = load("rates.json")["sections"]; c = r["curve"]; i = c["tenors"].index("10Y"); j = c["tenors"].index("2Y")
        row = c["values"][-1]
        h = {"us10y": row[i], "us2y": row[j], "asOf": c["dates"][-1]}
        for cur in r.get("fx", {}).get("currencies", []):
            if cur.get("code") == "RON" and cur.get("values"): h["eurron"] = cur["values"][-1]; h["fxAsOf"] = cur.get("asOf")
        H["rates"] = h
    except (KeyError, TypeError, ValueError, IndexError): pass
    try:
        fi = load("fiscal.json")["sections"]
        h = {"debt": fi["debt"]["total"][-1], "asOf": fi["debt"]["asOf"]}
        if fi.get("cash") and fi["cash"].get("tga"): h["tga"] = fi["cash"]["tga"][-1]
        H["fiscal"] = h
    except (KeyError, TypeError, ValueError, IndexError): pass
    try:
        a = load("pulse.json")["sections"]["attention"]; best = None
        for t in a["topics"]:
            v = [x for x in t.get("views", []) if isinstance(x, (int, float))]
            if len(v) < 29: continue
            base = sorted(v[-29:-1])[14]
            if base >= 300 and (best is None or v[-1] / base > best[1]): best = (t["label"], v[-1] / base)   # same volume floor as the Puls page
        if best: H["pulse"] = {"topic": best[0], "ratio": round(best[1], 2), "topics": len(a["topics"]), "asOf": a["asOf"]}
    except (KeyError, TypeError, ValueError, IndexError): pass
    try:
        c = load("crypto.json")["sections"]
        btc = next(x for x in c["coins"]["rows"] if x[1] == "BTC")
        h = {"btc": btc[3], "btc24h": btc[5], "asOf": c["coins"]["asOf"]}
        if c.get("fng") and c["fng"].get("values"): h["fng"] = c["fng"]["values"][-1]; h["fngAsOf"] = c["fng"]["dates"][-1]
        H["crypto"] = h
    except (KeyError, TypeError, ValueError, IndexError, StopIteration): pass
    H["board"] = board(load)
    H["extremes"] = extremes(load)
    return H

def extremes(load):
    """What is far from its own normal right now, read only from published files: speculator positioning in the top or
    bottom 5% of its 3-year range, attention at 1.5x its 28-day median or more, Fear & Greed at 20 or below / 80 or above.
    An empty list is a valid answer; nothing is estimated."""
    E = []
    try:
        p = load("positioning.json"); found = []
        for c in p["contracts"]:
            net = [((a - b) / o * 100 if o else None) for a, b, o in zip(c["specLong"], c["specShort"], c["oi"])]
            v = net[-1] if net else None; hist = [x for x in net if x is not None]
            if v is None or len(hist) < 52: continue
            pr = round(100 * (sum(1 for x in hist if x <= v) - 1) / (len(hist) - 1))
            if pr >= 95 or pr <= 5: found.append((abs(pr - 50), c, pr))
        for _, c, pr in sorted(found, key=lambda t: -t[0])[:4]:
            E.append({"kind": "cftc", "label": c["name"], "text": "speculatori " + ("în vârful" if pr >= 95 else "la baza") + " intervalului pe 3 ani · p%d" % pr, "href": "./positioning.html#" + c["sym"], "asOf": str(p["asOf"])[:10]})
    except (KeyError, TypeError, ValueError, IndexError, ZeroDivisionError): pass
    try:
        a = load("pulse.json")["sections"]["attention"]; hot = []
        for t in a["topics"]:
            v = [x for x in t.get("views", []) if isinstance(x, (int, float))]
            if len(v) < 29: continue
            base = sorted(v[-29:-1])[14]
            if base >= 300 and v[-1] / base >= 1.5: hot.append((v[-1] / base, t))
        for r, t in sorted(hot, key=lambda x: -x[0])[:2]:
            E.append({"kind": "puls", "label": t["label"], "text": ("atenție ×%.2f față de normal" % r).replace(".", ","), "href": "./pulse.html#" + t["id"], "asOf": str(a["asOf"])[:10]})
    except (KeyError, TypeError, ValueError, IndexError): pass
    try:
        f = load("crypto.json")["sections"].get("fng") or {}
        if f.get("values"):
            v = f["values"][-1]
            if isinstance(v, (int, float)) and (v <= 20 or v >= 80):
                E.append({"kind": "crypto", "label": "Fear & Greed", "text": "%d · %s" % (v, "frică extremă" if v <= 20 else "lăcomie extremă"), "href": "./crypto.html", "asOf": str(f["dates"][-1])[:10]})
    except (KeyError, TypeError, ValueError, IndexError): pass
    return E

def board(load):
    """Six headline figures with a short real history each, for the first screen of the home page.
    Every value is the last one in a published file; a figure that cannot be read is left out."""
    B = []
    def tail(v, n=60):
        return [round(x, 4) for x in v[-n:] if isinstance(x, (int, float))]
    def add(i, label, value, fmt, as_of, href, series, note=""):
        if isinstance(value, (int, float)) and as_of:
            B.append({"id": i, "label": label, "value": value, "fmt": fmt, "asOf": str(as_of)[:10], "href": href, "series": series if len(series) >= 10 else [], "note": note})
    try:
        c = load("rates.json")["sections"]["curve"]; j = c["tenors"].index("10Y")
        add("us10y", "SUA 10 ani", c["values"][-1][j], "pct2", c["dates"][-1], "./rates.html#10Y", tail([r[j] for r in c["values"]]))
    except (KeyError, TypeError, ValueError, IndexError): pass
    try:
        for cur in load("rates.json")["sections"]["fx"]["currencies"]:
            if cur.get("code") == "RON": add("eurron", "EUR/RON", cur["values"][-1], "n4", cur["dates"][-1], "./rates.html", tail(cur["values"]))
    except (KeyError, TypeError, ValueError, IndexError): pass
    try:
        c = load("crypto.json")["sections"]; btc = next(x for x in c["coins"]["rows"] if x[1] == "BTC")
        add("btc", "Bitcoin", btc[3], "usd0", c["coins"]["asOf"], "./crypto.html#BTC", [], ("24 h: %+.1f%%" % btc[5]).replace(".", ",") if isinstance(btc[5], (int, float)) else "")
        f = c.get("fng") or {}
        if f.get("values"): add("fng", "Fear & Greed", f["values"][-1], "int", f["dates"][-1], "./crypto.html", tail(f["values"]))
    except (KeyError, TypeError, ValueError, IndexError, StopIteration): pass
    try:
        d = load("fiscal.json")["sections"]["debt"]
        add("debt", "Datoria SUA", d["total"][-1], "tril2", d["dates"][-1], "./fiscal.html", tail(d["total"]))
    except (KeyError, TypeError, ValueError, IndexError): pass
    try:
        p = load("positioning.json"); nq = next(c for c in p["contracts"] if c["sym"] == "NQ")
        net = [(a - b) / o * 100 for a, b, o in zip(nq["specLong"], nq["specShort"], nq["oi"]) if o]
        add("nq", "Nasdaq · speculatori", round(net[-1], 2), "signed1", p["asOf"], "./positioning.html#NQ", tail(net), "net, % din contracte")
    except (KeyError, TypeError, ValueError, IndexError, StopIteration): pass
    return B

def build(now=None, base=Path("data")):
    now = now or datetime.now(timezone.utc)
    cache = {}
    rows = []
    try: orbit_failed = bool(json.loads((base / "intelligence.json").read_text(encoding="utf-8")).get("errors", {}).get("orbit"))
    except (OSError, ValueError, AttributeError): orbit_failed = False
    for (sid, group, name, what, pages, lic, com, note, url, f, path, ek, max_h) in R:
        row = {"id": sid, "group": group, "name": name, "what": what, "pages": pages, "licence": lic,
               "commercial": com, "note": note, "url": url, "file": f, "asOf": None, "state": "static"}
        if f:
            if f not in cache:
                try: cache[f] = json.loads((base / f).read_text(encoding="utf-8"))
                except (OSError, ValueError): cache[f] = None
            d = cache[f]
            if d is None:
                row["state"] = "missing"
            else:
                raw, ts = parse(dig(d, path))
                row["asOf"] = raw
                errs = d.get("errors")
                err = bool(errs) if ek == "*" else (isinstance(errs, dict) and ek and errs.get(ek))   # "*": any failed part counts
                if raw is None: row["state"] = "missing"
                elif err or (sid == "firms" and orbit_failed): row["state"] = "kept"      # last good data kept, last refresh failed
                elif ts is not None and max_h and (now.timestamp() - ts) > max_h * 3600: row["state"] = "late"
                else: row["state"] = "ok"
                row["maxAgeHours"] = max_h
        rows.append(row)
    for f in ("quakes.json", "fires.json", "satellites.json", "positioning.json", "rates.json", "crypto.json", "fiscal.json", "pulse.json"):
        if f not in cache:
            try: cache[f] = json.loads((base / f).read_text(encoding="utf-8"))
            except (OSError, ValueError): cache[f] = None
    hl = highlights(cache)
    hl["sources"] = {"count": len(rows), "fresh": sum(1 for r in rows if r["state"] == "ok"), "dated": sum(1 for r in rows if r["file"])}
    return {"version": 1, "builtAt": now.replace(microsecond=0).isoformat(), "reviewed": REVIEWED, "highlights": hl,
            "sources": rows, "waiting": [{"name": a, "what": b, "licence": c, "need": d} for a, b, c, d in WAITING]}

def main():
    out = build()
    tmp = OUT.with_suffix(".tmp")
    tmp.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    tmp.replace(OUT)
    c = {}
    for r in out["sources"]: c[r["state"]] = c.get(r["state"], 0) + 1
    print(len(out["sources"]), "sources", c)

if __name__ == "__main__": main()
