"""ZAFA Market Reborn: update public US inflation and Fed target rate history.
Data: Federal Reserve Bank of St. Louis FRED CSV; no API key or Twelve Data credits.
CPI = CPIAUCNS, the non-seasonally adjusted headline CPI index, as YoY %.
Fed target = DFEDTARL/DFEDTARU, the official policy target range (not effective rate).
"""
import csv
import io
import json
import math
import sys
import os
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

OUTPUT = Path("data/macro_indicators.json")
SERIES = {
    "cpi": "CPIAUCNS",
    "fedLower": "DFEDTARL",
    "fedUpper": "DFEDTARU",
    "us02y": "DGS2",
    "eurusd": "DEXUSEU",
    "usdjpy": "DEXJPUS",
    "gbpusd": "DEXUSUK",
    "usdcad": "DEXCAUS",
    "usdsek": "DEXSDUS",
    "usdchf": "DEXSZUS",
}

def fetch_series_once(series, start):
    args=urlencode({"id": series, "cosd": start.isoformat()})
    url="https://fred.stlouisfed.org/graph/fredgraph.csv?"+args
    request=Request(url,headers={
        "User-Agent":"Mozilla/5.0 (compatible; ZAFA-Market-Reborn/1.0)",
        "Accept":"text/csv,text/plain,*/*",
    })
    with urlopen(request,timeout=55) as res:
        raw=res.read(2_000_001)
    if len(raw)>2_000_000:raise ValueError(series+": unexpectedly large CSV")
    text=raw.decode("utf-8-sig")
    records=list(csv.DictReader(io.StringIO(text)))
    if not records:raise ValueError(series+": empty FRED CSV")
    value_col=next((s for s in records[0] if s.strip().upper()==series.upper()),None)
    date_col=next((s for s in records[0] if s.strip().lower() in ("date","observation_date")),None)
    if not value_col or not date_col:raise ValueError(series+": invalid CSV columns "+str(list(records[0])))
    rows={}
    today=datetime.now(timezone.utc).date()
    for record in records:
        try:
            d=date.fromisoformat(record[date_col])
            v=float(record[value_col])
            if d<=today and math.isfinite(v) and v>=0:
                rows[d]=v
        except (ValueError,TypeError):continue
    if not rows:raise ValueError(series+": all FRED observations missing")
    return sorted(rows.items()),url

def fetch_series(series, start):
    for attempt in range(3):
        try:
            return fetch_series_once(series, start)
        except Exception as exc:
            print(f"{series}: attempt {attempt+1}/3 failed: {exc}", file=sys.stderr)
            if attempt == 2:
                raise
            time.sleep(3 * (attempt+1))

def fetch_bls_cpi():
    today=datetime.now(timezone.utc).date()
    body=json.dumps({"seriesid":["CUUR0000SA0"],"startyear":str(today.year-4),"endyear":str(today.year)}).encode()
    req=Request("https://api.bls.gov/publicAPI/v2/timeseries/data/",data=body,headers={"Content-Type":"application/json","User-Agent":"ZAFA-Market-Reborn/1.0"})
    with urlopen(req,timeout=45) as res:
        data=json.load(res)
    if data.get("status")!="REQUEST_SUCCEEDED":
        raise ValueError("BLS request failed: "+str(data.get("message")))
    rows=[]
    for r in data["Results"]["series"][0]["data"]:
        if r["period"] not in [f"M{i:02}" for i in range(1,13)]:
            continue
        d=date(int(r["year"]),int(r["period"][1:]),1)
        try:
            v=float(r["value"])
        except (ValueError,TypeError):
            continue
        if d<=today and math.isfinite(v) and v>0: rows.append((d,v))
    return sorted(rows), "https://api.bls.gov/publicAPI/v2/timeseries/data/CUUR0000SA0"

def public_text(url):
    req=Request(url,headers={"User-Agent":"Mozilla/5.0 (compatible; ZAFA-Market-Reborn/1.0)","Accept":"*/*"})
    with urlopen(req,timeout=45) as res:
        return res.read(4_000_000).decode("utf-8-sig")

