"""Parallel specialist research tasks; fact-checked synthesis with optional LLM selection."""
import json, math, os, statistics
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import Request,urlopen
from urllib.error import HTTPError
D=Path("data")
def read(name):
    try:return json.loads((D/name).read_text())
    except (OSError,ValueError):return {}
def fact(id,label,v,date,source,hours,unit="",warning=False):
    if not isinstance(v,(float,int)) or isinstance(v,bool) or not math.isfinite(v):return None
    try:
        t=datetime.fromisoformat((date+"-01" if len(date)==7 else date).replace("Z","+00:00"))
        if t.tzinfo is None:t=t.replace(tzinfo=timezone.utc)
        age=(datetime.now(timezone.utc)-t).total_seconds()/3600
        usable=0<=age<=hours and not warning
    except (TypeError,ValueError,AttributeError):usable=False
    return dict(id=id,label=label,value=round(v,4),asOf=date,source=source,unit=unit,usable=usable)
def note(id,ids,text,direction="neutral"):
    return dict(id=id,ids=ids,text=text,direction=direction)
def pack(id,name,facts,notes):
    fs=[f for f in facts if f]
    allowed={f["id"] for f in fs if f["usable"]}
    ns=[n for n in notes if set(n["ids"])<=allowed]
    return dict(id=id,name=name,facts=fs,notes=ns,status="ready" if ns else "unavailable")
def macro():
    j=read("macro_indicators.json");c=j.get("cpi",{});f=j.get("fed",{});y=j.get("us02y",{});d=j.get("dxy",{});w=j.get("warnings",{})
    a=[fact("cpi","CPI YoY",c.get("yoy"),c.get("asOf"),"BLS/FRED",1800,"%",w.get("cpi")),fact("fed","Fed target upper",f.get("upper"),f.get("asOf"),"NY Fed/FRED",168,"%",w.get("fed")),fact("rates","US02Y change 5D",y.get("fiveDayBp"),y.get("asOf"),"Treasury/FRED",144,"bp",w.get("us02y")),fact("dxy","DXY indicative 5D",d.get("fiveDayPts"),d.get("asOf"),"ECB/FRED",144,"pts",w.get("dxy"))]
    v=y.get("fiveDayBp",0) or 0
    return pack("macro","Macro Agent",a,[note("policy",["cpi","fed"],"Inflația și dobânda oferă context de politică monetară, nu un semnal intraday."),note("rates",["rates"],"Randamentele scad: posibil sprijin pentru growth." if v<=-8 else "Randamentele cresc: posibilă presiune asupra growth." if v>=8 else "Randamentele nu confirmă o direcție.", "positive" if v<=-8 else "negative" if v>=8 else "neutral"),note("dollar",["dxy"],"Dolarul indicativ este un factor de context, nu o relație cauzală garantată.")])
def positioning():
    rows=read("cot_tff.json").get("markets",{}).get("NQ",{}).get("observations",[])
    r=rows[-1] if rows else {};p=rows[-2] if len(rows)>1 else {};a=r.get("leveragedFunds",{});b=p.get("leveragedFunds",{});v=a.get("netPctOI");u=b.get("netPctOI");delta=v-u if isinstance(v,(int,float)) and isinstance(u,(int,float)) else None
    return pack("position","Institutional Agent",[fact("net","CFTC net/OI",v,r.get("date"),"CFTC",360,"%"),fact("delta","CFTC net/OI change",delta,r.get("date"),"CFTC",360,"pp")],[note("shift",["net","delta"],"Poziționarea netă a fondurilor cu levier s-a îmbunătățit." if delta and delta>0 else "Poziționarea netă nu s-a îmbunătățit. CFTC este săptămânal, nu intraday.","positive" if delta and delta>=2 else "negative" if delta and delta<=-2 else "neutral")])
def market():
    b=read("ndx_breadth.json");j=read("sector_performance.json");s=j.get("sectors",{});a=s.get("XLK",{});adv=b.get("advances");covered=b.get("covered");v=100*adv/covered if isinstance(adv,int) and isinstance(covered,int) and covered>=95 else None
    t=a.get("1M",0) or 0
    return pack("market","Market Agent",[fact("breadth","NDX advances",v,b.get("asOf"),"Yahoo/Nasdaq breadth",144,"%"),fact("tech","XLK 1M",a.get("1M"),j.get("asOf"),"State Street NAV",144,"%")],[note("participation",["breadth"],"Participare largă la ultima închidere." if v is not None and v>=60 else "Participare slabă la ultima închidere." if v is not None and v<=40 else "Participare echilibrată la ultima închidere.","positive" if v is not None and v>=60 else "negative" if v is not None and v<=40 else "neutral"),note("leadership",["tech"],"Tehnologia are avans lunar." if t>2 else "Tehnologia este sub presiune lunar." if t< -2 else "Tehnologia nu arată o direcție lunară puternică.","positive" if t>2 else "negative" if t< -2 else "neutral")])
