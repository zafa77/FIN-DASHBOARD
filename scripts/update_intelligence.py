"""Independent public-data collectors for ZAFA. No credentials; no LLM or price predictions."""
import json, statistics, math
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone, timedelta
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import quote, urlencode

OUT=Path("data/intelligence.json")
UA="ZAFA-Global-Intelligence/1.0 (https://zafa77.github.io/FIN-DASHBOARD/)"
def read(url):
    with urlopen(Request(url,headers={"User-Agent":UA,"Accept":"application/json"}),timeout=30) as r:
        raw=r.read(3_000_001)
    if len(raw)>3_000_000:raise ValueError("response too large")
    return json.loads(raw)
def iso():return datetime.now(timezone.utc).isoformat(timespec="seconds")
def attention():
    today=datetime.now(timezone.utc).date()
    result=[]
    for title in ("Nvidia","Advanced_Micro_Devices","Microsoft","Apple_Inc.","Artificial_intelligence"):
        url="https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/"+quote(title,safe="")+"/daily/"+(today-timedelta(days=35)).strftime("%Y%m%d")+"00/"+(today-timedelta(days=1)).strftime("%Y%m%d")+"00"
        try:
            rows=sorted((x["timestamp"][:8],int(x["views"])) for x in read(url)["items"])
            if len(rows)<15 or len({d for d,v in rows})!=len(rows) or any(v<0 for d,v in rows):continue
            base=statistics.median(v for d,v in rows[-15:-1])
            if base<=0:continue
            day=datetime.strptime(rows[-1][0],"%Y%m%d").date()
            if not 1<=(today-day).days<=5:continue
            result.append({"name":title.replace("_"," "),"date":day.isoformat(),"views":rows[-1][1],"ratio":round(rows[-1][1]/base,2)})
        except Exception as e:print("Wikimedia",title,type(e).__name__,str(e))
    if not result:raise ValueError("No current valid Wikimedia observations")
    return {"source":"Wikimedia pageviews, English Wikipedia, user daily","asOf":min(x["date"] for x in result),"items":sorted(result,key=lambda x:x["ratio"],reverse=True),"expectedHours":96}
def news():
    url="https://api.gdeltproject.org/api/v2/doc/doc?"+urlencode({"query":'(Nvidia OR Nasdaq OR "artificial intelligence" OR "Federal Reserve")',"mode":"TimelineVol","format":"json","timespan":"24h"})
    j=read(url);rows=[]
    for series in j.get("timeline",[]):
        if series.get("series")!="Volume Intensity":continue
        for x in series.get("data",[]):
            d=datetime.strptime(x["date"],"%Y%m%dT%H%M%SZ").replace(tzinfo=timezone.utc)
            v=float(x["value"])
            if math.isfinite(v) and 0<=v<=100 and d<=datetime.now(timezone.utc):rows.append((d,v))
    rows=sorted(dict(rows).items())
    if len(rows)<8:raise ValueError("GDELT timeline incomplete")
    if (datetime.now(timezone.utc)-rows[-1][0]).total_seconds()>10800:raise ValueError("GDELT latest observation too old")
    return {"source":"GDELT DOC 2.0, share of monitored news coverage","asOf":rows[-1][0].isoformat(),"value":rows[-1][1],"history":[[d.isoformat(),v] for d,v in rows[-96:]],"expectedHours":3}
def main():
    old=json.loads(OUT.read_text()) if OUT.exists() else {}
    feeds=dict(old.get("feeds",{}));errors={}
    with ThreadPoolExecutor(max_workers=2) as pool:
        futures={k:pool.submit(fn) for k,fn in {"attention":attention,"news":news}.items()}
        for k,f in futures.items():
            try:
                v=f.result()
                if v["asOf"]<feeds.get(k,{}).get("asOf",""):raise ValueError("Source older than stored observation")
                feeds[k]=v;print(k,v["asOf"])
            except Exception as e:errors[k]=str(e)[:200];print(k,"unavailable",e)
    payload={"version":1,"checkedAt":iso(),"feeds":feeds,"errors":errors}
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps(payload,ensure_ascii=False,indent=2)+"\n")
    if errors:print("Partial/unavailable sources; no invented observations",errors)
if __name__=="__main__":main()
