"""Independent public-data collectors for ZAFA. No credentials; no LLM or price predictions."""
import json, statistics, math, os, csv, io
import xml.etree.ElementTree as ET
from email.utils import parsedate_to_datetime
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
def raw(url,limit=8000000):
    with urlopen(Request(url,headers={"User-Agent":UA,"Accept":"*/*"}),timeout=35) as r:
        content=r.read(limit+1)
    if len(content)>limit:raise ValueError("response too large")
    return content
def weather():
    j=read("https://api.weather.gov/alerts/active?severity=Severe,Extreme")
    rows=j.get("features")
    if not isinstance(rows,list):raise ValueError("Invalid NWS response")
    now=datetime.now(timezone.utc);counts={};seen=set()
    for f in rows:
        p=f.get("properties",{})
        try:
            if p.get("status")!="Actual" or datetime.fromisoformat(p["expires"].replace("Z","+00:00"))<=now or datetime.fromisoformat(p["sent"].replace("Z","+00:00"))>now:continue
            if p.get("severity") not in ("Severe","Extreme") or not f.get("id") or f["id"] in seen:continue
            seen.add(f["id"]);e=p.get("event","Unknown");counts[e]=counts.get(e,0)+1
        except (ValueError,TypeError,KeyError):continue
    return {"source":"NOAA/NWS active severe/extreme alerts, US","asOf":iso(),"value":len(seen),"items":[{"name":k,"count":v} for k,v in sorted(counts.items(),key=lambda x:-x[1])[:8]],"expectedHours":3}
def official_news():
    root=ET.fromstring(raw("https://www.federalreserve.gov/feeds/press_all.xml",2000000));now=datetime.now(timezone.utc);items=[]
    for item in root.findall(".//item"):
        try:
            t=parsedate_to_datetime(item.findtext("pubDate")).astimezone(timezone.utc)
            link=item.findtext("link","")
            if t<=now and link.startswith("https://www.federalreserve.gov/"):
                items.append({"title":item.findtext("title","")[:250],"url":link,"date":t.isoformat()})
        except (ValueError,TypeError,AttributeError):continue
    if not items:raise ValueError("Fed RSS no valid items")
    items.sort(key=lambda i:i["date"],reverse=True)
    return {"source":"Federal Reserve official press RSS","asOf":iso(),"latestPublication":items[0]["date"],"value":sum(datetime.fromisoformat(x["date"])>=now-timedelta(hours=24) for x in items),"items":items[:8],"expectedHours":3}
def orbit():
    key=os.environ.get("FIRMS_MAP_KEY","")
    if not key:raise ValueError("FIRMS_MAP_KEY not configured")
    try:
        payload=raw("https://firms.modaps.eosdis.nasa.gov/api/area/csv/"+quote(key,safe="")+"/VIIRS_NOAA20_NRT/world/1",18000000)
    except Exception:raise ValueError("FIRMS request failed") from None
    now=datetime.now(timezone.utc);points=[]
    for r in csv.DictReader(io.StringIO(payload.decode("utf-8-sig"))):
        try:
            t=datetime.strptime(r["acq_date"]+r["acq_time"].zfill(4),"%Y-%m-%d%H%M").replace(tzinfo=timezone.utc)
            x,y,p=float(r["longitude"]),float(r["latitude"]),float(r["frp"])
            if -180<=x<=180 and -90<=y<=90 and math.isfinite(p) and p>=0 and 0<=(now-t).total_seconds()<=86400 and r.get("confidence") in ("n","h"):points.append((x,y,p,t))
        except (KeyError,ValueError,TypeError):continue
    if not points:raise ValueError("No valid recent FIRMS detections")
    top=sorted(points,key=lambda x:-x[2])[:500]
    return {"source":"NASA FIRMS VIIRS NOAA-20 NRT, nominal/high confidence, 24h","asOf":max(x[3] for x in points).isoformat(),"value":len(points),"frpMW":round(sum(x[2] for x in points),1),"points":[[round(x,3),round(y,3),round(p,1),t.isoformat()] for x,y,p,t in top],"expectedHours":8}