def risk():
    rows=read("vix_30d.json").get("observations",[]);r=rows[-1] if rows else {};p=rows[-6] if len(rows)>=6 else {};v=r.get("close");u=p.get("close");d=v-u if isinstance(v,(int,float)) and isinstance(u,(int,float)) else None
    return pack("risk","Risk Agent",[fact("vix","VIX close",v,r.get("date"),"Cboe",144,"pts"),fact("vix5","VIX change 5D",d,r.get("date"),"Cboe",144,"pts")],[note("volatility",["vix","vix5"],"Volatilitatea implicită a scăzut, dar nu garantează creșterea Nasdaq." if d and d<=-2 else "Volatilitatea implicită a crescut; atenție la risc." if d and d>=2 else "Volatilitatea nu confirmă o schimbare puternică.","positive" if d and d<=-2 else "negative" if d and d>=2 else "neutral")])
def attention():
    j=read("intelligence.json");a=j.get("feeds",{}).get("attention",{});r=(a.get("items") or [{}])[0]
    return pack("attention","Attention Agent",[fact("attention","Wikipedia attention ratio",r.get("ratio"),r.get("date"),"Wikimedia",96,"x",j.get("errors",{}).get("attention"))],[note("interest",["attention"],"Interesul public față de subiectul monitorizat este contextual; nu măsoară ordine sau fluxuri de capital.")])
def news():
    j=read("intelligence.json");r=j.get("feeds",{}).get("news",{})
    return pack("news","News Agent",[fact("news","News coverage share",r.get("value"),r.get("asOf"),"GDELT",3,"%",j.get("errors",{}).get("news"))],[note("coverage",["news"],"Intensitatea știrilor monitorizate nu măsoară sentimentul și nu stabilește direcția Nasdaq.")])
def physical_agent(id,name,feed,label,unit,hours,description):
    j=read("intelligence.json");r=j.get("feeds",{}).get(feed,{})
    return pack(id,name,[fact(id,label,r.get("value"),r.get("asOf"),r.get("source",feed),hours,unit,j.get("errors",{}).get(feed))],[note("context",[id],description)])
def weather():
    return physical_agent("weather","Weather Agent","weather","Active severe/extreme US alerts","alerts",3,"Alertele meteo sunt context operațional; numărul lor nu măsoară pierderi economice sau direcția Nasdaq.")
def orbit():
    return physical_agent("orbit","Orbit Agent","orbit","VIIRS detections 24h","detections",8,"Anomaliile termice pot include incendii și activitate industrială; nu reprezintă direct producție de petrol sau gaze.")
def official():
    return physical_agent("official","Fed Watch","official","Fed press releases 24h","releases",3,"Monitorizare a comunicatelor oficiale; numărul comunicatelor nu reprezintă sentiment sau surpriză monetară.")
def energy():
    return physical_agent("energy","Energy Agent","energy","US48 hourly reported demand","MWh",12,"Cererea de energie depinde de vreme, oră și industrie; nu este semnal direcțional Nasdaq.")
def maritime():
    return physical_agent("maritime","Maritime Agent","maritime","Reported daily port calls","calls",336,"Traficul portuar agregat este publicat cu întârziere; nu măsoară direct producția industrială sau fluxul de capital.")
def volcurve():
    return physical_agent("volcurve","Volatility Curve","volcurve","VIX3M minus VIX","pts",168,"Diferența între indicii de volatilitate implicită la 3 luni și 30 zile descrie structura pe maturități; nu este curba futures VIX.")
def shortvolume():
    return physical_agent("shortvolume","Short Volume Agent","shortvolume","FINRA reported short-volume ratio, tech basket","%",168,"Raport ponderat din tranzacțiile raportate FINRA, nu short interest, poziție netă sau întreaga piață.")
def passengers():
    return physical_agent("passengers","Travel Agent","passengers","US airport checkpoint screenings","people",240,"Traficul TSA este un indicator de activitate publicat zilnic; nu măsoară pasageri unici sau direcția pieței.")
def contracts():
    return physical_agent("contracts","Government Contracts Agent","contracts","Sample of major federal contract actions","actions",1080,"Top 100 tranzacții contractuale ordonate după obligație pozitivă, minimum 10 mil. USD, ultimele 45 de zile; nu totalul federal și nu un semnal intraday.")
