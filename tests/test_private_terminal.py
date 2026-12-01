import datetime, http.client, json, pathlib, sys, threading, unittest
from unittest.mock import patch
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/"scripts"))
import private_terminal as pt
from test_capital_connection import check_bar, ProbeError

class PrivateTerminalTest(unittest.TestCase):
    def test_bar_validation(self):
        now=datetime.datetime(2026,12,1,16,0,tzinfo=datetime.timezone.utc)
        valid={"snapshotTimeUTC":"2026-12-01T15:50:00"}
        for k,v in [("openPrice",100),("highPrice",103),("lowPrice",99),("closePrice",102)]:
            valid[k]={"bid":v-.5,"ask":v+.5}
        b=check_bar(valid,now)
        self.assertEqual(b[1:],[100,103,99,102])
        self.assertIsNone(check_bar({**valid,"snapshotTimeUTC":"2026-12-01T15:58:00"},now))
        self.assertIsNone(check_bar({**valid,"snapshotTimeUTC":"2026-12-01T16:00:00"},now))
        self.assertIsNone(check_bar({**valid,"highPrice":{"bid":98,"ask":99}},now))
    def test_cache_and_fail_closed(self):
        calls=[]
        def collector(c):
            calls.append(c)
            if len(calls)>1:raise ProbeError("DEMO authentication: HTTP 401")
            return {"instrument":"CAPITALCOM:NAS100","bars":[[0,100,103,99,102]],"marketStatus":"TRADEABLE"}
        feed=pt.Feed({"CAP_API_KEY":"fake"},collector)
        self.assertIsNotNone(feed.read()[0]);self.assertIsNotNone(feed.read()[0])
        self.assertEqual(len(calls),1)
        feed.at-=61
        value,error=feed.read()
        self.assertIsNone(value);self.assertEqual(error,"DEMO authentication: HTTP 401")
    def test_local_routes(self):
        server=pt.ThreadingHTTPServer((pt.HOST,0),pt.Handler)
        port=server.server_address[1]
        server.feed=pt.Feed({},lambda c:{"instrument":"CAPITALCOM:NAS100","bars":[[0,100,103,99,102]],"marketStatus":"TRADEABLE"})
        server.public=type("Public",(),{"read":lambda self,name:b'{"version":1}'})()
        t=threading.Thread(target=server.serve_forever,daemon=True);t.start()
        try:
            with patch.object(pt,"PORT",port),patch.object(pt,"ORIGIN",f"http://127.0.0.1:{port}"):
                def req(path,headers=None):
                    c=http.client.HTTPConnection("127.0.0.1",port,timeout=3)
                    c.request("GET",path,headers=headers or {})
                    r=c.getresponse();data=r.read();result=r.status,dict(r.getheaders()),data;c.close();return result
                self.assertEqual(req("/private/cfd")[0],403)
                self.assertEqual(req("/private/cfd",{"X-Zafa-Local":"1","Sec-Fetch-Site":"cross-site"})[0],403)
                self.assertEqual(req("/private/cfd",{"X-Zafa-Local":"1","Host":"evil.example"})[0],403)
                self.assertEqual(req("/private/cfd",{"X-Zafa-Local":"1","Origin":"https://evil.example"})[0],403)
                status,headers,data=req("/private/cfd",{"X-Zafa-Local":"1"})
                self.assertEqual(status,200);self.assertEqual(json.loads(data)["instrument"],"CAPITALCOM:NAS100")
                self.assertEqual(headers["Cache-Control"],"no-store")
                self.assertNotIn("Access-Control-Allow-Origin",headers)
                self.assertEqual(req("/scripts/private_terminal.py")[0],404)
                self.assertEqual(req("/.git/config")[0],404)
                self.assertEqual(req("/data/cfd_connection.json")[0],200)
                status,headers,data=req("/")
                self.assertEqual(status,200)
                self.assertIn(b'zafa-private-mode',data)
                self.assertNotIn(b'<script type="text/javascript" src="https://',data)
                self.assertNotIn(b'<iframe',data)
                self.assertIn("frame-ancestors 'none'",headers["Content-Security-Policy"])
        finally:server.shutdown();server.server_close();t.join()

if __name__=="__main__":unittest.main()
