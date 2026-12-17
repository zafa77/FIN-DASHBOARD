"""Independent public-data collectors for ZAFA. No credentials; no LLM or price predictions."""
import json, statistics, math, os, csv, io
import xml.etree.ElementTree as ET
from email.utils import parsedate_to_datetime
from html.parser import HTMLParser
from zoneinfo import ZoneInfo
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone, timedelta
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError
from urllib.parse import quote, urlencode

OUT=Path("data/intelligence.json")
FIRES_OUT=Path("data/fires.json")
QUAKES_OUT=Path("data/quakes.json")
QUAKES_URL="https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_week.geojson"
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
    except HTTPError as e:
        if e.code==429:raise ValueError("FIRMS rate limited") from None
        raise ValueError("FIRMS request failed") from None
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
    return {"source":"NASA FIRMS VIIRS NOAA-20 NRT, nominal/high confidence, 24h","asOf":max(x[3] for x in points).isoformat(),"value":len(points),"frpMW":round(sum(x[2] for x in points),1),"points":[[round(x,3),round(y,3),round(p,1),t.isoformat()] for x,y,p,t in top],"grid":fire_grid(points),"expectedHours":8}
FIRE_GRID=0.5
def fire_grid(points):
    """Every detection, counted in 0.5 degree cells: [lon, lat, count, FRP sum MW, FRP max MW, latest UTC]. Cell centre is the mean detection position."""
    cells={}
    for x,y,p,t in points:
        k=(math.floor(y/FIRE_GRID),math.floor(x/FIRE_GRID));c=cells.get(k)
        if c is None:cells[k]=c=[0.0,0.0,0,0.0,0.0,t]
        c[0]+=x;c[1]+=y;c[2]+=1;c[3]+=p;c[4]=max(c[4],p);c[5]=max(c[5],t)
    out=[[round(c[0]/c[2],2),round(c[1]/c[2],2),c[2],round(c[3],1),round(c[4],1),c[5].strftime("%Y-%m-%dT%H:%MZ")] for c in cells.values()]
    return sorted(out,key=lambda r:-r[3])
def energy():
    key=os.environ.get("EIA_API_KEY","")
    if not key:raise ValueError("EIA_API_KEY not configured")
    params={"api_key":key,"frequency":"hourly","data[0]":"value","facets[respondent][]":"US48","facets[type][]":"D","sort[0][column]":"period","sort[0][direction]":"desc","length":"48"}
    try:j=read("https://api.eia.gov/v2/electricity/rto/region-data/data/?"+urlencode(params))
    except Exception:raise ValueError("EIA request failed") from None
    now=datetime.now(timezone.utc);rows=[]
    for r in j.get("response",{}).get("data",[]):
        try:
            t=datetime.fromisoformat(r["period"]+(":00:00" if len(r["period"])==13 else "")).replace(tzinfo=timezone.utc)
            v=float(r["value"])
            if r.get("respondent")=="US48" and r.get("type")=="D" and str(r.get("value-units","")).lower().replace(" ","") in ("megawatthours","mwh") and 0<v<2000000 and t<=now:rows.append((t,v))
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
def volatility_curve():
    indexes=("VIX9D","VIX","VIX3M","VIX6M","VVIX","OVX")
    def fetch_index(symbol):
        url=f"https://cdn.cboe.com/api/global/us_indices/daily_prices/{symbol}_History.csv"
        rows={}
        for r in csv.DictReader(io.StringIO(raw(url,3000000).decode("utf-8-sig"))):
            try:
                d=datetime.strptime(r["DATE"],"%m/%d/%Y").date()
                v=float(r.get("CLOSE") or r.get(symbol) or r.get("Close") or "")
                if 0<v<1000 and math.isfinite(v) and d<=datetime.now(ZoneInfo("America/New_York")).date():rows[d.isoformat()]=v
            except (KeyError,ValueError,TypeError):continue
        if not rows:raise ValueError("No valid Cboe "+symbol+" observations")
        return symbol,rows
    results={}
    with ThreadPoolExecutor(max_workers=3) as pool:
        jobs={x:pool.submit(fetch_index,x) for x in indexes}
        for x,j in jobs.items():
            try:k,v=j.result();results[k]=v
            except Exception:continue
    core=("VIX9D","VIX","VIX3M")
    if any(x not in results for x in core):raise ValueError("Cboe term structure incomplete")
    dates=sorted(set.intersection(*(set(results[x]) for x in core)))
    if not dates:raise ValueError("No common observation date")
    d=dates[-1]
    if (datetime.now(timezone.utc).date()-datetime.fromisoformat(d).date()).days>7:raise ValueError("Cboe term structure stale")
    items=[{"name":x,"value":results[x][d]} for x in indexes if d in results.get(x,{})]
    return {"source":"Cboe daily volatility index closes","asOf":d,"value":round(results["VIX3M"][d]-results["VIX"][d],3),"unit":"points","items":items,"expectedHours":168}
