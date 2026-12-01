#!/usr/bin/env python3
"""Read-only demo connectivity test. No account data, prices or tokens are logged or published."""
import json, os, re, sys, math
from datetime import datetime, timezone, timedelta
from urllib.request import Request, build_opener, HTTPRedirectHandler
from urllib.parse import urlencode, quote
from urllib.error import HTTPError, URLError

BASE="https://demo-api-capital.backend-capital.com/api/v1"
class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs): return None
OPENER=build_opener(NoRedirect())
class ProbeError(Exception): pass
def request(path,headers=None,payload=None,method="GET",stage="request"):
    h={"Accept":"application/json","User-Agent":"ZAFA-Research/1.0",**(headers or {})}
    data=None
    if payload is not None:
        h["Content-Type"]="application/json"
        data=json.dumps(payload).encode()
    try:
        with OPENER.open(Request(BASE+path,data=data,headers=h,method=method),timeout=20) as r:
            return json.loads(r.read(3000000) or b"{}"),r.headers
    except HTTPError as e:
        # Fixed allowlist of generic diagnostic codes only; never print response bodies.
        raise ProbeError(f"{stage}: HTTP {e.code}") from None
    except (URLError,TimeoutError): raise ProbeError(f"{stage}: network or timeout") from None
    except (ValueError,TypeError): raise ProbeError(f"{stage}: invalid response") from None
def check_bar(row,now):
    try:
        t=datetime.fromisoformat(row["snapshotTimeUTC"].replace("/","-").replace("Z","+00:00"))
        if t.tzinfo is None:t=t.replace(tzinfo=timezone.utc)
        if t+timedelta(minutes=5)>now or t.minute%5 or t.second or t.microsecond:return None
        values=[]
        for k in ("openPrice","highPrice","lowPrice","closePrice"):
            a,b=float(row[k]["bid"]),float(row[k]["ask"])
            if not (math.isfinite(a) and math.isfinite(b) and 0<a<=b):return None
            values.append((a+b)/2)
        o,h,l,c=values
        if not l<=min(o,c)<=max(o,c)<=h:return None
        return [int(t.timestamp()*1000),*values]
    except (ValueError,TypeError,KeyError,AttributeError):return None
def collect_snapshot(credentials=None, progress=lambda x:None):
    credentials=credentials if credentials is not None else os.environ
    key=credentials.get("CAP_API_KEY","").strip()
    login=credentials.get("CAP_IDENTIFIER","").strip()
    password=credentials.get("CAP_API_PASSWORD","")
    if not all((key,login,password)):raise ProbeError("Missing one or more required GitHub secrets")
    progress("PASS: three secrets configured (values hidden)")
    _,h=request("/session",{"X-CAP-API-KEY":key},{"identifier":login,"password":password,"encryptedPassword":False},"POST","DEMO authentication")
    auth={"CST":h.get("CST"),"X-SECURITY-TOKEN":h.get("X-SECURITY-TOKEN")}
    if not all(auth.values()):raise ProbeError("Authentication: session headers missing")
    progress("PASS: DEMO session authenticated")
    try:
        matches=[]
        for term in ("US100","Nasdaq","US Tech 100"):
            data,_=request("/markets?"+urlencode({"searchTerm":term}),auth,stage="market search")
            for m in data.get("markets",[]):
                epic=str(m.get("epic",""));name=str(m.get("instrumentName",""))
                if m.get("instrumentType")!="INDICES" or not re.fullmatch(r"[A-Za-z0-9._-]{1,60}",epic):continue
                if m.get("expiry") not in ("-",None,""):continue
                if re.search(r"weekend|future|forward|mini|micro|daily|weekly",name,re.I):continue
                if epic.upper() in ("US100","NAS100") or re.search(r"nasdaq.?100|us\s*(tech\s*)?100",name,re.I):
                    matches.append(epic)
            if matches:break
        matches=list(dict.fromkeys(matches))
        if not matches:raise ProbeError("Market discovery: no eligible Nasdaq cash index found")
        preferred=next((x for x in matches if x.upper() in ("US100","NAS100")),None)
        if not preferred and len(matches)!=1:raise ProbeError("Market discovery: ambiguous Nasdaq cash index")
        epic=preferred or matches[0]
        market,_=request("/markets/"+quote(epic,safe=""),auth,stage="market details")
        inst=market.get("instrument",{})
        if inst.get("type")!="INDICES" or inst.get("expiry") not in ("-",None,""):raise ProbeError("Unexpected market type")
        progress("PASS: Nasdaq cash index identified")
        data,_=request("/prices/"+quote(epic,safe="")+"?resolution=MINUTE_5&max=600",auth,stage="M5 history")
        now=datetime.now(timezone.utc)
        valid={b[0]:b for row in data.get("prices",[]) if (b:=check_bar(row,now)) is not None}
        if len(valid)<2:raise ProbeError("History: insufficient valid closed M5 observations")
        progress("PASS: numeric closed M5 OHLC received and validated (not published)")
        return {"instrument":"CAPITALCOM:NAS100","source":"Capital.com demo API","bars":[valid[k] for k in sorted(valid)],"receivedAt":now.isoformat(),"marketStatus":str(market.get("snapshot",{}).get("marketStatus","UNKNOWN"))}
    finally:
        try:request("/session",auth,method="DELETE",stage="logout")
        except ProbeError:progress("Session close not confirmed; session expires automatically")
def main():
    collect_snapshot(progress=lambda x:print(x,flush=True))
    print("PASS: direct GitHub to Capital.com DEMO connectivity",flush=True)
if __name__=="__main__":
    try:main()
    except ProbeError as e:print("FAIL:",str(e),flush=True);sys.exit(1)
    except Exception:print("FAIL: unexpected response structure",flush=True);sys.exit(1)
