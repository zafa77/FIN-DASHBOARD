"""Fiscal collector parsers on fixed samples (no network)."""
import importlib.util, sys
from pathlib import Path
spec = importlib.util.spec_from_file_location("uf", Path(__file__).resolve().parent.parent / "scripts" / "update_fiscal.py")
uf = importlib.util.module_from_spec(spec); spec.loader.exec_module(uf)
assert uf.term_key("Note", "9-Year 10-Month") == "10Y" and uf.term_key("Bond", "29-Year 11-Month") == "30Y"
assert uf.term_key("Note", "1-Year 11-Month") == "2Y" and uf.term_key("Bill", "13-Week") == "13W" and uf.term_key("Bill", "27-Day") == "27D"
base = {"security_type": "Note", "security_term": "10-Year", "offering_amt": "39000000000", "bid_to_cover_ratio": "2.5", "high_yield": "4.25", "high_investment_rate": "null",
        "total_accepted": "40000000000", "total_tendered": "100000000000", "indirect_bidder_accepted": "28000000000", "direct_bidder_accepted": "6000000000",
        "primary_dealer_accepted": "6000000000", "comp_accepted": "40000000000", "reopening": "No", "cash_management_bill_cmb": "No", "inflation_index_security": "No", "floating_rate": "No"}
rows = [dict(base, auction_date=f"2026-{1 + i // 4:02d}-{1 + i % 4 * 7:02d}") for i in range(44)]
rows.append(dict(base, auction_date="2026-12-30", bid_to_cover_ratio="null", total_accepted="null", total_tendered="null"))   # announced, not held
rows.append(dict(base, auction_date="2026-03-03", bid_to_cover_ratio="99"))                                                     # absurd ratio
rows.append(dict(base, auction_date="bad"))
done, ahead = uf.parse_auctions(rows, "2026-12-18")
assert len(done) == 44 and len(ahead) == 1 and ahead[0][0] == "2026-12-30"
r = done[0]
assert r[1] == "Note" and r[2] == "10Y" and r[4] == 39.0 and r[5] == 2.5 and r[6] == 4.25 and r[9] == 70.0 and r[10] == 15.0 and r[11] == 15.0
try:
    uf.parse_auctions(rows[:5], "2026-12-18"); raise SystemExit("short list must fail")
except ValueError:
    pass
s = uf.parse_series([{"record_date": "2026-01-02", "v": "36000000000000"}, {"record_date": "2026-01-01", "v": "35000000000000"}, {"record_date": "x", "v": "1"}, {"record_date": "2026-01-03", "v": "null"}, {"record_date": "2026-01-04", "v": "5"}], "v", 1e-12, 20, 80)
assert s == [["2026-01-01", 35.0], ["2026-01-02", 36.0]], s
c = uf.parse_cat({"results": [{"name": "B", "amount": 2e9, "code": "x"}, {"name": "A", "amount": 5e9}, {"name": "", "amount": 9e9}, {"name": "N", "amount": -1}]}, 10)
assert c == [["A", 5.0, ""], ["B", 2.0, "x"]], c
m = uf.parse_months({"results": [{"time_period": {"fiscal_year": "2027", "month": "1"}, "aggregated_amount": 1e9}, {"time_period": {"fiscal_year": "2026", "month": "12"}, "aggregated_amount": 2e9}, {"time_period": {"fiscal_year": "2026", "month": "4"}, "aggregated_amount": 3e9}]})
assert m == [["2026-01", 3.0], ["2026-09", 2.0], ["2026-10", 1.0]], m
assert uf.parse_soma({"soma": {"summary": [{"asOfDate": "2026-12-16", "total": "6369048339049.60"}, {"asOfDate": "bad", "total": "1"}, {"asOfDate": "2026-12-09", "total": ""}]}}) == [["2026-12-16", 6.369]]
assert uf.parse_rrp({"repo": {"operations": [{"operationDate": "2026-05-13", "operationType": "Reverse Repo", "totalAmtAccepted": 110000000}, {"operationDate": "2026-05-13", "operationType": "Reverse Repo", "totalAmtAccepted": 3609000000}, {"operationDate": "2026-05-14", "operationType": "Repo", "totalAmtAccepted": 5}, {"operationDate": "2026-05-12", "operationType": "Reverse Repo", "totalAmtAccepted": 0}]}}) == [["2026-05-12", 0.0], ["2026-05-13", 3.719]]
assert uf.parse_sofr({"refRates": [{"effectiveDate": "2026-12-16", "type": "SOFR", "percentRate": 4.18, "volumeInBillions": 3297}, {"effectiveDate": "2026-12-15", "type": "EFFR", "percentRate": 4.1}, {"effectiveDate": "2026-12-14", "type": "SOFR", "percentRate": 99}]}) == [["2026-12-16", 4.18, 3297.0]]
print("fiscal parsers ok")
