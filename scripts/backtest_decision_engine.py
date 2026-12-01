"""Offline research for CFD decision engine. Input CSV must be timestamp,open,high,low,close
with UTC-aware timestamps at 5-minute bar OPEN, same broker throughout.
Optional macro features are deliberately excluded without point-in-time vintage data.
Output reports fixed rules, chronological development and untouched OOS cohorts.
Not a trading strategy or profit backtest. No optimizer.
"""
import argparse,csv,json,math,statistics
from datetime import datetime,timedelta
from zoneinfo import ZoneInfo
from collections import defaultdict
ET=ZoneInfo("America/New_York")
def ema(a,n):
    x=a[0]
    for v in a[1:]:x+=(v-x)*2/(n+1)
    return x
def vote(x,t):return 1 if x>t else -1 if x< -t else 0
def read(path):
    groups=defaultdict(list)
    with open(path,encoding="utf-8-sig",newline="") as f:
        for r in csv.DictReader(f):
            t=datetime.fromisoformat(r["timestamp"].replace("Z","+00:00"))
            if t.tzinfo is None:raise ValueError("Timezone-aware timestamps required")
            t=t.astimezone(ET);m=t.hour*60+t.minute
            if t.weekday()>4 or not 570<=m<960:continue
            if t.minute%5 or t.second or t.microsecond:raise ValueError("Expected five-minute opening timestamps")
            o,h,l,c=[float(r[k]) for k in ("open","high","low","close")]
            if not all(math.isfinite(x) and x>0 for x in (o,h,l,c)) or h<max(o,c) or l>min(o,c):raise ValueError("Invalid OHLC")
            groups[t.date()].append((t,o,h,l,c))
    for day,rows in groups.items():
        rows.sort()
        if len({r[0] for r in rows})!=len(rows):raise ValueError("Duplicate bar "+str(day))
    return groups
def outcomes(rows,i,horizon):
    p=rows[i][4];upper=p*1.0025;lower=p*.9975
    future=rows[i+1:i+1+horizon]
    if len(future)!=horizon or any(r[0]!=rows[i][0]+timedelta(minutes=5*(j+1)) for j,r in enumerate(future)):return None
    for _,o,h,l,c in future:
        a=h>=upper;b=l<=lower
        if a and b:return "ambiguous"
        if a:return "up_first"
        if b:return "down_first"
    return "neither"
def observations(groups):
    for day,rows in sorted(groups.items()):
        if rows[0][0].hour!=9 or rows[0][0].minute!=30:continue
        if any(rows[i][0]!=rows[0][0]+timedelta(minutes=i*5) for i in range(len(rows))):continue
        hi=max(r[2] for r in rows[:3]);lo=min(r[3] for r in rows[:3])
        # Fixed, nonoverlapping hourly checkpoints; no outcome used to determine input.
        for i in range(12,len(rows),12):
            c=[r[4] for r in rows[:i+1]];p=c[-1]
            moves=c[-13:];travel=sum(abs(b-a) for a,b in zip(moves,moves[1:]))
            er=abs(moves[-1]-moves[0])/travel if travel else 0
            regime="trend" if er>=.6 else "range" if er<=.25 else "transition"
            factors={"open":vote(100*(p/rows[0][1]-1),.1),"ema":vote(100*(ema(c,5)/ema(c,13)-1),.035),"return30m":vote(100*(p/c[-7]-1),.12),"orb":1 if p>hi else -1 if p<lo else 0}
            positives=sum(v==1 for v in factors.values());negatives=sum(v==-1 for v in factors.values())
            bias="bullish" if positives>=3 and positives-negatives>=2 else "bearish" if negatives>=3 and negatives-positives>=2 else "mixed"
            outcome=outcomes(rows,i,12)
            if outcome:yield str(day),i,bias,regime,factors,outcome
def summarize(items):
    counts={k:sum(r[-1]==k for r in items) for k in ("up_first","down_first","ambiguous","neither")}
    return {"n":len(items),"sessions":len({r[0] for r in items}),"outcomes":counts,"frequencies":{k:round(v/len(items),4) if items else None for k,v in counts.items()}}
def main():
    p=argparse.ArgumentParser();p.add_argument("csv");p.add_argument("--broker",required=True);p.add_argument("--oos-start",default="2025-01-01");p.add_argument("--out",default="decision_research.json");a=p.parse_args()
    rows=list(observations(read(a.csv)));out={"broker":a.broker,"oosStart":a.oos_start,"rules":"fixed CFD M5 60-minute checkpoints; first passage ±0.25%; no optimization; no macro vintage features; no PnL","development":{},"oos":{}}
    for key,subset in (("development",[r for r in rows if r[0]<a.oos_start]),("oos",[r for r in rows if r[0]>=a.oos_start])):
        o=out[key];o["baseline"]=summarize(subset)
        o["cohorts"]={b+"/"+g:summarize([r for r in subset if r[2]==b and r[3]==g]) for b in ("bullish","bearish","mixed") for g in ("trend","range","transition")}
        o["factor_diagnostics"]={k:{str(v):summarize([r for r in subset if r[4][k]==v]) for v in (-1,0,1)} for k in ("open","ema","return30m","orb")}
    with open(a.out,"w",encoding="utf-8") as f:json.dump(out,f,indent=2)
    print("Development",out["development"]["baseline"],"OOS",out["oos"]["baseline"])
if __name__=="__main__":main()
