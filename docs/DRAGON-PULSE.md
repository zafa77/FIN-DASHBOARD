# Dragon Pulse · Evidence Matrix — methodology

Files: `dragon-pulse.js`, `dragon-pulse.css`, `tests/dragon-pulse.cjs`. Shown on **Dragon Command (Overview)**, public and private.

## Purpose
Answer, from already-published ZAFA datasets only: *what supports a risk-on reading for US equities / Nasdaq, what contradicts it, how fresh each observation is, what is missing and what to watch next.*

It is **not** a forecast, a calibrated probability, a trading signal or a 0–100 score. No composite score is computed.

## Inputs (no additional network requests)
The module listens to the `zafa-terminal-data` event emitted by `terminal.js` after it loads:
`vix_30d.json`, `intelligence.json` (volcurve), `ndx_breadth.json`, `sector_performance.json`, `sector_weights.json`, `cot_tff.json`, `macro_indicators.json`, `agent_report.json`.

## Rules (12 observations, 6 pillars, equal weight)
| Pillar | Observation | Favourable | Adverse | Max age |
|---|---|---|---|---|
| Volatility | VIX close | < 16 | > 22 | 120 h |
| Volatility | VIX change over 5 sessions | < −10 % | > +10 % | 120 h |
| Volatility | VIX3M − VIX | > +0.5 pts (contango) | < −0.5 pts (backwardation) | 168 h |
| Breadth | NDX components advancing (coverage ≥ 95) | > 60 % | < 40 % | 120 h |
| Breadth | NDX above 50-day average | > 60 % | < 40 % | 120 h |
| Sectors | XLK 1M − weight-averaged 11-sector 1M | > +1 pp | < −1 pp | 120 h |
| Sectors | mean(XLY,XLK,XLI,XLF) − mean(XLP,XLU,XLV), 1M | > +1.5 pp | < −1.5 pp | 120 h |
| Positioning | NQ Leveraged Funds net % OI, weekly change | > +2 pp | < −2 pp | 12 days |
| Positioning | NQ Asset Managers net % OI, weekly change | > +2 pp | < −2 pp | 12 days |
| Macro | CPI YoY change vs prior month | < −0.1 pp | > +0.1 pp | 80 days after reference month |
| Macro | Last Fed target change (within 12 months) | cut | hike | 20 days (dataset) |
| Dollar | Indicative DXY (ECB reconstruction) 5-day change | < −1 pt | > +1 pt | 120 h |

Values inside the band are **neutral**. Date-only stamps are aged from 21:00 UTC of that date (after the US close); monthly stamps from the month end.

An observation outside its freshness window is **stale**; a missing/invalid value is **missing**. Neither is counted as evidence.

## Conclusion rule
Let S = favourable, A = adverse among fresh observations, coverage = fresh / 12.
- coverage < 50 % → *Acoperire insuficientă*
- S − A ≥ 3 and S ≥ 2A → *Predominant favorabil riscului*
- A − S ≥ 3 and A ≥ 2S → *Predominant defensiv*
- otherwise → *Context mixt*

## Watch list
Fresh observations within 20 % of the band width from a threshold, plus the next scheduled CFTC TFF release (usually Friday 15:30 New York; federal-holiday shifts are not modelled).

## Agent cross-check
The supervisor summary of `agent_report.json` is shown only if generated within 4 h. It is **not counted**, because the agents consume the same underlying data (avoids double counting).

## Known limitations
- Thresholds are documented heuristics chosen for readability; they have not been backtested as predictive signals.
- CFTC is weekly positioning (Tuesday snapshot), not flows or live institutional activity.
- Sector returns are SPDR NAV changes (not total return); XLK is a proxy for Nasdaq technology leadership, not the Nasdaq-100.
- DXY is an indicative reconstruction from ECB reference rates, not the official ICE index.
- CPI publication may be delayed; the freshness window makes a delayed release show as stale rather than current.