def nyfed_target(today):
    url="https://markets.newyorkfed.org/api/rates/unsecured/effr/search.json?"+urlencode({"startDate":(today-timedelta(days=1120)).isoformat(),"endDate":today.isoformat()})
    rows=json.loads(public_text(url))["refRates"]
    low=[];high=[]
    for r in rows:
        try:
            d=date.fromisoformat(r["effectiveDate"])
            lo=float(r["targetRateFrom"]);hi=float(r["targetRateTo"])
            if d<=today and 0<=lo<=hi<=25:
                low.append((d,lo));high.append((d,hi))
        except (KeyError,ValueError,TypeError):continue
    value=make_fed(low,high)
    value["source"]="Federal Reserve Bank of New York – published target range"
    return value,[url]

def treasury_csv(today):
    rows={}
    for year in sorted({today.year,(today-timedelta(days=180)).year}):
        url=f"https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rates.csv/{year}/all?type=daily_treasury_yield_curve&field_tdr_date_value={year}&page&_format=csv"
        for r in csv.DictReader(io.StringIO(public_text(url))):
            try:
                d=datetime.strptime(r["Date"],"%m/%d/%Y").date()
                v=float(r["2 Yr"])
                if d<=today and math.isfinite(v) and 0<=v<=25:rows[d]=v
            except (KeyError,ValueError,TypeError):continue
    value=make_us02y(sorted(rows.items()))
    value["source"]="U.S. Treasury daily par yield curve"
    return value,[url]

def treasury_xml(today):
    rows={}
    urls=[]
    for year in sorted({today.year,(today-timedelta(days=180)).year}):
        url="https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?"+urlencode({"data":"daily_treasury_yield_curve","field_tdr_date_value":year})
        urls.append(url)
        root=ET.fromstring(public_text(url))
        for node in root.iter():
            if node.tag.rsplit("}",1)[-1]!="properties":continue
            fields={c.tag.rsplit("}",1)[-1].upper():c.text for c in node}
            try:
                d=date.fromisoformat(fields["NEW_DATE"][:10])
                v=float(fields["BC_2YEAR"])
                if d<=today and math.isfinite(v) and 0<=v<=25:rows[d]=v
            except (KeyError,ValueError,TypeError):continue
    value=make_us02y(sorted(rows.items()))
    value["source"]="U.S. Treasury daily par yield curve (XML)"
    return value,urls

class TreasuryTable(HTMLParser):
    def __init__(self):
        super().__init__();self.rows=[];self.row=None;self.cell=None
    def handle_starttag(self,tag,attrs):
        if tag=="tr":self.row=[]
        elif tag in ("td","th") and self.row is not None:self.cell=[]
    def handle_data(self,data):
        if self.cell is not None:self.cell.append(data)
    def handle_endtag(self,tag):
        if tag in ("td","th") and self.cell is not None and self.row is not None:
            self.row.append(" ".join("".join(self.cell).split()));self.cell=None
        elif tag=="tr" and self.row is not None:
            if self.row:self.rows.append(self.row)
            self.row=None;self.cell=None

def parse_treasury_html(raw,today):
    parser=TreasuryTable();parser.feed(raw);idx=None;rows={}
    for row in parser.rows:
        if row and row[0].lower()=="date":
            idx=next((i for i,v in enumerate(row) if v.lower()=="2 yr"),None)
        if idx is None or idx>=len(row):continue
        try:
            d=datetime.strptime(row[0],"%m/%d/%Y").date();v=float(row[idx])
            if d<=today and math.isfinite(v) and 0<=v<=25:rows[d]=v
        except (ValueError,TypeError):continue
    return rows

def treasury_html(today):
    rows={};urls=[]
    for month in sorted({today.strftime("%Y%m"),(today.replace(day=1)-timedelta(days=1)).strftime("%Y%m")}):
        url="https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?"+urlencode({"field_tdr_date_value_month":month,"type":"daily_treasury_yield_curve"})
        try:
            fresh_rows=parse_treasury_html(public_text(url),today)
            if fresh_rows:rows.update(fresh_rows);urls.append(url)
        except Exception:continue
    if not rows:raise ValueError("Treasury HTML table unavailable")
    value=make_us02y(sorted(rows.items()))
    value["source"]="U.S. Treasury official daily table"
    return value,urls

