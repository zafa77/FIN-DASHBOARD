"""Independent, read-only research collectors. No orders, private positions or trading advice."""
import json, math, os, re, time
from datetime import datetime, timezone, timedelta
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from urllib.request import Request, urlopen
from urllib.parse import urlencode
from urllib.error import HTTPError

OUT=Path("data/research_sources.json")
def now():return datetime.now(timezone.utc)
def stamp():return now().isoformat()
def number(x):
    try:
        v=float(x)
        return v if math.isfinite(v) else None
    except (ValueError,TypeError):return None
def get(url,headers=None):
    req=Request(url,headers={"User-Agent":(os.environ.get("SEC_USER_AGENT") or "ZAFA-Research/1.0 (https://github.com/zafa77/FIN-DASHBOARD/issues)") if "sec.gov/" in url else "ZAFA-Research/1.0 (https://github.com/zafa77/FIN-DASHBOARD/issues)","Accept":"application/json",**(headers or {})})
    with urlopen(req,timeout=22) as r:
        raw=r.read(8_000_001)
    if len(raw)>8_000_000:raise ValueError("Response too large")
    return json.loads(raw)
def pack(source,asof,items,history=None):
    if not items:raise ValueError("No matching validated observations")
    return {"source":source,"asOf":asof,"items":items,"history":history or []}
def item(label,value,unit,detail=""):
    return {"label":label,"value":value,"unit":unit,"detail":detail}
def stablecoins():
    data=get("https://stablecoins.llama.fi/stablecoincharts/all")
    rows=[]
    for x in data:
        ts=number(x.get("date"));v=number(x.get("totalCirculatingUSD",{}).get("peggedUSD"))
        if ts and 0<ts<=time.time() and v and v>0:rows.append((ts,v))
    rows=sorted(set(rows))
    if len(rows)<8:raise ValueError("Insufficient supply history")
    t,v=rows[-1];past=[p for p in rows if p[0]<=t-7*86400]
    if not past or time.time()-t>3*86400:raise ValueError("Stale supply history")
    return pack("DefiLlama",datetime.fromtimestamp(t,timezone.utc).isoformat(),[item("USD stablecoin supply",v/1e9,"mld. USD","Capitalizare agregată, nu lichiditate disponibilă pe Nasdaq"),item("Schimbare 7 zile",100*(v/past[-1][1]-1),"%","Față de observația anterioară cu cel puțin 7 zile")],[[datetime.fromtimestamp(t,timezone.utc).isoformat(),v/1e9] for t,v in rows[-60:]])
def crypto():
    key=os.environ.get("COINGECKO_API_KEY","")
    j=get("https://api.coingecko.com/api/v3/global",{"x-cg-demo-api-key":key} if key else {})["data"]
    cap=number(j.get("total_market_cap",{}).get("usd"));dom=number(j.get("market_cap_percentage",{}).get("btc"));change=number(j.get("market_cap_change_percentage_24h_usd"));ts=number(j.get("updated_at"))
    if cap is None or cap<=0 or dom is None or not 0<=dom<=100 or change is None or not ts or not 0<=time.time()-ts<=86400:raise ValueError("Invalid or stale crypto snapshot")
    return pack("CoinGecko",datetime.fromtimestamp(ts,timezone.utc).isoformat(),[item("Crypto market cap",cap/1e12,"tril. USD"),item("Bitcoin dominance",dom,"%"),item("Capitalizare 24h",change,"%")])
