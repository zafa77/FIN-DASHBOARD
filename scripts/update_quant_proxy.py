"""Delayed NQ futures research: only normalized session checkpoints, no raw quotes.
CFD baseline is not calibrated for NQ futures; no first-passage probabilities.
"""
import json, math
from datetime import datetime, timedelta, time, timezone
from pathlib import Path
from zoneinfo import ZoneInfo
import yfinance as yf

OUT=Path("data/quant_proxy.json")
ET=ZoneInfo("America/New_York")

def checkpoints(frame, start, end, now, step=1):
    frame=frame[(frame.index>=start)&(frame.index<end)&(frame.index+timedelta(minutes=step)<=now)]
    frame=frame.dropna(subset=["Open","High","Low","Close"]).sort_index()
    if frame.empty or frame.index[0]!=start or frame.index.has_duplicates:
        return None
    o=float(frame.iloc[0]["Open"])
    if not math.isfinite(o) or o<=0:return None
    h=l=o
    path=[[0,0,0]]
    for i,(stamp,row) in enumerate(frame.iterrows()):
        if stamp!=start+timedelta(minutes=i*step):break
        hi,lo,c=map(float,(row["High"],row["Low"],row["Close"]))
        if not all(math.isfinite(x) and x>0 for x in (hi,lo,c)) or hi<lo:break
        h=max(h,hi);l=min(l,lo)
        if (i+1)*step%5==0:path.append([(i+1)*step,round(100*math.log(c/o),4),round(100*(h-l)/o,4)])
    if len(path)<2:return None
    return {"start":start.isoformat(),"dataAsOf":(start+timedelta(minutes=path[-1][0])).isoformat(),"path":path}

def main():
    now=datetime.now(ET)
    m=now.hour*60+now.minute
    d=now.date()+timedelta(days=int(m>=1260))
    if d.weekday()>4 or 960<=m<1260:
        print("Outside tracked session")
        return
    frame=yf.Ticker("NQ=F").history(period="2d",interval="1m",auto_adjust=False,prepost=True,raise_errors=False,timeout=35)
    m1_ok=frame is not None and not frame.empty and frame.index.tz is not None
    if m1_ok:frame.index=frame.index.tz_convert(ET)
    else:print("NQ M1 unavailable; trying M5")
    end=datetime.combine(d,time(16),ET)
    ext=datetime.combine(d-timedelta(days=1),time(21),ET)
    rth=datetime.combine(d,time(9,30),ET)
    sessions={k:v for k,v in (("extended",checkpoints(frame,ext,end,now)),("rth",checkpoints(frame,rth,end,now))) if v} if m1_ok else {}
    latest=[]
    if m1_ok:
        closed=frame.index[frame.index+timedelta(minutes=1)<=now]
        if len(closed):latest.append(closed.max()+timedelta(minutes=1))
    # A missing one-minute record can truncate the path. Try complete native five-minute bars.
    try:
        fallback=yf.Ticker("NQ=F").history(period="2d",interval="5m",auto_adjust=False,prepost=True,raise_errors=False,timeout=35)
        if fallback is not None and not fallback.empty and fallback.index.tz is not None:
            fallback.index=fallback.index.tz_convert(ET)
            closed=fallback.index[fallback.index+timedelta(minutes=5)<=now]
            if len(closed):latest.append(closed.max()+timedelta(minutes=5))
            for k,start in (("extended",ext),("rth",rth)):
                alt=checkpoints(fallback,start,end,now,5)
                if alt and (k not in sessions or len(alt["path"])>len(sessions[k]["path"])):
                    sessions[k]=alt
    except Exception as exc:
        print("Five-minute fallback unavailable:",exc)
    if not sessions:raise RuntimeError("No complete NQ session checkpoint")
    if latest:
        print("Latest closed provider bar",max(latest).isoformat())
    payload={"version":1,"symbol":"NQ=F","dataType":"delayed_research_proxy","sessionDate":str(d),"sessions":sessions,"providerAsOf":max(latest).isoformat() if latest else None,"source":"Yahoo Finance NQ futures research; normalized 5m checkpoints from closed M1 or native 5m"}
    if OUT.exists():
        old=json.loads(OUT.read_text())
        if old.get("sessionDate","")>str(d):return
        if old.get("sessionDate")==str(d):
            for k,v in old.get("sessions",{}).items():
                if k not in sessions or v["dataAsOf"]>sessions[k]["dataAsOf"]:sessions[k]=v
        if old==payload:return
    OUT.write_text(json.dumps(payload,separators=(",",":"))+"\n")
    print("Quant research",d,{k:v["dataAsOf"] for k,v in sessions.items()})
if __name__=="__main__":main()
