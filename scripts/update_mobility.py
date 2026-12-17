"""Regional mobility snapshots, public open data; no extrapolated tracks.
Fintraffic AIS CC BY 4.0 and Kystverket AIS NLOD 2.0, filtered to fresh regional position observations.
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
            points.append([round(lon,4),round(lat,4),int(t),round(sog,1) if isinstance(sog,(int,float)) and 0<=sog<=102 else None,round(cog,1) if isinstance(cog,(int,float)) and 0<=cog<360 else None,"B"])
        except (KeyError,ValueError,TypeError,IndexError):continue
    if not points:raise ValueError("No valid recent Baltic positions")
    points.sort(key=lambda x:x[2],reverse=True)
    return {"source":"Fintraffic / digitraffic.fi","license":"CC BY 4.0","coverage":"Finnish receivers / Baltic region only","asOf":datetime.fromtimestamp(points[0][2],timezone.utc).isoformat(),"observed":len(points),"points":points[:1800]}
KYST=("153.44.253.27",5631)
def _bits(payload):
    out=[]
    for ch in payload:
        v=ord(ch)-48
        if v>40:v-=8
        if not 0<=v<64:raise ValueError("bad armour")
        out.append(format(v,"06b"))
    return "".join(out)
def _u(b,i,n):return int(b[i:i+n],2)
def _s(b,i,n):
    v=int(b[i:i+n],2)
    return v-(1<<n) if b[i]=="1" else v
def nmea_ok(line):
    """NMEA checksum: XOR of everything between ! and *."""
    try:
        body,cs=line[1:].rsplit("*",1)
        x=0
        for ch in body:x^=ord(ch)
        return x==int(cs[:2],16)
    except (ValueError,IndexError):return False
def decode_position(line):
    """One single-fragment AIVDM position report (types 1-3 class A, 18-19 class B).
    Returns (mmsi,lon,lat,sog,cog,tagtime) or None. The MMSI is only used to keep one
    latest position per vessel and is never published."""
    tag=None
    if line.startswith("\\"):
        end=line.find("\\",1)
        if end<0:return None
        for f in line[1:end].split("*")[0].split(","):
            if f.startswith("c:"):
                try:tag=int(f[2:]);tag=tag/1000 if tag>1e12 else tag
                except ValueError:pass
        line=line[end+1:]
    i=line.find("!")
    if i<0:return None
    line=line[i:].strip()
    if not nmea_ok(line):return None
    f=line.split("*")[0].split(",")
    if len(f)<7 or not f[0][3:].startswith("VDM") or f[1]!="1":return None
    b=_bits(f[5])
    if len(b)<38:return None
    t=_u(b,0,6);mmsi=_u(b,8,30)
    if t in (1,2,3) and len(b)>=168:
        sog=_u(b,50,10);lon=_s(b,61,28)/600000;lat=_s(b,89,27)/600000;cog=_u(b,116,12)
    elif t in (18,19) and len(b)>=168:
        sog=_u(b,46,10);lon=_s(b,57,28)/600000;lat=_s(b,85,27)/600000;cog=_u(b,112,12)
    else:return None
    if not valid_coords(lon,lat) or (abs(lon-181)<1e-6 or abs(lat-91)<1e-6):return None
    return (mmsi,round(lon,4),round(lat,4),round(sog/10,1) if sog<1023 else None,round(cog/10,1) if cog<3600 else None,tag)
def barentswatch(now,cid,secret):
    """Same Kystverket open AIS (NLOD 2.0) via the BarentsWatch Live AIS API; needs a free BarentsWatch API client."""
    body=urlencode({"client_id":cid,"client_secret":secret,"scope":"ais","grant_type":"client_credentials"}).encode()
    with urlopen(Request("https://id.barentswatch.no/connect/token",data=body,headers={"Content-Type":"application/x-www-form-urlencoded","User-Agent":"ZAFA-Research/1.0"}),timeout=30) as r:
        tok=json.loads(r.read(200_000))["access_token"]
    since=datetime.fromtimestamp(now-1800,timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    with urlopen(Request("https://live.ais.barentswatch.no/v1/latest/ais?"+urlencode({"since":since}),headers={"Authorization":"Bearer "+tok,"Accept":"application/json","Accept-Encoding":"gzip","User-Agent":"ZAFA-Research/1.0"}),timeout=60) as r:
        raw=r.read(40_000_001)
        if r.headers.get("Content-Encoding","").lower()=="gzip":raw=gzip.decompress(raw)
    if len(raw)>40_000_000:raise ValueError("response too large")
    latest={}
    for m in json.loads(raw):
        try:
            if str(m.get("type","")).lower()!="position":continue
            lon,lat=m.get("longitude"),m.get("latitude")
            if not valid_coords(lon,lat) or not -10<=lon<=45 or not 55<=lat<=82:continue
            t=datetime.fromisoformat(str(m["msgtime"]).replace("Z","+00:00")).timestamp()
            if not 0<=now-t<=1800:continue
            sog=m.get("speedOverGround");cog=m.get("courseOverGround")
            k=m.get("mmsi")
            if k in latest and latest[k][2]>=t:continue
            latest[k]=[round(lon,4),round(lat,4),int(t),round(sog,1) if isinstance(sog,(int,float)) and 0<=sog<=102 else None,round(cog,1) if isinstance(cog,(int,float)) and 0<=cog<360 else None,"N"]
        except (KeyError,ValueError,TypeError):continue
    pts=sorted(latest.values(),key=lambda x:x[2],reverse=True)
    if len(pts)<20:raise ValueError("BarentsWatch returned too few positions")
    return pts
def ais_norway(now,seconds=60):
    """Kystverket open AIS stream (NLOD 2.0), Norwegian coastal receivers; one latest position per vessel."""
    sock=socket.create_connection(KYST,timeout=8);sock.settimeout(3)
    buf=b"";latest={};t0=time.time();last_ping=t0;lines=0
    try:
        while time.time()-t0<seconds:
            if time.time()-last_ping>2:
                try:sock.sendall(b"\r\n")
                except OSError:pass
                last_ping=time.time()
            try:d=sock.recv(65536)
            except socket.timeout:continue
            if not d:break
            buf+=d
            *rows,buf=buf.split(b"\n")
            for r in rows:
                lines+=1
                try:x=decode_position(r.decode("ascii","replace").strip())
                except (ValueError,IndexError):continue
                if not x:continue
                mmsi,lon,lat,sog,cog,tag=x
                ts=int(tag) if tag and 0<=now-tag<=900 else int(time.time())
                if not -10<=lon<=45 or not 55<=lat<=82:continue
                latest[mmsi]=[lon,lat,ts,sog,cog,"N"]
    finally:sock.close()
    points=list(latest.values())
    if len(points)<20:raise ValueError("Kystverket returned too few positions (%d lines)"%lines)
    points.sort(key=lambda x:x[2],reverse=True)
    return points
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
    norway=None
    bw_id=os.environ.get("BARENTSWATCH_CLIENT_ID","").strip();bw_secret=os.environ.get("BARENTSWATCH_CLIENT_SECRET","").strip()
    if bw_id and bw_secret:
        try:norway=barentswatch(now,bw_id,bw_secret)
        except Exception as e:print("BarentsWatch unavailable:",type(e).__name__)
    if norway is None:
        try:norway=ais_norway(now)
        except Exception as e:print("Kystverket stream unavailable:",type(e).__name__,str(e)[:80])
    if baltic or norway:
        bp=baltic["points"] if baltic else [];np_=norway or []
        pts=sorted(bp+np_,key=lambda x:x[2],reverse=True)[:6000]
        src=[];lic=[];cov=[]
        if baltic:src.append("Fintraffic / digitraffic.fi");lic.append("CC BY 4.0");cov.append("Baltica (receptoare Fintraffic)")
        if norway:src.append("Kystverket (Norwegian Coastal Administration)");lic.append("NLOD 2.0");cov.append("coasta Norvegiei (receptoare Kystverket)")
        return {"source":" + ".join(src),"license":" + ".join(lic),"coverage":" și ".join(cov)+"; restul lumii nu e acoperit","asOf":datetime.fromtimestamp(pts[0][2],timezone.utc).isoformat(),"observed":len(pts),"regions":{"Baltica":len(bp),"Norvegia":len(np_)},"points":pts}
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