def short_volume():
    # Selected securities only. Short-sale volume is not short interest.
    tickers={"NVDA","MSFT","AAPL","AMZN","META","GOOGL","GOOG","AVGO","AMD","TSLA"}
    today=datetime.now(ZoneInfo("America/New_York")).date()
    for i in range(8):
        d=today-timedelta(days=i)
        if d.weekday()>4:continue
        ds=d.strftime("%Y%m%d")
        try:txt=raw("https://cdn.finra.org/equity/regsho/daily/CNMSshvol"+ds+".txt",10000000).decode("utf-8-sig")
        except Exception:continue
        items=[]
        for r in csv.DictReader(io.StringIO(txt),delimiter="|"):
            try:
                if r["Symbol"] not in tickers or r["Date"]!=ds:continue
                short=int(r["ShortVolume"]);total=int(r["TotalVolume"])
                if total>0 and 0<=short<=total:items.append({"name":r["Symbol"],"shortVolume":short,"totalVolume":total,"ratio":round(100*short/total,2)})
            except (KeyError,ValueError,TypeError):continue
        if len({r["name"] for r in items})!=len(items) or len(items)<8:continue
        return {"source":"FINRA consolidated daily Reg SHO reported volume, selected technology stocks","asOf":d.isoformat(),"value":round(100*sum(r["shortVolume"] for r in items)/sum(r["totalVolume"] for r in items),2),"unit":"%","items":sorted(items,key=lambda r:-r["ratio"]),"expectedHours":168}
    raise ValueError("No complete FINRA daily selected-stock file")
class TableParser(HTMLParser):
    def __init__(self):super().__init__();self.rows=[];self.row=None;self.cell=None
    def handle_starttag(self,tag,attrs):
        if tag=="tr":self.row=[]
        if tag in ("td","th") and self.row is not None:self.cell=[]
    def handle_data(self,data):
        if self.cell is not None:self.cell.append(data)
    def handle_endtag(self,tag):
        if tag in ("td","th") and self.cell is not None and self.row is not None:self.row.append("".join(self.cell).strip());self.cell=None
        if tag=="tr" and self.row is not None:self.rows.append(self.row);self.row=None;self.cell=None
def passengers():
    parser=TableParser();parser.feed(raw("https://www.tsa.gov/travel/passenger-volumes",4000000).decode("utf-8",errors="replace"))
    today=datetime.now(timezone.utc).date();rows={}
    for row in parser.rows:
        if len(row)<2:continue
        for fmt in ("%m/%d/%Y","%m/%d/%y","%B %d, %Y"):
            try:d=datetime.strptime(row[0],fmt).date();break
            except ValueError:d=None
        if d is None:continue
        try:v=int(row[1].replace(",",""))
        except ValueError:continue
        if today-timedelta(days=365)<=d<today and 0<v<6000000:rows[d.isoformat()]=v
    if not rows:raise ValueError("TSA table unavailable or format changed")
    dates=sorted(rows);d=dates[-1]
    if (today-datetime.fromisoformat(d).date()).days>10:raise ValueError("TSA observations stale")
    return {"source":"TSA daily US checkpoint screenings","asOf":d,"value":rows[d],"history":[[k,rows[k]] for k in dates[-90:]],"expectedHours":240}
