"""Regional mobility snapshots, public open data; no extrapolated tracks.
Fintraffic AIS CC BY 4.0, filtered to fresh regional position observations.
adsb.lol ODbL 1.0, bounded airport-region snapshots, restricted to large civil-type
aircraft with public airline-like callsign. No identity, ownership, or track publication.
"""
import json, math, time, gzip, os, ssl, socket, base64, struct
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import Request,urlopen
from urllib.error import HTTPError
from urllib.parse import urlencode

OUT=Path("data/mobility.json")
def get(url):
    with urlopen(Request(url,headers={"User-Agent":"ZAFA-Research/1.0","Digitraffic-User":"ZAFA-Research","Accept":"application/json, application/geo+json","Accept-Encoding":"gzip"}),timeout=30) as r:
        raw=r.read(8_000_001)
        if r.headers.get('Content-Encoding','').lower()=='gzip':
            with gzip.GzipFile(fileobj=__import__('io').BytesIO(raw)) as z:raw=z.read(8_000_001)
    if len(raw)>8_000_000:raise ValueError("response too large")
    return json.loads(raw)
def valid_coords(lon,lat):
    return isinstance(lon,(int,float)) and isinstance(lat,(int,float)) and math.isfinite(lon) and math.isfinite(lat) and -180<=lon<=180 and -90<=lat<=90
def ais(now):
    url="https://meri.digitraffic.fi/api/ais/v1/locations?"+urlencode({"from":int((now-1800)*1000)})
    j=get(url);points=[]
    for f in j.get("features",[]):
        try:
            if f["geometry"]["type"]!="Point":continue
            lon,lat=f["geometry"]["coordinates"][:2];p=f["properties"]
            t=float(p.get("timestampExternal",p.get("timestamp",p.get("time",0))))
            if t>1e12:t/=1000
            if not valid_coords(lon,lat) or not 0<=now-t<=1800 or not 8<=lon<=33 or not 53<=lat<=67:continue
            # Public regional position only, no vessel ID or ownership.
            sog=p.get("sog");cog=p.get("cog")
            points.append([round(lon,4),round(lat,4),int(t),round(sog,1) if isinstance(sog,(int,float)) and 0<=sog<=102 else None,round(cog,1) if isinstance(cog,(int,float)) and 0<=cog<360 else None])
        except (KeyError,ValueError,TypeError,IndexError):continue
    if not points:raise ValueError("No valid recent Baltic positions")
    points.sort(key=lambda x:x[2],reverse=True)
    return {"source":"Fintraffic / digitraffic.fi","license":"CC BY 4.0","coverage":"Finnish receivers / Baltic region only","asOf":datetime.fromtimestamp(points[0][2],timezone.utc).isoformat(),"observed":len(points),"points":points[:1800]}
def _ws_frames(sock):
    """Minimal RFC 6455 reader (server frames are unmasked). Yields complete text/binary payloads."""
    buf=b""
    def need(n):
        nonlocal buf
        while len(buf)<n:
            chunk=sock.recv(65536)
            if not chunk:raise ConnectionError("closed")
            buf+=chunk
        out,buf_rest=buf[:n],buf[n:]
        buf=buf_rest
        return out
    parts=[]
    while True:
        b1,b2=need(2);op=b1&15;n=b2&127
        if n==126:n=struct.unpack(">H",need(2))[0]
        elif n==127:n=struct.unpack(">Q",need(8))[0]
        if b2&128:mask=need(4)
        data=need(n) if n else b""
        if b2&128:data=bytes(c^mask[i%4] for i,c in enumerate(data))
        if op==8:return
        if op==9:sock.sendall(_ws_frame(data,10));continue
        if op in (0,1,2):
            parts.append(data)
            if b1&128:yield b"".join(parts);parts=[]
def _ws_frame(payload,op=1):
    mask=os.urandom(4);n=len(payload)
    head=bytes([128|op])+(bytes([128|n]) if n<126 else bytes([128|126])+struct.pack(">H",n) if n<65536 else bytes([128|127])+struct.pack(">Q",n))
    return head+mask+bytes(c^mask[i%4] for i,c in enumerate(payload))
