import sys,unittest
from datetime import datetime,timezone
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
from update_intelligence import parse_regional_energy,parse_chokepoints
class EarthTests(unittest.TestCase):
    def test_energy(self):
        now=datetime(2026,12,2,12,tzinfo=timezone.utc)
        rows=[dict(respondent="TEX",type="D",period="2026-12-02T10",value=110,**{"value-units":"megawatthours"}),dict(respondent="TEX",type="D",period="2026-12-01T10",value=100,**{"value-units":"megawatthours"}),dict(respondent="US48",type="D",period="2026-12-02T10",value=999,**{"value-units":"megawatthours"})]
        x=parse_regional_energy(rows,now);self.assertEqual(x["value"],1);self.assertEqual(x["items"][0]["change24h"],10)
    def test_chokepoints(self):
        rows=[{"attributes":dict(date="2026-12-01",portid="suez",portname="Suez Canal",n_total=20,n_tanker=5,n_container=4,n_cargo=15)},{"attributes":dict(date="2026-11-30",portid="suez",portname="Suez Canal",n_total=10,n_tanker=99,n_container=4,n_cargo=5)}]
        x=parse_chokepoints(rows,"2026-11-01","2026-12-01");self.assertEqual(x["items"][0]["value"],20);self.assertEqual(len(x["items"][0]["history"]),1);self.assertIsNone(x["items"][0]["change7d"])
    def test_empty(self):
        with self.assertRaises(ValueError):parse_chokepoints([],"2026-11-01","2026-12-01")
if __name__=="__main__":unittest.main()