def fred_api_yield(today):
    key=os.environ.get("FRED_API_KEY","")
    if not key:raise ValueError("Optional FRED_API_KEY not configured")
    base="https://api.stlouisfed.org/fred/series/observations"
    url=base+"?"+urlencode({"series_id":"DGS2","api_key":key,"file_type":"json","observation_start":(today-timedelta(days=180)).isoformat()})
    try:
        records=json.loads(public_text(url))["observations"]
    except Exception:
        raise ValueError("Authenticated FRED request failed") from None
    rows={}
    for record in records:
        try:
            d=date.fromisoformat(record["date"]);v=float(record["value"])
            if d<=today and math.isfinite(v) and 0<=v<=25:rows[d]=v
        except (KeyError,ValueError,TypeError):continue
    value=make_us02y(sorted(rows.items()))
    value["source"]="Federal Reserve H.15 via FRED API"
    return value,[base+"?series_id=DGS2"]

def ecb_dxy(today):
    url="https://data-api.ecb.europa.eu/service/data/EXR/D.USD+JPY+GBP+CAD+SEK+CHF.EUR.SP00.A?"+urlencode({"startPeriod":(today-timedelta(days=235)).isoformat(),"format":"csvdata"})
    by={}
    for r in csv.DictReader(io.StringIO(public_text(url))):
        try:
            d=date.fromisoformat(r["TIME_PERIOD"])
            v=float(r["OBS_VALUE"])
            if d<=today and math.isfinite(v) and v>0:by.setdefault(d,{})[r["CURRENCY"]]=v
        except (KeyError,ValueError,TypeError):continue
    rows={k:[] for k in ("eurusd","usdjpy","gbpusd","usdcad","usdsek","usdchf")}
    for d,v in sorted(by.items()):
        if not all(k in v for k in ("USD","JPY","GBP","CAD","SEK","CHF")):continue
        u=v["USD"]
        for k,x in {"eurusd":u,"usdjpy":v["JPY"]/u,"gbpusd":u/v["GBP"],"usdcad":v["CAD"]/u,"usdsek":v["SEK"]/u,"usdchf":v["CHF"]/u}.items():rows[k].append((d,x))
    value=make_dxy_indicative(rows)
    value["source"]="ECB daily reference FX rates; ICE basket formula (indicative, not official DXY)"
    value["type"]="indicative_ecb_reference_not_ice_official_or_intraday"
    value["series"]={"ECB":"EXR.D.[USD+JPY+GBP+CAD+SEK+CHF].EUR.SP00.A"}
    return value,[url]

def round_two(x):return round(float(x),2)

def make_cpi(rows):
    samples=dict(rows)
    all_months=sorted(samples)
    annual=[]
    for current_date in all_months:
        last_year=date(current_date.year-1,current_date.month,1)
        now=samples[current_date]
        old=samples.get(last_year)
        if old and old>0:
            annual.append({"date":current_date.strftime("%Y-%m"),"yoy":round_two(100*(now/old-1))})
    if len(annual)<18:raise ValueError("Not enough CPI YoY observations")
    latest=annual[-1]
    if (datetime.now(timezone.utc).date()-date.fromisoformat(latest["date"]+"-01")).days>145:
        raise ValueError("CPI series stale: "+latest["date"])
    return {
        "asOf":latest["date"],
        "yoy":latest["yoy"],
        "priorYoY":annual[-2]["yoy"],
        "deltaPp":round_two(latest["yoy"]-annual[-2]["yoy"]),
        "frequency":"monthly",
        "series":"CPIAUCNS",
        "method":"12-month percentage change in non-seasonally-adjusted headline CPI",
        "history":annual[-24:],
    }

