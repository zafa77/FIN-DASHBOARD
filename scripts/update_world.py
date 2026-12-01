"""World market research snapshots. Daily close, no intraday or futures.
Yahoo Finance via yfinance is a best-effort research source, not a licensed market feed.
All returns are price-only in local index units. Do not use for commercial redistribution.
"""
import json, math
from datetime import datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo
import yfinance as yf
import pandas as pd

OUT=Path("data/world_markets.json")
# Country, index, ticker, exchange-local timezone, conservative close hour, capital/market location.
MARKETS=[
 ("USA","SUA","S&P 500","^GSPC","America/New_York",16, -74.0,40.71),
 ("CAN","Canada","S&P/TSX","^GSPTSE","America/Toronto",16,-79.38,43.65),
 ("BRA","Brazilia","Bovespa","^BVSP","America/Sao_Paulo",18,-46.63,-23.55),
 ("MEX","Mexic","IPC","^MXX","America/Mexico_City",16,-99.13,19.43),
 ("GBR","Regatul Unit","FTSE 100","^FTSE","Europe/London",17,-0.13,51.51),
 ("DEU","Germania","DAX","^GDAXI","Europe/Berlin",18,8.68,50.11),
 ("FRA","Franța","CAC 40","^FCHI","Europe/Paris",18,2.35,48.86),
 ("ESP","Spania","IBEX 35","^IBEX","Europe/Madrid",18,-3.70,40.42),
 ("ITA","Italia","FTSE MIB","FTSEMIB.MI","Europe/Rome",18,9.19,45.46),
 ("CHE","Elveția","SMI","^SSMI","Europe/Zurich",18,8.54,47.38),
 ("NLD","Țările de Jos","AEX","^AEX","Europe/Amsterdam",18,4.90,52.37),
 ("SWE","Suedia","OMX Stockholm 30","^OMX","Europe/Stockholm",18,18.07,59.33),
 ("JPN","Japonia","Nikkei 225","^N225","Asia/Tokyo",16,139.69,35.68),
 ("CHN","China","Shanghai Composite","000001.SS","Asia/Shanghai",16,121.47,31.23),
 ("HKG","Hong Kong","Hang Seng","^HSI","Asia/Hong_Kong",17,114.17,22.32),
 ("IND","India","Nifty 50","^NSEI","Asia/Kolkata",16,72.88,19.08),
 ("KOR","Coreea de Sud","KOSPI","^KS11","Asia/Seoul",16,126.98,37.57),
 ("AUS","Australia","ASX 200","^AXJO","Australia/Sydney",17,151.21,-33.87),
 ("SGP","Singapore","Straits Times","^STI","Asia/Singapore",18,103.82,1.35),
 ("ZAF","Africa de Sud","Top 40","^J200.JO","Africa/Johannesburg",18,28.04,-26.20),
 ("TUR","Turcia","BIST 100","XU100.IS","Europe/Istanbul",19,28.98,41.01),
 ("IDN","Indonezia","Jakarta Composite","^JKSE","Asia/Jakarta",17,106.85,-6.21),
 ("TWN","Taiwan","TAIEX","^TWII","Asia/Taipei",14,121.56,25.03),
]
def summarize(series, spec, now):
    iso,country,name,ticker,tz,hour,lon,lat=spec
    local=now.astimezone(ZoneInfo(tz))
    # Add 30 minutes after conservative exchange close; never treat an unfinished daily bar as final.
    cutoff=local.date() if local.hour*60+local.minute>=hour*60+30 else local.date()-timedelta(days=1)
    rows={}
    for t,v in series.items():
        try:
            d=t.date();v=float(v)
            if d<=cutoff and math.isfinite(v) and v>0:rows[d]=v
        except (ValueError,TypeError):continue
    dates=sorted(rows)
    if len(dates)<2:raise ValueError("insufficient valid closes")
    last=dates[-1]
    if (local.date()-last).days>7:raise ValueError("stale closes")
    value=rows[last]
    def prior(days):
        target=last-timedelta(days=days)
        choices=[d for d in dates if d<=target]
        if not choices or (target-choices[-1]).days>10:return None
        return choices[-1]
    def ret(d):return round(100*(value/rows[d]-1),3) if d else None
    m,y=prior(30),prior(365)
    return {"iso":iso,"country":country,"name":name,"symbol":ticker,"lon":lon,"lat":lat,"asOf":last.isoformat(),"close":round(value,3),"1D":ret(dates[-2]),"1M":ret(m),"1Y":ret(y),"bases":{"1D":dates[-2].isoformat(),"1M":m.isoformat() if m else None,"1Y":y.isoformat() if y else None},"history":[[d.isoformat(),round(rows[d],3)] for d in dates[-65:]]}
def main():
    now=datetime.now(timezone.utc);old=json.loads(OUT.read_text()) if OUT.exists() else {}
    saved={m["iso"]:m for m in old.get("markets",[])}
    errors={};success=0
    for start in range(0,len(MARKETS),8):
        batch=MARKETS[start:start+8]
        try:
            frame=yf.download([x[3] for x in batch],period="18mo",interval="1d",auto_adjust=False,progress=False,threads=True,timeout=25)
            close=frame.get("Close")
            if close is None:raise ValueError("close missing")
            if isinstance(close,pd.Series):close=close.to_frame(name=batch[0][3])
            for spec in batch:
                try:
                    v=summarize(close[spec[3]].dropna(),spec,now)
                    if v["asOf"]<saved.get(spec[0],{}).get("asOf",""):raise ValueError("older observation")
                    saved[spec[0]]=v;success+=1
                except Exception:errors[spec[0]]="Close unavailable or stale"
        except Exception:
            for spec in batch:errors[spec[0]]="Batch unavailable"
    payload={"version":1,"checkedAt":now.isoformat(),"source":"Yahoo Finance via yfinance; daily price-only research data, no live guarantee or commercial redistribution licence","method":"1D previous local close; 1M and 1Y previous close on or before 30/365 calendar days earlier; local index units.","markets":[saved[x[0]] for x in MARKETS if x[0] in saved],"errors":errors,"expected":len(MARKETS)}
    OUT.write_text(json.dumps(payload,ensure_ascii=False,indent=2)+"\n")
    print("World index observations validated",success,"/",len(MARKETS))
if __name__=="__main__":main()