def contracts():
    today=datetime.now(timezone.utc).date();start=(today-timedelta(days=45)).isoformat()
    query={"filters":{"time_period":[{"start_date":start,"end_date":today.isoformat()}],"award_type_codes":["A","B","C","D"]},"fields":["Award ID","Mod","Recipient Name","Action Date","Transaction Amount","Awarding Agency"],"page":1,"limit":100,"sort":"Transaction Amount","order":"desc"}
    req=Request("https://api.usaspending.gov/api/v2/search/spending_by_transaction/",data=json.dumps(query).encode(),headers={"User-Agent":UA,"Content-Type":"application/json"})
    with urlopen(req,timeout=35) as r:j=json.loads(r.read(3000000))
    rows=j.get("results")
    if not isinstance(rows,list):raise ValueError("USAspending response invalid")
    items=[];seen=set()
    for r in rows:
        try:
            d=r["Action Date"];v=float(r["Transaction Amount"]);k=str(r["internal_id"])
            if k in seen or not start<=d<=today.isoformat() or not math.isfinite(v) or v<10000000:continue
            seen.add(k);items.append({"name":str(r["Recipient Name"])[:150],"date":d,"amountUSD":round(v,2),"agency":str(r["Awarding Agency"])[:150]})
        except (ValueError,TypeError,KeyError):continue
    if not items:raise ValueError("No verified large contract actions returned")
    return {"source":"USAspending federal contract transactions, top 100 by positive obligation in 45 days, minimum $10m","asOf":max(r["date"] for r in items),"value":len(items),"totalSampleUSD":round(sum(r["amountUSD"] for r in items),2),"items":items[:10],"expectedHours":1080,"coverage":"Top 100 only, not total federal spending; action dates may precede reporting"}
# EIA-930 regional demand: do not sum overlapping national and regional totals.
GRID_REGIONS={"CAL":"California","CAR":"Carolinas","CENT":"Central","FLA":"Florida","MIDA":"Mid-Atlantic","MIDW":"Midwest","NE":"New England","NW":"Northwest","NY":"New York","SE":"Southeast","SW":"Southwest","TEN":"Tennessee","TEX":"Texas (ERCOT)"}
def parse_regional_energy(data,now):
    groups={}
    for r in data:
        try:
            code=r["respondent"]
            if code not in GRID_REGIONS or r["type"]!="D" or str(r.get("value-units","")).lower().replace(" ","") not in ("megawatthours","mwh"):continue
            t=datetime.fromisoformat(r["period"]+(":00:00" if len(r["period"])==13 else "")).replace(tzinfo=timezone.utc)
            v=float(r["value"])
            if not math.isfinite(v) or not 0<v<2000000 or t>now:continue
            groups.setdefault(code,{})[t]=v
        except (ValueError,TypeError,KeyError):continue
    items=[]
    for code,values in groups.items():
        rows=sorted(values.items())
        t,v=rows[-1]
        if now-t>timedelta(hours=12):continue
        prev=values.get(t-timedelta(hours=24))
        items.append({"id":code,"name":GRID_REGIONS[code],"asOf":t.isoformat(),"value":v,"change24h":round((v/prev-1)*100,2) if prev else None,"history":[[d.isoformat(),x] for d,x in rows[-336:]]})
    if not items:raise ValueError("No current regional EIA observations")
    return {"source":"EIA-930 hourly regional reported demand","asOf":max(x["asOf"] for x in items),"unit":"MWh","value":len(items),"expected":len(GRID_REGIONS),"items":sorted(items,key=lambda x:x["id"]),"expectedHours":12}
def regional_energy():
    key=os.environ.get("EIA_API_KEY","")
    if not key:raise ValueError("EIA_API_KEY not configured")
    now=datetime.now(timezone.utc)
    params={"api_key":key,"frequency":"hourly","data[0]":"value","facets[respondent][]":list(GRID_REGIONS),"facets[type][]":"D","sort[0][column]":"period","sort[0][direction]":"desc","length":"4500","start":(now-timedelta(days=14)).strftime("%Y-%m-%dT%H")}
    try:j=read("https://api.eia.gov/v2/electricity/rto/region-data/data/?"+urlencode(params,doseq=True))
    except Exception:raise ValueError("Regional EIA request failed") from None
    return parse_regional_energy(j.get("response",{}).get("data",[]),now)