def correlations():
    macro=read("macro_indicators.json")
    series={
      "VIX":({r["date"]:r["close"] for r in read("vix_30d.json").get("observations",[])}, "Cboe"),
      "US02Y":({r["date"]:r["yieldPct"] for r in macro.get("us02y",{}).get("history",[])}, "Treasury/FRED"),
      "DXY indicativ":({r["date"]:r["value"] for r in macro.get("dxy",{}).get("history",[])}, "ECB/FRED")
    }
    # Cash index daily closes (research only), not futures and not the intraday CFD feed.
    try:
        import yfinance as yf
        h=yf.Ticker("^NDX").history(period="6mo",interval="1d",auto_adjust=False,raise_errors=False,timeout=20)
        ndx={str(t.date()):float(v) for t,v in h["Close"].items() if math.isfinite(float(v)) and float(v)>0 and str(t.date())<datetime.now(timezone.utc).date().isoformat()}
        if len(ndx)>=21:series["Nasdaq-100 cash index"]=({d:math.log(v)*100 for d,v in ndx.items()},"Yahoo Finance ^NDX daily close (log change)")
    except Exception:print("Nasdaq cash research history unavailable")
    out=[]
    for i,(a,(x,xs)) in enumerate(series.items()):
        for b,(y,ys) in list(series.items())[i+1:]:
            days=sorted(set(x)&set(y))[-61:]
            # Use changes over identical endpoints, not correlation of price levels.
            p=[];q=[]
            for d,e in zip(days,days[1:]):
                try:
                    if (datetime.fromisoformat(e)-datetime.fromisoformat(d)).days>4:continue
                    v=float(x[e])-float(x[d]);w=float(y[e])-float(y[d])
                    if math.isfinite(v) and math.isfinite(w):p.append(v);q.append(w)
                except (TypeError,ValueError):continue
            if len(p)<20:continue
            try:r=statistics.correlation(p,q)
            except statistics.StatisticsError:continue
            if math.isfinite(r):out.append(dict(a=a,b=b,r=round(r,3),n=len(p),start=days[0],end=days[-1],sources=[xs,ys],method="Pearson of changes over common observation dates"))
    return out
def choose(agent,key):
    # LLM can only select existing, validated interpretations. No prose or numbers accepted.
    notes=agent["notes"]
    if not key or not notes:return agent
    try:
        payload={"model":"openai/gpt-oss-20b","messages":[{"role":"system","content":"Choose up to two most relevant candidate interpretation IDs for a Nasdaq context report. Return JSON object {ids: [string]}. Do not generate any prose. Only use IDs provided."},{"role":"user","content":json.dumps({"facts":[f for f in agent["facts"] if f["usable"]],"candidates":notes},ensure_ascii=False)}],"response_format":{"type":"json_object"},"reasoning_effort":"low","max_completion_tokens":768}
        from groq import Groq
        with Groq(api_key=key,timeout=25.0,max_retries=0) as client:
            completion=client.chat.completions.create(**payload)
        ids=json.loads(completion.choices[0].message.content)["ids"]
        if not isinstance(ids,list) or not 1<=len(ids)<=2 or len(set(ids))!=len(ids) or not set(ids)<=set(n["id"] for n in notes):raise ValueError("Invalid selection")
        agent["notes"]=[n for n in notes if n["id"] in ids];agent["mode"]="llm_selected"
    except HTTPError as e:
        agent["mode"]="rules_fallback";agent["aiError"]="HTTP "+str(e.code)
    except Exception as e:
        agent["mode"]="rules_fallback"
        status=getattr(e,"status_code",None)
        agent["aiError"]=("HTTP "+str(status)) if isinstance(status,int) else type(e).__name__
    return agent
def run():
    key=os.environ.get("GROQ_API_KEY","")
    fs=[macro,positioning,market,risk,attention,news,weather,orbit,official,energy,maritime,volcurve,shortvolume,passengers,contracts]
    def worker(fn):
        try:return choose(fn(),key)
        except Exception:return dict(id=fn.__name__,name=fn.__name__,facts=[],notes=[],status="unavailable",mode="rules")
    with ThreadPoolExecutor(max_workers=6) as pool:agents=list(pool.map(worker,fs))
    for a in agents:a.setdefault("mode","rules")
    positive=[];negative=[]
    for a in agents:
        for n in a["notes"]:
            if n["direction"]=="positive":positive.append(a["name"]+": "+n["text"])
            if n["direction"]=="negative":negative.append(a["name"]+": "+n["text"])
    ready=sum(a["status"]=="ready" for a in agents)
    core_ready=sum(a["status"]=="ready" for a in agents if a["id"] in ("macro","position","market","risk"))
    summary="Date insuficiente pentru context robust." if core_ready<3 else "Context mixt; există factori favorabili și nefavorabili." if positive and negative else "Context parțial favorabil riscului." if positive else "Context parțial nefavorabil riscului." if negative else "Context fără direcție clară."
    report=dict(version=1,aiConfigured=bool(key),correlations=correlations(),generatedAt=datetime.now(timezone.utc).isoformat(),agents=agents,supervisor=dict(summary=summary,positive=positive,negative=negative,ready=ready,total=len(agents),execution="Fără confirmare CFD live. Nu este semnal de intrare și nu reprezintă probabilitate predictivă."),mode="hybrid" if any(a["mode"]=="llm_selected" for a in agents) else "rules",model="openai/gpt-oss-20b" if any(a["mode"]=="llm_selected" for a in agents) else None)
    (D/"agent_report.json").write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n")
    print("Agent report:",ready,"of",len(agents),report["mode"])
if __name__=="__main__":run()