def ais_global(now,key,seconds=75):
    """aisstream.io (free API key, kept as a GitHub Actions secret, never in the frontend).
    Global PositionReport messages for a short window; one latest position per vessel, published without identifiers."""
    host="stream.aisstream.io";raw=socket.create_connection((host,443),timeout=20)
    sock=ssl.create_default_context().wrap_socket(raw,server_hostname=host);sock.settimeout(20)
    k=base64.b64encode(os.urandom(16)).decode()
    sock.sendall(("GET /v0/stream HTTP/1.1\r\nHost: "+host+"\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: "+k+"\r\nSec-WebSocket-Version: 13\r\nUser-Agent: ZAFA-Research/1.0\r\n\r\n").encode())
    head=b""
    while b"\r\n\r\n" not in head:
        c=sock.recv(4096)
        if not c:raise ConnectionError("handshake closed")
        head+=c
    if b" 101 " not in head.split(b"\r\n",1)[0]:raise ValueError("aisstream handshake refused")
    sock.sendall(_ws_frame(json.dumps({"APIKey":key,"BoundingBoxes":[[[-90,-180],[90,180]]],"FilterMessageTypes":["PositionReport"]}).encode()))
    latest={};end=time.time()+seconds
    try:
        for msg in _ws_frames(sock):
            if time.time()>end:break
            try:j=json.loads(msg)
            except ValueError:continue
            if "error" in j:raise ValueError("aisstream: "+str(j["error"])[:80])
            r=(j.get("Message") or {}).get("PositionReport") or {};m=j.get("MetaData") or {}
            lon,lat=r.get("Longitude"),r.get("Latitude")
            if not valid_coords(lon,lat) or (lon==0 and lat==0) or not r.get("Valid",True):continue
            sog=r.get("Sog");cog=r.get("Cog");vid=m.get("MMSI") or r.get("UserID")
            if vid is None:continue
            latest[vid]=[round(lon,4),round(lat,4),int(time.time()),round(sog,1) if isinstance(sog,(int,float)) and 0<=sog<=102 else None,round(cog,1) if isinstance(cog,(int,float)) and 0<=cog<360 else None]
    except (socket.timeout,ConnectionError):pass
    finally:
        try:sock.close()
        except OSError:pass
    points=list(latest.values())
    if len(points)<50:raise ValueError("aisstream returned too few positions")
    points.sort(key=lambda x:x[2],reverse=True)
    return {"source":"aisstream.io (terrestrial AIS network)","license":"aisstream.io terms","coverage":"Global coastal receivers · one latest position per vessel in a 75 s window","asOf":datetime.fromtimestamp(points[0][2],timezone.utc).isoformat(),"observed":len(points),"points":points[:15000]}
def ships(now):
    key=os.environ.get("AISSTREAM_API_KEY","").strip()
    baltic=None;err=None
    try:baltic=ais(now)
    except Exception as e:err=e
    if key:
        try:
            g=ais_global(now,key)
            if baltic:g["points"]=(g["points"]+baltic["points"])[:16800];g["observed"]=len(g["points"]);g["source"]+=" + Fintraffic / digitraffic.fi";g["coverage"]+=" · Baltic densified by Fintraffic"
            return g
        except Exception as e:
            print("global AIS unavailable:",type(e).__name__)
    if baltic:return baltic
    raise err or ValueError("No AIS source")
def aircraft(now):
    points=[];regions={};errors={}
    for name,lat,lon in [("London",51.47,-0.45),("Frankfurt",50.04,8.56),("New York",40.64,-73.78),("Paris",49.01,2.55),("Amsterdam",52.31,4.76),("Madrid",40.47,-3.56),("Rome",41.80,12.25),("Bucharest",44.57,26.08),("Istanbul",41.26,28.74),("Chicago",41.98,-87.90),("Los Angeles",33.94,-118.41),("Atlanta",33.64,-84.43),("Dallas",32.90,-97.04),("Tokyo",35.55,139.78),("Singapore",1.36,103.99),("Sydney",-33.95,151.18)]:
        try:
            j=get(f"https://api.adsb.lol/v2/point/{lat}/{lon}/100")
            if not isinstance(j.get("ac"),list):raise ValueError("invalid aircraft response")
            count=0
            for a in j["ac"]:
                x,y=a.get("lon"),a.get("lat")
                if not valid_coords(x,y):continue
                if a.get("category") not in ("A3","A4","A5"):continue
                flags=a.get("dbFlags",0)
                if isinstance(flags,int) and flags&1:continue
                flight=str(a.get("flight","")).strip()
                if not (len(flight)>=5 and flight[:3].isalpha() and flight[3:4].isdigit()):continue
                seen=a.get("seen_pos")
                if not isinstance(seen,(int,float)) or not 0<=seen<=120:continue
                altitude=a.get("alt_baro")
                if not isinstance(altitude,(int,float)) or not 1000<=altitude<=50000:continue
                heading=a.get("track")
                points.append([round(x,3),round(y,3),int(time.time()-seen),round(altitude),round(heading) if isinstance(heading,(int,float)) and 0<=heading<360 else None,name]);count+=1
            regions[name]=count
        except HTTPError as e:errors[name]="HTTP "+str(e.code)
        except Exception as e:errors[name]=type(e).__name__
        time.sleep(1.2)
    if not regions:raise ValueError("ADS-B unavailable: "+", ".join(k+" "+v for k,v in errors.items()))
    return {"source":"adsb.lol contributors","license":"ODbL 1.0","coverage":"Selected civil aviation hubs in Europe, North America and Asia-Pacific; radius 100 nautical miles each; large civil-type aircraft only","asOf":datetime.now(timezone.utc).isoformat(),"observed":len(points),"regions":regions,"errors":errors,"points":points[:2000]}
def main():
    old=json.loads(OUT.read_text()) if OUT.exists() else {}
    feeds=dict(old.get("feeds",{}));errors={}
    for name,fn in [("ships",ships),("aircraft",aircraft)]:
        try:
            feeds[name]=fn(time.time());print(name,feeds[name]["observed"],"observations")
        except Exception as e:
            errors[name]=str(e)[:150];print(name,"unavailable")
    OUT.write_text(json.dumps({"version":1,"checkedAt":datetime.now(timezone.utc).isoformat(),"feeds":feeds,"errors":errors},indent=2)+"\n")
if __name__=="__main__":main()