def parse_chokepoints(features,start,end):
    grouped={}
    for f in features:
        r=f.get("attributes",{})
        try:
            d=r["date"]
            d=datetime.fromtimestamp(d/1000,timezone.utc).date().isoformat() if isinstance(d,(int,float)) else str(d)[:10]
            datetime.fromisoformat(d)
            name=str(r["portname"]).strip();identifier=str(r["portid"]).strip()
            total=int(r["n_total"]);tankers=int(r["n_tanker"]);containers=int(r["n_container"]);cargo=int(r["n_cargo"])
            if not name or not identifier or not start<=d<=end or not all(0<=x<=total for x in (tankers,containers,cargo)) or total>100000:continue
            grouped.setdefault(identifier,{"name":name,"rows":{}})["rows"][d]=(total,tankers,containers,cargo)
        except (ValueError,TypeError,KeyError,OverflowError):continue
    items=[]
    for identifier,g in grouped.items():
        rows=sorted(g["rows"].items());d,(n,t,c,ca)=rows[-1]
        if (datetime.fromisoformat(end)-datetime.fromisoformat(d)).days>14:continue
        recent=[v[0] for day,v in rows if 0<=(datetime.fromisoformat(d)-datetime.fromisoformat(day)).days<7]
        previous=[v[0] for day,v in rows if 7<=(datetime.fromisoformat(d)-datetime.fromisoformat(day)).days<14]
        change=round((statistics.mean(recent)/statistics.mean(previous)-1)*100,2) if len(recent)==7 and len(previous)==7 and statistics.mean(previous)>0 else None
        items.append({"id":identifier,"name":g["name"],"asOf":d,"value":n,"tankers":t,"containers":c,"cargo":ca,"change7d":change,"history":[[day,v[0]] for day,v in rows]})
    if not items:raise ValueError("No validated PortWatch chokepoint data")
    return {"source":"IMF PortWatch daily chokepoint transit estimates","asOf":max(x["asOf"] for x in items),"value":len(items),"items":sorted(items,key=lambda x:x["name"]),"expectedHours":336}
def chokepoints():
    base="https://services9.arcgis.com/weJ1QsnbMYJlCHdG/arcgis/rest/services/Daily_Chokepoints_Data/FeatureServer/0/query?"
    now=datetime.now(timezone.utc).date();start=(now-timedelta(days=30)).isoformat();end=(now-timedelta(days=1)).isoformat()
    query={"where":f"date >= DATE '{start}' AND date <= DATE '{end}'","outFields":"date,portid,portname,n_total,n_tanker,n_container,n_cargo","orderByFields":"date DESC,portid ASC","returnGeometry":"false","f":"json","resultRecordCount":1000}
    features=[]
    for offset in range(0,4000,1000):
        j=read(base+urlencode({**query,"resultOffset":offset}))
        if "error" in j or not isinstance(j.get("features"),list):raise ValueError("PortWatch query failed")
        features.extend(j["features"])
        if not j.get("exceededTransferLimit") and len(j["features"])<1000:break
    else:raise ValueError("PortWatch pagination incomplete")
    return parse_chokepoints(features,start,end)

def quakes():
    """USGS M2.5+ events, last 7 days. US Government work, public domain."""
    j=read(QUAKES_URL);rows=[]
    for f in j.get("features",[]):
        p=f.get("properties") or {};c=(f.get("geometry") or {}).get("coordinates") or []
        if len(c)<3 or p.get("mag") is None or p.get("time") is None:continue
        lon,lat,dep=float(c[0]),float(c[1]),float(c[2] or 0)
        if not(-180<=lon<=180 and -90<=lat<=90):continue
        t=datetime.fromtimestamp(p["time"]/1000,timezone.utc).isoformat(timespec="seconds")
        rows.append([round(lon,3),round(lat,3),round(dep,1),round(float(p["mag"]),1),t,str(p.get("place") or "")[:90],1 if p.get("tsunami") else 0,p.get("alert") or "",int(p.get("sig") or 0),str(f.get("id") or "")[:40],str(p.get("magType") or "")[:6],str(p.get("type") or "")[:20]])
    if len(rows)<20:raise ValueError("USGS feed too small")
    rows.sort(key=lambda r:r[4],reverse=True)
    gen=(j.get("metadata") or {}).get("generated")
    as_of=datetime.fromtimestamp(gen/1000,timezone.utc).isoformat(timespec="seconds") if gen else iso()
    return {"version":1,"source":"USGS Earthquake Hazards Program, M2.5+ last 7 days","licence":"US Government work, public domain","url":"https://earthquake.usgs.gov/earthquakes/feed/","asOf":as_of,"count":len(rows),
            "fields":["lon","lat","depthKm","mag","timeUTC","place","tsunami","pagerAlert","sig","id","magType","type"],"events":rows}

