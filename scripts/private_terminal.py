#!/usr/bin/env python3
"""Personal read-only terminal on loopback. Broker credentials stay in this process."""
import getpass, json, os, re, threading, time, webbrowser
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit
from urllib.request import Request, urlopen
from test_capital_connection import collect_snapshot, ProbeError

ROOT=Path(__file__).resolve().parents[1]
HOST="127.0.0.1"
PORT=8765
ORIGIN=f"http://{HOST}:{PORT}"
STATIC={"index.html","global-intelligence.css","terminal.css","cfd-feed.js","quant-baseline.js","quant-curves.js","quant-panel.js","global-intelligence.js","market-agents.js","terminal.js","private-cfd-chart.js","neural-pulse.js","neural-pulse.css","world-observatory.js","world-observatory.css"}
PUBLIC={"sector_performance.json","sector_weights.json","vix_30d.json","cot_tff.json","macro_indicators.json","ndx_breadth.json","intelligence.json","agent_report.json","cfd_connection.json","world_markets.json","mobility.json"}
REMOTE="https://raw.githubusercontent.com/zafa77/FIN-DASHBOARD/main/data/"
CSP="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self' https://cdn.jsdelivr.net https://earthquake.usgs.gov; img-src 'self' data: https://gibs.earthdata.nasa.gov; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
class Feed:
    def __init__(self, credentials, collector=collect_snapshot):
        self.credentials=credentials
        self.collector=collector
        self.lock=threading.Lock()
        self.at=-1e9
        self.snapshot=None
        self.error=None
    def read(self):
        with self.lock:
            if time.monotonic()-self.at>=60:
                self.at=time.monotonic()
                try:
                    self.snapshot=self.collector(self.credentials)
                    self.error=None
                except ProbeError as e:self.snapshot=None;self.error=str(e)
                except Exception:self.snapshot=None;self.error="Unexpected broker response"
            return self.snapshot,self.error

class PublicData:
    def __init__(self):self.cache={};self.lock=threading.Lock()
    def read(self,name):
        with self.lock:
            entry=self.cache.get(name)
            if entry and time.monotonic()-entry[0]<300:return entry[1]
        try:
            with urlopen(Request(REMOTE+name,headers={"User-Agent":"ZAFA-Private-Research/1.0"}),timeout=10) as r:
                body=r.read(8_000_001)
            if len(body)>8_000_000:raise ValueError()
            json.loads(body)
        except Exception:
            if entry:return entry[1]
            p=ROOT/"data"/name
            if not p.is_file():return None
            body=p.read_bytes()
        with self.lock:self.cache[name]=(time.monotonic(),body)
        return body

def private_html():
    text=(ROOT/"index.html").read_text(encoding="utf-8")
    # External scripts cannot execute in a page containing private market data.
    text=re.sub(r'<script\b[^>]*\bsrc=["\']https?://[^>]*>.*?</script>', '<p class="small-note" style="padding:12px">Widget extern disponibil pe <a href="https://zafa77.github.io/FIN-DASHBOARD/" target="_blank" rel="noopener noreferrer">terminalul public</a>.</p>',text,flags=re.I|re.S)
    text=re.sub(r'<iframe\b[^>]*>.*?</iframe>','<p>Calendarul extern este disponibil pe terminalul public.</p>',text,flags=re.I|re.S)
    text=text.replace("</head>",'<meta name="zafa-private-mode" content="local"></head>',1)
    return text.encode("utf-8")

class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args):pass
    def reply(self,status,body,kind="application/json"):
        self.send_response(status)
        self.send_header("Content-Type",kind)
        self.send_header("Content-Length",str(len(body)))
        self.send_header("Cache-Control","no-store")
        self.send_header("Content-Security-Policy",CSP)
        self.send_header("X-Content-Type-Options","nosniff")
        self.send_header("X-Frame-Options","DENY")
        self.send_header("Referrer-Policy","no-referrer")
        self.end_headers()
        try:self.wfile.write(body)
        except (BrokenPipeError,ConnectionResetError):pass
    def do_GET(self):
        if self.headers.get("Host")!=f"{HOST}:{PORT}" or self.headers.get("Sec-Fetch-Site")=="cross-site":
            return self.reply(403,b'{"error":"Local access only"}')
        path=urlsplit(self.path).path
        if path=="/private/cfd":
            if self.headers.get("X-Zafa-Local")!="1" or self.headers.get("Origin") not in (None,ORIGIN):
                return self.reply(403,b'{"error":"Local access only"}')
            snapshot,error=self.server.feed.read()
            return self.reply(200 if snapshot else 503,json.dumps(snapshot or {"error":error or "CFD unavailable"}).encode())
        if path.startswith("/data/") and path[6:] in PUBLIC:
            body=self.server.public.read(path[6:])
            return self.reply(200,body) if body is not None else self.reply(404,b'{}')
        name=path[1:] or "index.html"
        if name not in STATIC:return self.reply(404,b'{}')
        if name=="index.html":return self.reply(200,private_html(),"text/html; charset=utf-8")
        p=ROOT/name
        if not p.is_file():return self.reply(404,b'{}')
        return self.reply(200,p.read_bytes(),"text/css; charset=utf-8" if name.endswith(".css") else "application/javascript; charset=utf-8")

def main():
    print("ZAFA Private Terminal — Capital.com DEMO, read-only.")
    print("Credentials stay in memory; no orders, no public price publication.")
    credentials={}
    for name,prompt in [("CAP_IDENTIFIER","Capital.com email: "),("CAP_API_KEY","DEMO API key: "),("CAP_API_PASSWORD","Custom API key password: ")]:
        credentials[name]=os.environ.get(name) or getpass.getpass(prompt)
    server=ThreadingHTTPServer((HOST,PORT),Handler)
    server.feed=Feed(credentials);server.public=PublicData()
    print("Open "+ORIGIN+" — keep this window running. Ctrl+C to stop.")
    webbrowser.open(ORIGIN+'/#quant-monitor')
    try:server.serve_forever()
    except KeyboardInterrupt:pass
    finally:server.server_close()
if __name__=="__main__":main()
