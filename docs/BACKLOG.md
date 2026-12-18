# Backlog (critic audit, 2026-12-18)

Ranked by value/effort. Built in order without asking; tick when shipped. Out of scope: anything needing money, accounts, keys or installs.

- [x] 1. Freshness badges say "la zi" for stale data (auctions max age, files with `errors`) - S
- [x] 2. Home strip: add Fiscal and Puls cards, fix count, rename chapters 04/05 - S
- [x] 3. Crypto: flag wrapped/staked copies (STETH, WBTC...) like stables, out of breadth - S
- [x] 4. Home downloads private-only code (leaflet, world-observatory, ninja-dojo, cfd); self-host Natural Earth - S/M
- [x] 5. Terminals react to `hashchange`; "Vezi și" chips linking terminals - M
- [x] 6. Shadow Quant public page half empty: hide private-only panels/buttons - M
- [ ] 7. (hero cards marked, `upcoming` dropped) Fiscal auctions stale: try TreasuryDirect fallback from CI; draw or drop `upcoming` - M
- [x] 8. 3D yield-curve surface in Rates - M
- [x] 9. Home: board of live figures above the fold - M
- [ ] 10. (Fiscal and Puls use pointer events, 36px controls done; Fiscal charts keyboard-driven; still open: keyboard and pointer events in Positioning, Rates, Crypto, Puls) Charts: pointer events, tap pins tooltip, keyboard focus, 36px targets on phone - M
- [x] 11. Phone layout defects (positioning table, rates labels/legend, earth title, fiscal end label) - S
- [x] 12. Round axis ticks (shared nice-ticks helper) - S
- [x] 13. Dollar liquidity panel (NY Fed SOMA, RRP, SOFR) in Fiscal - M
- [x] 14. (own schedule calendar added above it; the Investing.com widget stays collapsed for forecasts; BLS dates missing) Own economic calendar instead of the Investing.com iframe - M
- [x] 15. (policy rates map done; inflation stays as the heatmap) World map of policy rates and inflation in Rates - M/L
- [x] 16. Earth: load core satellites first, Starlink/OneWeb later - M
- [ ] 17. (description + icon done) Leftovers: meta description, icon, title, retired agents, key panel, search synonyms - S

## Audit 2 (2026-12-18, read-only critic on the live site)
Older open items 7, 10 and 17 are folded into A1, A11 and A15.

- [x] A1. Fiscal leads with two-month-old auctions: when results are older than 21 days, tape and hero cards use fresh series (debt, TGA, SOMA, RRP, SOFR) and the auctions panels move below as an archive - M
- [x] A2. Quant Monitor: TradingView chart computed height is 150px instead of 300px - S
- [x] A3. (round 7: agents without a report say why instead of LIPSA; SEC tab still needs the user's SEC_USER_AGENT secret) (done: "data kept" label when a refresh failed, FIRMS marked kept in the register, one coverage wording; still open: retired agents shown as LIPSA, SEC tab) Source and agent status contradicts itself (FIRMS "eroare" while fires.json is fine; 12/15 vs 10/15; permanent "LIPSA" agents; SEC tab) - S/M
- [x] A4. Home constellation is stale (Ninja Flow, Dragon Atlas, Earth Observatory, private terminal) and links to a 404 (liquidity.html); source tags use old page names - S
- [x] A5. Calendar: no FOMC meeting in the own list; Investing iframe loads on every visit and shows as a white slab - S/M
- [x] A6. Crypto: wrapped/staked copies badged "stable" - S
- [x] A7. Crypto: no price history chart (daily closes for BTC/ETH from the public endpoint already in the register) - M
- [x] A8. Puls: low-traffic topics rank with noisy ratios; add a volume floor - S
- [x] A9. (Henry Hub axis clipped, wording, Fed range done; the empty left third fills once the EIA collector succeeds again with the 3-year window) Rates: energy chart empty left third, Henry Hub spike flattens the line, "1 surse", Fed target shown as one number - S
- [x] A10. Earth: Macro SUA agent compares a partly reported EIA hour; hero title collides with agent labels - S
- [x] A11. (arrow keys at page level; 36px targets on phones done in round 6; canvases outside Fiscal are not focusable one by one) Keyboard and 36px targets on charts in Positioning, Rates, Crypto, Puls - M
- [x] A12. (Positioning scatter, Jade sector rotation and home globe done) Overlapping labels: Jade sector rotation, Positioning scatter, home globe - S/M
- [x] A13. (round 7: VIX values checked, all use Romanian number format in code; the empty grid cell and CFD panel were not reproduced, left for the next audit) (dark scrollbars done; sector names in Romanian done; still open: VIX number format, empty grid cell, empty CFD panel) Polish on old pages: white scrollbars, VIX number format, English sector names, empty grid cell, empty CFD panel - S
- [x] A14. Rates: breakeven inflation and 3M-10Y spread from data already published - S
- [x] A15. (404.html, robots.txt, share tags without image, #settings alias, search synonyms done; Twelve Data panel and the stub pages left as they are) Plumbing: 404.html, OG tags, #settings alias, Twelve Data panel, search synonyms, stubs - S