def main():
    old=json.loads(OUT.read_text()) if OUT.exists() else {}
    feeds=dict(old.get("feeds",{}));errors={}
    attempts=dict(old.get("lastAttemptAt",{}))
    collectors={"attention":attention,"news":news,"weather":weather,"official":official_news,"orbit":orbit,"energy":energy,"regional_energy":regional_energy,"chokepoints":chokepoints,"maritime":maritime,"volcurve":volatility_curve,"shortvolume":short_volume,"passengers":passengers,"contracts":contracts}
    # FIRMS quota: 5000 transactions per ten minutes; one request can consume multiple transactions.
    # Shared global cache; never fetch from the browser. At most one global 1-day request per run.
    if os.environ.get("FIRMS_MAP_KEY"):
        try:elapsed=(datetime.now(timezone.utc)-datetime.fromisoformat(attempts["orbit"])).total_seconds()
        except (KeyError,ValueError,TypeError):elapsed=float("inf")
        cooldown=7200 if old.get("errors",{}).get("orbit")=="FIRMS rate limited" else 1800
        if elapsed<cooldown:
            collectors.pop("orbit")
            if "orbit" in old.get("errors",{}):errors["orbit"]=old["errors"]["orbit"]
            print("FIRMS cooldown: reusing published snapshot")
        else:attempts["orbit"]=iso()
    with ThreadPoolExecutor(max_workers=7) as pool:
        futures={k:pool.submit(fn) for k,fn in collectors.items()}
        for k,f in futures.items():
            try:
                v=f.result()
                if v["asOf"]<feeds.get(k,{}).get("asOf",""):raise ValueError("Source older than stored observation")
                feeds[k]=v;print(k,v["asOf"])
            except Exception as e:errors[k]=str(e)[:200] if k not in ("orbit","energy") else (("FIRMS_MAP_KEY not configured" if not os.environ.get("FIRMS_MAP_KEY") else ("FIRMS rate limited" if str(e)=="FIRMS rate limited" else "FIRMS unavailable")) if k=="orbit" else ("EIA_API_KEY not configured" if not os.environ.get("EIA_API_KEY") else "EIA unavailable"));print(k,"unavailable",errors[k])
    payload={"version":1,"checkedAt":iso(),"lastAttemptAt":attempts,"configured":{"orbit":bool(os.environ.get("FIRMS_MAP_KEY")),"energy":bool(os.environ.get("EIA_API_KEY"))},"feeds":feeds,"errors":errors}
    OUT.parent.mkdir(exist_ok=True)
    fo=feeds.get("orbit") if isinstance(feeds.get("orbit"),dict) else None
    grid=fo.pop("grid",None) if fo else None
    if grid is not None:
        FIRES_OUT.write_text(json.dumps({"version":1,"source":fo["source"],"asOf":fo["asOf"],"detections":fo["value"],"frpMW":fo["frpMW"],"gridDeg":FIRE_GRID,"fields":["lon","lat","count","frpSumMW","frpMaxMW","latestUTC"],"cells":grid},separators=(",",":"))+"\n")
    try:
        q=quakes();QUAKES_OUT.write_text(json.dumps(q,ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf-8");print("quakes",q["asOf"],q["count"])
    except Exception as e:errors["quakes"]=str(e)[:200];print("quakes unavailable",errors["quakes"])
    OUT.write_text(json.dumps(payload,ensure_ascii=False,indent=2)+"\n")
    if errors:print("Partial/unavailable sources; no invented observations",errors)
if __name__=="__main__":main()
