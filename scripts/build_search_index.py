#!/usr/bin/env python3
"""Build data/search.json: the small index behind the Ctrl+K search on every page.

Reads only files already published in data/. Each item is [kind, label, detail, link].
Deterministic (no timestamp), so an unchanged index produces no commit."""
import json
from pathlib import Path
from urllib.parse import quote

DATA = Path("data")
OUT = DATA / "search.json"


def load(name):
    try:
        return json.loads((DATA / name).read_text(encoding="utf-8"))
    except Exception:
        return None


def build():
    items = []
    p = load("positioning.json")
    for c in (p or {}).get("contracts", []):
        if c.get("sym") and c.get("name"):
            items.append(["cftc", c["name"], f"{c['sym']} · {c.get('group', '')}".strip(" ·"), f"./positioning.html#{quote(c['sym'])}"])
    c = load("crypto.json")
    for r in ((c or {}).get("sections", {}).get("coins", {}) or {}).get("rows", []):
        if len(r) > 2 and r[1] and r[2]:
            items.append(["coin", str(r[2]), f"{r[1]} · locul {r[0]}", f"./crypto.html#{quote(str(r[1]))}"])
    r = (load("rates.json") or {}).get("sections", {})
    for b in (r.get("policy") or {}).get("banks", []):
        if b.get("code") and b.get("bank"):
            items.append(["bank", b["bank"], b.get("country", b["code"]), f"./rates.html#10Y@{quote(b['code'])}"])
    for t in (r.get("curve") or {}).get("tenors", []):
        items.append(["rate", f"Randament SUA {t}", "Curba Treasury", f"./rates.html#{quote(str(t))}"])
    for f in (r.get("fx") or {}).get("currencies", []):
        if f.get("code"):
            items.append(["fx", f"EUR/{f['code']}", f.get("name", ""), "./rates.html"])
    a = ((load("pulse.json") or {}).get("sections", {}).get("attention") or {})
    for t in a.get("topics", []):
        if t.get("id") and t.get("label"):
            items.append(["topic", t["label"], t.get("group", ""), f"./pulse.html#{quote(t['id'])}"])
    w = load("world_markets.json")
    for m in (w or {}).get("markets", []):
        if m.get("iso") and m.get("name") and isinstance(m.get("lat"), (int, float)):
            items.append(["market", m["name"], m.get("country", m["iso"]), f"./earth.html#burse={quote(m['iso'])}"])
    i = ((load("intelligence.json") or {}).get("feeds", {}).get("chokepoints") or {})
    for k in i.get("items", []):
        if k.get("name"):
            items.append(["choke", k["name"], "Strâmtoare · tranzit zilnic", f"./earth.html#cp={quote(k['name'])}"])
    fi = (load("fiscal.json") or {}).get("sections", {})
    seen = set()
    for r in (fi.get("auctions") or {}).get("rows", []):
        if len(r) > 3 and r[1] in ("Bill", "Note", "Bond") and r[2] not in seen:
            seen.add(r[2])
            items.append(["auction", f"Licitații Treasury {r[2]}", "Cerere, rată, cumpărători", f"./fiscal.html#{quote(str(r[2]))}"])
    for r in (fi.get("contracts") or {}).get("recipients", [])[:25]:
        if r and r[0]:
            items.append(["contract", str(r[0]).title(), "Contracte federale SUA, 90 de zile", "./fiscal.html"])
    # Panels and metrics the pages show but no data row names (search "tga", "brent", "xlk", "cpi"...)
    for label, sub, href in [
        ("Contul Trezoreriei (TGA)", "Fiscal · soldul de numerar al Trezoreriei SUA, cash balance", "./fiscal.html#fi-cash"),
        ("Datoria publică SUA", "Fiscal · datorie totală, debt to the penny", "./fiscal.html#fi-debt"),
        ("Lichiditate netă în dolari", "Fiscal · portofoliul Fed − TGA − reverse repo, net liquidity", "./fiscal.html#fi-net"),
        ("Bilanțul Fed (SOMA)", "Fiscal · lichiditate, titluri deținute de Fed", "./fiscal.html#fi-soma"),
        ("Reverse repo (RRP)", "Fiscal · lichiditate parcată la Fed", "./fiscal.html#fi-rrp"),
        ("SOFR", "Fiscal · rata overnight garantată, lichiditate", "./fiscal.html#fi-sofr"),
        ("Contracte federale pe luni", "Fiscal · USAspending", "./fiscal.html#fi-months"),
        ("Petrol WTI și Brent, gaz Henry Hub", "Rates · energie, prețuri spot EIA", "./rates.html#rt-energy"),
        ("Inflație pe țări (CPI, HICP)", "Rates · UE, zona euro, SUA, Marea Britanie, România", "./rates.html#rt-infl"),
        ("Rate reale (dobândă minus inflație)", "Rates · rata băncii centrale minus inflația anuală, pe țări", "./rates.html#rt-real-panel"),
        ("Inflație așteptată 10 ani (breakeven)", "Rates · randament nominal minus real, 10 ani", "./rates.html#rt-hist"),
        ("Curba randamentelor 10 ani − 2 ani", "Rates · spread, inversare", "./rates.html#rt-hist"),
        ("Cursuri valutare BCE", "Rates · EUR/RON, EUR/USD și altele", "./rates.html#rt-fx"),
        ("VIX · volatilitate Cboe", "Imperial Macro · ultima închidere și 30 de zile", "./index.html#macro"),
        ("DXY · indicele dolarului", "Imperial Macro", "./index.html#macro"),
        ("CPI SUA · inflație", "Imperial Macro", "./index.html#macro"),
        ("Rata Fed", "Imperial Macro · interval țintă", "./index.html#macro"),
        ("Calendar economic", "Overview · evenimente oficiale și FOMC", "./index.html#economic-calendar"),
        ("Lățimea pieței Nasdaq-100", "Overview · câte acțiuni cresc, breadth", "./index.html#overview"),
        ("Hartă rotație sectoare", "Jade Markets · sector rotation", "./index.html#heatmap"),
        ("Cutremure USGS", "Earth 3D · seisme magnitudine 2,5+", "./earth.html"),
        ("Incendii NASA FIRMS", "Earth 3D · detecții termice", "./earth.html"),
        ("Sateliți pe orbită", "Earth 3D · ISS, GPS, Starlink", "./earth.html"),
        ("Nave și avioane", "Earth 3D · AIS Baltica, ADS-B", "./earth.html"),
        ("Fear & Greed crypto", "Crypto · frică și lăcomie din 2018", "./crypto.html"),
        ("Dominanța Bitcoin", "Crypto · cota din capitalizare", "./crypto.html#BTC"),
    ]:
        items.append(["panel", label, sub, href])
    for sym, name in [("XLK", "Tehnologie"), ("XLF", "Financiar"), ("XLV", "Sănătate"), ("XLY", "Consum discreționar"), ("XLC", "Comunicații"), ("XLI", "Industrie"),
                      ("XLP", "Consum de bază"), ("XLE", "Energie"), ("XLU", "Utilități"), ("XLRE", "Imobiliare"), ("XLB", "Materiale")]:
        items.append(["panel", f"{sym} · {name}", "Jade Markets · sector S&P 500", "./index.html#heatmap"])
    s = load("sources.json")
    for x in (s or {}).get("sources", []):
        if x.get("name"):
            items.append(["source", x["name"], x.get("group", ""), "./sources.html"])
    return {"version": 1, "items": items}


if __name__ == "__main__":
    idx = build()
    if len(idx["items"]) < 50:
        raise SystemExit("search index too small; keeping the previous file")
    OUT.write_text(json.dumps(idx, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    kinds = {}
    for it in idx["items"]:
        kinds[it[0]] = kinds.get(it[0], 0) + 1
    print("search index:", len(idx["items"]), "items", kinds)