def sec():
    # Selected megacaps, recent filing counts only. No inference about purchases/sales.
    ids={"NVDA":1045810,"MSFT":789019,"AAPL":320193,"AMZN":1018724,"META":1326801,"GOOGL":1652044,"TSLA":1318605}
    cutoff=(now().date()-timedelta(days=7)).isoformat();today=now().date().isoformat();rows=[];errors=[]
    for symbol,cik in ids.items():
        try:
            j=get(f"https://data.sec.gov/submissions/CIK{cik:010d}.json")
            a=j["filings"]["recent"];forms=a["form"];dates=a["filingDate"]
            if not isinstance(forms,list) or len(forms)!=len(dates) or not dates:raise ValueError("Invalid SEC filing series")
            matched=[f for f,d in zip(forms,dates) if cutoff<=d<=today and f in ("4","8-K","10-Q","10-K")]
            rows.append(item(symbol,len(matched),"raportări",f"Form 4: {matched.count('4')} · 8-K: {matched.count('8-K')} · 10-Q/K: {matched.count('10-Q')+matched.count('10-K')}"))
        except HTTPError as e:errors.append(symbol+' HTTP '+str(e.code))
        except Exception as e:errors.append(symbol+' '+type(e).__name__)
        time.sleep(.25)
    if not rows:raise ValueError("SEC submissions unavailable: "+", ".join(errors))
    result=pack("SEC EDGAR",stamp(),rows);result["coverage"]=f"{len(rows)}/{len(ids)}";result["errors"]=errors;return result
def probability(x):
    v=number(x)
    return v if v is not None and 0<=v<=1 else None
def poly():
    j=get("https://gamma-api.polymarket.com/public-search?"+urlencode({"q":"Fed rate","events_status":"active","limit_per_type":15}))
    items=[]
    for event in j.get("events",[]):
        for m in event.get("markets",[]):
            title=str(m.get("question",""))
            if not re.search(r"\b(fed|federal reserve)\b",title,re.I) or not re.search(r"\b(rate|rates|cut|hike)\b",title,re.I) or m.get("closed") or not m.get("active"):continue
            outcomes=m.get("outcomes");prices=m.get("outcomePrices")
            if isinstance(outcomes,str):outcomes=json.loads(outcomes)
            if isinstance(prices,str):prices=json.loads(prices)
            if not isinstance(outcomes,list) or not isinstance(prices,list) or len(outcomes)!=2 or len(prices)!=2 or "Yes" not in outcomes:continue
            end=m.get("endDate")
            if not end:continue
            try:
                if datetime.fromisoformat(end.replace("Z","+00:00"))<now():continue
            except ValueError:continue
            p=probability(prices[outcomes.index("Yes")])
            if p is None:continue
            items.append(item(title,100*p,"%","Preț indicativ YES · expirare "+str(end)[:10]+" · nu probabilitate certă"))
    return pack("Polymarket Gamma",stamp(),items[:8])
def kalshi():
    j=get("https://api.elections.kalshi.com/trade-api/v2/markets?"+urlencode({"series_ticker":"KXFED","status":"open","limit":100}))
    items=[]
    for m in j.get("markets",[]):
        title=str(m.get("title",""))
        if not title or m.get("status") not in ("active","open"):continue
        p=probability(m.get("last_price_dollars"))
        if p is None:
            cents=number(m.get("last_price"));p=probability(cents/100) if cents is not None else None
        if p is None:continue
        volume=number(m.get("volume_fp",m.get("volume")))
        if volume is None or volume<=0:continue
        items.append(item(title,100*p,"%","Ultimul preț YES · "+str(m.get("close_time",""))[:10]+" · nu probabilitate certă"))
    return pack("Kalshi public market data",stamp(),items[:10])
def main():
    old=json.loads(OUT.read_text()) if OUT.exists() else {}
    feeds=dict(old.get("feeds",{}));errors={}
    tasks={"stablecoins":stablecoins,"crypto":crypto,"sec":sec,"polymarket":poly,"kalshi":kalshi}
    with ThreadPoolExecutor(max_workers=5) as pool:
        jobs={k:pool.submit(fn) for k,fn in tasks.items()}
        for k,job in jobs.items():
            try:
                feeds[k]=job.result();print(k,len(feeds[k]["items"]),"validated observations")
            except HTTPError as e:errors[k]="HTTP "+str(e.code);print(k,errors[k])
            except Exception as e:errors[k]=type(e).__name__+": "+str(e)[:100];print(k,"unavailable")
    OUT.write_text(json.dumps({"checkedAt":stamp(),"feeds":feeds,"errors":errors},ensure_ascii=False,indent=2)+"\n")
if __name__=="__main__":main()
