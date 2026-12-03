# ZAFA FIN-DASHBOARD · Handoff log

Shared log for every AI or human contributor (ChatGPT, Claude, owner). Newest entry first. Check the latest `main` head before writing; never force-push.

## 2026-12-03 · Claude (Opus 5.5) · cycle 1

### Audit (baseline before changes, from `feeade2`)
- Repo heads matched the handover (`FIN-DASHBOARD feeade2`, `ZAFA-ORDERFLOW-TERMINAL 9b9c538`).
- All FIN-DASHBOARD checks in `test-dashboard.yml` pass locally. Note for Windows contributors: with `core.autocrlf=true` the `build_private_dashboard.cjs --check` fails on CRLF; use `git config core.autocrlf false`.
- Published data were fresh on 2026-12-03 (agent report, intelligence, macro, CFTC report of 2026-11-24, VIX/breadth/sectors of 2026-12-02, world markets 2026-12-02).
- Collector errors currently published in `data/intelligence.json`: GDELT timeline incomplete, regional EIA request failed, no complete FINRA selected-stock file. Agents `News Agent` and `Short Volume Agent` are `unavailable`.
- Sector rotation (`neural-pulse.js`) already repositions points by the selected axes/horizon; not duplicated.
- Orderflow: `build.mjs`, `security-tests.mjs` (mock only, no live Supabase), `advanced-flow-tests.mjs` (50 assertions) pass. Legacy `hyperliquid.html` still in repo but outside the build allowlist.

### Changed
- New **Dragon Pulse · Evidence Matrix** on Overview (`dragon-pulse.js`, `dragon-pulse.css`): 12 observations / 6 pillars with documented thresholds, freshness gating, filters, ring drill-down, watch list, missing-data list, uncounted agent cross-check. Methodology: `docs/DRAGON-PULSE.md`.
- `index.html` + regenerated `private.html` include the two files (CSP hashes unchanged: external `'self'` scripts only).
- New test `tests/dragon-pulse.cjs` added to `test-dashboard.yml`.

### Preserved
Existing decision engine, Weekly/Daily/Momentum bias, agent brief, KPIs, data-integrity panel, private CFD isolation, CSP. No new network requests, no storage writes, no dependencies, no costs.

### Visual QA (follow-up, same day)
Inspected live in Chrome: no console errors, ring/filters/pillar drill-down work. Added a clickable pillar legend (glyphs alone were not readable). Mobile 390 px checked via same-origin iframe: single column, no horizontal overflow.

### Not verified Live Esri, Capital.com and exchange feeds not exercised.

### Next candidates
1. Browser visual QA of Overview, Atlas, Earth (desktop + mobile).
2. Romania BET: find a compliant automated source (none verified yet).
3. CFTC playback/time navigation in Ninja Flow.
4. Orderflow: Binance depth sync/gap tests, footprint readability audit.