def make_fed(lower_rows,upper_rows):
    lower=dict(lower_rows)
    upper=dict(upper_rows)
    today=datetime.now(timezone.utc).date()
    aligned=[]
    for d in sorted(set(lower).intersection(upper)):
        lo=lower[d];hi=upper[d]
        if 0<=lo<=hi<=25:aligned.append((d,lo,hi))
    if not aligned:raise ValueError("Fed lower and upper range dates do not match")
    last=aligned[-1]
    if (today-last[0]).days>20:raise ValueError("Fed target series stale: "+last[0].isoformat())
    changes=[]
    for d,lo,hi in aligned:
        if not changes or changes[-1]["lower"]!=lo or changes[-1]["upper"]!=hi:
            changes.append({"date":d.isoformat(),"lower":round_two(lo),"upper":round_two(hi)})
    cutoff=today-timedelta(days=730)
    before=[r for r in changes if date.fromisoformat(r["date"])<cutoff]
    history=([before[-1]] if before else [])+[r for r in changes if date.fromisoformat(r["date"])>=cutoff]
    latest={"date":last[0].isoformat(),"lower":round_two(last[1]),"upper":round_two(last[2])}
    if history and history[-1]["date"]!=latest["date"]:
        history.append(latest)
    year_ago=today-timedelta(days=365)
    old=[r for r in changes if date.fromisoformat(r["date"])<=year_ago]
    prior_year=old[-1] if old else None
    delta=round_two(latest["upper"]-prior_year["upper"]) if prior_year else None
    return {
        "asOf":latest["date"],
        "lower":latest["lower"],
        "upper":latest["upper"],
        "deltaUpper12mPp":delta,
        "changes2y":history,
        "lastPolicyChange":changes[-1]["date"],
        "previousRange":changes[-2] if len(changes)>=2 else None,
        "series":["DFEDTARL","DFEDTARU"],
        "method":"Federal funds target range, not the effective federal funds rate",
    }

def make_us02y(rows):
    today=datetime.now(timezone.utc).date()
    if len(rows)<8:raise ValueError("Too few US02Y observations")
    latest=rows[-1]
    if (today-latest[0]).days>10:raise ValueError("US02Y FRED series is stale")
    if latest[1]>25:raise ValueError("Unexpected treasury yield")
    daily_bp=round((latest[1]-rows[-2][1])*100,1)
    five_bp=round((latest[1]-rows[-6][1])*100,1)
    return {
      "asOf":latest[0].isoformat(),
      "yieldPct":round_two(latest[1]),
      "dailyBp":daily_bp,
      "fiveDayBp":five_bp,
      "previousDate":rows[-2][0].isoformat(),
      "history":[{"date":day.isoformat(),"yieldPct":round_two(value)} for day,value in rows[-50:]],
      "source":"Federal Reserve H.15 via FRED",
      "series":"DGS2",
      "method":"Daily 2-year Treasury constant maturity yield, percentage; differences in basis points."
    }

def make_dxy_indicative(fx_rows):
    """ICE USDX basket formula applied to FRED daily H.10 exchange rates.
    Indicative end-of-day reconstruction: not an official ICE spot quote.
    """
    points={name:dict(rows) for name,rows in fx_rows.items()}
    shared=set.intersection(*(set(v) for v in points.values()))
    history=[]
    for day in sorted(shared):
        v={name:rows[day] for name,rows in points.items()}
        if any(x<=0 for x in v.values()):continue
        dxy=50.14348112 * (v["eurusd"]**(-.576)) * (v["usdjpy"]**.136) * (
            v["gbpusd"]**(-.119)) * (v["usdcad"]**.091) * (
            v["usdsek"]**.042) * (v["usdchf"]**.036)
        if math.isfinite(dxy) and 50<dxy<180:
            history.append({"date":day.isoformat(),"value":round_two(dxy)})
    if len(history)<25:raise ValueError("DXY cannot be reconstructed from sufficient common FX observations")
    latest=history[-1]
    age=(datetime.now(timezone.utc).date()-date.fromisoformat(latest["date"])).days
    if age>18:raise ValueError("DXY FX rates too old: "+latest["date"])
    return {
      "asOf":latest["date"],
      "value":latest["value"],
      "oneDayPts":round_two(latest["value"]-history[-2]["value"]),
      "fiveDayPts":round_two(latest["value"]-history[-6]["value"]),
      "history":history[-65:],
      "source":"Federal Reserve H.10 FX rates via FRED, ICE USDX index-weight formula",
      "formula":"50.14348112 * EURUSD^-0.576 * USDJPY^0.136 * GBPUSD^-0.119 * USDCAD^0.091 * USDSEK^0.042 * USDCHF^0.036",
      "type":"indicative_eod_reconstruction_not_ice_official_or_intraday",
      "series":{"eurusd":"DEXUSEU","usdjpy":"DEXJPUS","gbpusd":"DEXUSUK",
                "usdcad":"DEXCAUS","usdsek":"DEXSDUS","usdchf":"DEXSZUS"}
    }