def energy():
    key=os.environ.get("EIA_API_KEY","")
    if not key:raise ValueError("EIA_API_KEY not configured")
    params={"api_key":key,"frequency":"hourly","data[0]":"value","facets[respondent][]":"US48","facets[type][]":"D","sort[0][column]":"period","sort[0][direction]":"desc","length":"48"}
    try:j=read("https://api.eia.gov/v2/electricity/rto/region-data/data/?"+urlencode(params))
    except Exception:raise ValueError("EIA request failed") from None
    now=datetime.now(timezone.utc);rows=[]
    for r in j.get("response",{}).get("data",[]):
        try:
            t=datetime.fromisoformat(r["period"]+":00:00+00:00")
            v=float(r["value"])
            if r.get("respondent")=="US48" and r.get("type")=="D" and r.get("value-units")=="megawatthours" and 0<v<2000000 and t<=now:rows.append((t,v))
        except (ValueError,TypeError,KeyError):continue
    rows=sorted(dict(rows).items())
    if not rows or now-rows[-1][0]>timedelta(hours=12):raise ValueError("EIA latest observation unavailable")
    return {"source":"EIA-930 US48 hourly reported demand","asOf":rows[-1][0].isoformat(),"value":rows[-1][1],"unit":"MWh","history":[[t.isoformat(),v] for t,v in rows],"expectedHours":12}
def maritime():
    base="https://services9.arcgis.com/weJ1QsnbMYJlCHdG/arcgis/rest/services/Daily_Ports_Data/FeatureServer/0/query?"
    start=(datetime.now(timezone.utc).date()-timedelta(days=45)).isoformat()
    end=(datetime.now(timezone.utc).date()-timedelta(days=1)).isoformat()
    stats=[{"statisticType":"sum","onStatisticField":"portcalls","outStatisticFieldName":"calls"},{"statisticType":"sum","onStatisticField":"portcalls_tanker","outStatisticFieldName":"tankers"},{"statisticType":"count","onStatisticField":"portid","outStatisticFieldName":"ports"}]
    j=read(base+urlencode({"where":f"date >= DATE '{start}' AND date <= DATE '{end}'","outStatistics":json.dumps(stats),"groupByFieldsForStatistics":"date","orderByFields":"date DESC","returnGeometry":"false","f":"json"}))
    rows=[]
    for feature in j.get("features",[]):
        r=feature.get("attributes",{})
        try:
            d=r["date"]
            d=datetime.fromtimestamp(d/1000,timezone.utc).date().isoformat() if isinstance(d,(int,float)) else str(d)[:10]
            datetime.fromisoformat(d)
            calls,tankers,ports=int(r["calls"]),int(r["tankers"]),int(r["ports"])
            if start<=d<=end and ports>=1000 and 0<=tankers<=calls:rows.append((d,calls,tankers,ports))
        except (TypeError,ValueError,KeyError):continue
    rows.sort()
    if not rows:raise ValueError("PortWatch aggregate not available")
    d,c,t,p=rows[-1]
    return {"source":"IMF PortWatch daily reported-port aggregate","asOf":d,"value":c,"tankerCalls":t,"reportedPorts":p,"history":[[x[0],x[1]] for x in rows],"expectedHours":336}
def main():
    old=json.loads(OUT.read_text()) if OUT.exists() else {}
    feeds=dict(old.get("feeds",{}));errors={}
    with ThreadPoolExecutor(max_workers=7) as pool:
        futures={k:pool.submit(fn) for k,fn in {"attention":attention,"news":news,"weather":weather,"official":official_news,"orbit":orbit,"energy":energy,"maritime":maritime}.items()}
        for k,f in futures.items():
            try:
                v=f.result()
                if v["asOf"]<feeds.get(k,{}).get("asOf",""):raise ValueError("Source older than stored observation")
                feeds[k]=v;print(k,v["asOf"])
            except Exception as e:errors[k]=str(e)[:200] if k not in ("orbit","energy") else (("FIRMS_MAP_KEY not configured" if not os.environ.get("FIRMS_MAP_KEY") else "FIRMS unavailable") if k=="orbit" else ("EIA_API_KEY not configured" if not os.environ.get("EIA_API_KEY") else "EIA unavailable"));print(k,"unavailable",errors[k])
    payload={"version":1,"checkedAt":iso(),"feeds":feeds,"errors":errors}
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps(payload,ensure_ascii=False,indent=2)+"\n")
    if errors:print("Partial/unavailable sources; no invented observations",errors)
if __name__=="__main__":main()
