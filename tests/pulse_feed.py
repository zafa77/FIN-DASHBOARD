"""Puls collector: feed parsing keeps only recent https items on the publisher's own site; ratio maths needs history."""
import sys
from datetime import datetime, timezone
sys.path.insert(0, "scripts")
import update_pulse as P

now = datetime(2026, 12, 17, 12, tzinfo=timezone.utc)
rss = b"""<?xml version="1.0"?><rss><channel>
<item><title> Rate <b>decision</b>
 today </title><link>https://www.example.gov/a</link><pubDate>Thu, 17 Dec 2026 09:00:00 EST</pubDate></item>
<item><title>Elsewhere</title><link>https://evil.example.com/x</link><pubDate>Thu, 17 Dec 2026 09:00:00 GMT</pubDate></item>
<item><title>Plain http</title><link>http://www.example.gov/b</link><pubDate>Thu, 17 Dec 2026 09:00:00 GMT</pubDate></item>
<item><title>Old</title><link>https://www.example.gov/old</link><pubDate>Thu, 01 Jan 2026 09:00:00 GMT</pubDate></item>
<item><title>Future</title><link>https://www.example.gov/f</link><pubDate>Thu, 31 Dec 2026 09:00:00 GMT</pubDate></item>
<item><title>No date</title><link>https://www.example.gov/n</link></item>
<item><title>Earlier</title><link>https://www.example.gov/e</link><pubDate>Wed, 16 Dec 2026 10:00:00 GMT</pubDate></item>
<item><title>Earlier again</title><link>https://www.example.gov/e</link><pubDate>Wed, 16 Dec 2026 10:00:00 GMT</pubDate></item>
</channel></rss>"""
rows = P.parse_feed(rss, "https://www.example.gov/", now)
assert [r["link"] for r in rows] == ["https://www.example.gov/a", "https://www.example.gov/e"], rows
assert rows[0]["title"] == "Rate decision today" and rows[0]["date"] == "2026-12-17T14:00:00+00:00", rows[0]
rdf = b"""<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns="http://purl.org/rss/1.0/" xmlns:dc="http://purl.org/dc/elements/1.1/">
<item><title>Monetary policy</title><link>https://www.example.gov/m</link><dc:date>2026-12-16T13:45:00+01:00</dc:date></item></rdf:RDF>"""
assert P.parse_feed(rdf, "https://www.example.gov/", now)[0]["date"] == "2026-12-16T12:45:00+00:00"
v = [100] * 59 + [300]
m = P.measure(v)
assert m["ratio"] == 3.0 and m["last"] == 300 and m["lastIndex"] == 59, m
assert P.measure([None] * 30) is None and P.measure([5] * 10) is None
days = ["2026-12-15", "2026-12-16"]
assert P.series([{"timestamp": "2026121600", "views": 7}, {"timestamp": "2026121500", "views": -1}, {"timestamp": "bad", "views": 3}], days) == [None, 7]
assert len({t[0] for t in P.TOPICS}) == len(P.TOPICS) and all(" " not in t[3] for t in P.TOPICS)
print("pulse feed ok")