def main():
    today=datetime.now(timezone.utc).date()
    old=json.loads(OUTPUT.read_text(encoding="utf-8")) if OUTPUT.exists() else {}
    payload=dict(old)
    urls=[]
    warnings={}
    def cpi_update():
        try:
            rows,url=fetch_bls_cpi()
            value=make_cpi(rows)
            value["source"]="U.S. Bureau of Labor Statistics"
            return value,[url]
        except Exception as exc:
            print("BLS CPI unavailable; trying FRED:",exc,file=sys.stderr)
            rows,url=fetch_series(SERIES["cpi"],date(today.year-5,1,1))
            return make_cpi(rows),[url]
    def fed_update():
        try:return nyfed_target(today)
        except Exception as exc:print("NY Fed unavailable, trying FRED:",exc,file=sys.stderr)
        low,u=fetch_series(SERIES["fedLower"],today-timedelta(days=1120))
        high,v=fetch_series(SERIES["fedUpper"],today-timedelta(days=1120))
        return make_fed(low,high),[u,v]
    def yield_update():
        # Try independent official endpoints concurrently, prefer newest valid observation.
        def csv_fred():
            rows,url=fetch_series_once(SERIES["us02y"],today-timedelta(days=180))
            return make_us02y(rows),[url]
        providers=[("Treasury CSV",lambda:treasury_csv(today)),("Treasury XML",lambda:treasury_xml(today)),("FRED CSV",csv_fred),("Treasury HTML",lambda:treasury_html(today))]
        if os.environ.get("FRED_API_KEY"):providers.append(("FRED API",lambda:fred_api_yield(today)))
        good=[]
        with ThreadPoolExecutor(max_workers=5) as pool:
            jobs=[(name,pool.submit(fn)) for name,fn in providers]
            for name,job in jobs:
                try:good.append(job.result())
                except Exception:print(name,"unavailable",file=sys.stderr)
        if not good:raise ValueError("All official 2Y endpoints unavailable")
        return max(good,key=lambda item:item[0]["asOf"])
    def dxy_update():
        try:return ecb_dxy(today)
        except Exception as exc:print("ECB unavailable, trying FRED:",exc,file=sys.stderr)
        rows={}
        links=[]
        for key in ("eurusd","usdjpy","gbpusd","usdcad","usdsek","usdchf"):
            rows[key],url=fetch_series(SERIES[key],today-timedelta(days=235))
            links.append(url)
        return make_dxy_indicative(rows),links
    tasks={"cpi":cpi_update,"fed":fed_update,"dxy":dxy_update}
    payload.pop("us02y",None)
    success=0
    with ThreadPoolExecutor(max_workers=4) as executor:
        futures={key:executor.submit(fn) for key,fn in tasks.items()}
        for key,future in futures.items():
            try:
                value,links=future.result()
                if value["asOf"] < old.get(key,{}).get("asOf",""):
                    raise ValueError("Source older than last published observation")
                payload[key]=value
                urls.extend(links)
                success+=1
                print(key,"latest",value["asOf"])
            except Exception as exc:
                warnings[key]=str(exc)
                print("WARNING",key,"preserving previous observation:",exc,file=sys.stderr)
    if not success and not old:
        raise RuntimeError("All macro sources failed: "+str(warnings))
    if not all(key in payload for key in tasks):
        raise RuntimeError("Initial macro dataset incomplete")
    payload["updatedAt"]=datetime.now(timezone.utc).isoformat(timespec="seconds")
    payload["source"]="Official BLS / NY Fed / U.S. Treasury / ECB / FRED"
    payload["sourceUrls"]=sorted(set(old.get("sourceUrls",[])+urls))
    payload["warnings"]=warnings
    OUTPUT.parent.mkdir(parents=True,exist_ok=True)
    OUTPUT.write_text(json.dumps(payload,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
if __name__=="__main__":
    try:main()
    except Exception as exc:
        print("ERROR: official FRED macro update failed; existing published data is preserved:",exc,file=sys.stderr)
        raise