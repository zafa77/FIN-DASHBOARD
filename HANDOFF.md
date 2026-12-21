# ZAFA FIN-DASHBOARD · Handoff log

Shared log for every AI or human contributor (ChatGPT, Claude, owner). Newest entry first. Check the latest `main` head before writing; never force-push.

## Cycle 53 - CLAUDE.md map (user request, 2026-12-21)
- New `CLAUDE.md`: short map of pages, collectors, data, history archive, docs and tests, plus the link to `zafa77/zafa-quant` (its `/brain/` page maps both repos and reads this repo's git history, HANDOFF cycles and `data/history/catalog.json`). No new behaviour rules.

## Cycle 52 - Point-in-time history archive for strategy research (user request, 2026-12-20)
- User wants FIN-DASHBOARD to feed their strategy project (zafa-quant) with macro/micro history since 2015, without look-ahead.
- `scripts/update_history.py` builds `data/history/<id>.csv` (`date,value,known_from`) plus `data/history/catalog.json`: 11 ALFRED vintage series (CPI, core CPI, core PCE, unemployment, payrolls, claims, real GDP, industrial production, retail sales, housing starts, M2; needs `FRED_API_KEY`), 19 FRED rate/liquidity/FX series, 7 Cboe volatility indexes, and speculator net / net % OI for the 44 contracts of `update_positioning.py` (imported, not copied).
- fred/cboe/cftc files are append-only: backfilled rows use date + `lagDays` as estimated release, a later change is a new row stamped with the day it was seen. ALFRED files are rebuilt from ALFRED (kept if ALFRED returns <90% of archived rows). CFTC years 2015+ are downloaded only on the first run or with `HISTORY_FULL=1`; after that the current year plus the weekly file.
- Workflow `update-history.yml`: daily 23:23 UTC + manual (`full` input). Commits only from main; on other branches it is a dry run that posts a summary annotation.
- `research/zafa_data.py` (pandas): `catalog`, `vintages`, `snapshot`, `events`, `pit`, `features`. Default delay: a value known on D is used from D+1 00:00 UTC. Docs in `research/README.md` (Romanian). Test: `tests/history_pit.py` (in CI, installs pandas).
- Known gaps: release dates before the archive started are estimated for fred/cboe/cftc; CFTC shutdown delays (2018-19, 2025) not modelled; no intraday prices, consensus or European data yet.

## Cycle 51 - Audit 3 round 11: phones and Silk Road labels (2026-12-18)
- zafa-depth.css: at <=640px `.np-stage` scrolls sideways with a 640px SVG (no tilt) instead of a thumbnail.
- rates.js: history legend entries get a dark backing rectangle.
- neural-pulse.js: `stamp()` prints "18 dec 2026, 08:25"; radar labels in Romanian.
- CI: the smoke step now publishes the failing output as an annotation (readable via the check-runs API without signing in).
- Open in audit 3: B2 (per-market stale marks), B6 (one headline verdict). Next: finish those or run audit 4.

## Cycle 50 - Audit 3 round 10: formats and blank areas (2026-12-18)
- B7 closed: terminal.js correlation cells "+0,93" / "-" as a real minus; Romanian dates for "Data ponderilor" (index.html inline), jade-galaxy footer, Dragon Pulse "Evaluat"; Earth agent/links fire counts via num().
- B11 closed: fiscal.css makes #fi-months fill its panel on desktop (ResizeObserver redraw in fiscal.js); odd last `.public-weight-item` spans the row; AI & Growth quotes widget no longer capped at 900px.
- Still open in audit 3: B2, B6, B9, B14.

## Cycle 49 - Audit 3 round 9: real policy rates, "Extreme azi" (2026-12-18)
- Rates: new panel `#rt-real` (rates.js `realRates(model,t)`): policy rate at month end minus that month's annual inflation, per country, follows the time cursor. Euro countries use the ECB rate with their own inflation; the EU aggregate is left out; a missing month falls back at most 2 months and the note names the month used. Click selects the bank. Searchable ("rate reale").
- Home: `highlights.extremes` in data/sources.json (scripts/update_sources_status.py `extremes()`): CFTC positioning in the top/bottom 5% of 3 years (max 4), Puls topics at 1.5x or more (max 2, same 300-view floor), Fear & Greed <=20 or >=80. Rendered by home-terminals.js into `#dy-extremes`; 3 chips on phones. Empty list hides the row.
- B15 closed. Still open in audit 3: B2, B6, B7, B9, B11, B14.

## Cycle 48 - Depth and motion for the old market tabs (user request, 2026-12-18)
- User: Dragon Command, Shadow Quant and Imperial Macro look flat and static.
- `zafa-depth.css` + `zafa-depth.js` (index.html only): graph stages (`.np-stage`, `.np-chart-stage`) sit in perspective, sway slowly and tilt with the pointer; links flow constantly, orbit and core ring turn, core glows, nodes float; cards rise in on first view and lift on hover. All off under prefers-reduced-motion; sway off on phones.
- `dragon-relief.js`: two 3D reliefs on the shared ZafaSurface module, inserted by script: "Relieful burselor" after Market Core (data/world_markets.json, % change since first day, stale markets named) and "Relieful inflatiei" after the Macro lab (data/rates.json, fetched only when the Macro tab is on screen). Test: `tests/dragon-relief.cjs` (in CI).
- Shadow Quant got motion only (no 3D chart): the site publishes no history that would make an honest surface there.

## Cycle 47 - Critic audit 3, round 8 (2026-12-18)
- B15 (part): Fiscal shows net dollar liquidity (`netLiq` in `fiscal.js`: SOMA - TGA - RRP, weekly, in trillions; labelled as an approximation because SOMA is not the whole Fed balance sheet). Search finds it ("lichiditate neta").

## Cycle 46 - More 3D surfaces (user request, 2026-12-18)
- New shared module `zafa-surface.js` (`ZafaSurface.create(canvas, opts)`): rows x cols x value relief on a 2D canvas, drag/arrow keys rotate, click picks, redraws only when its signature changes. Test: `tests/zafa-surface.cjs` (in CI).
- Positioning: "Relieful pozitionarii" (market x week x 3-year percentile, pick selects market and week).
- Puls: "Relieful atentiei" (topic x day x ratio to own normal, log scale clamped at 3x).
- Rates: "Relieful inflatiei" (country x month x annual inflation, clamped to -1..10%).
- The original yield-curve surface in `rates.js` keeps its own code; it could move to the shared module later.

## Cycle 45 - Critic audit 3, round 7 (2026-12-18)
- B10: Market Core shows the Fed target range ("Fed 4-4,25%") instead of the upper bound alone; the Rates tape chip reads "Fed efectiv"; the "Azi" button is now "Ultima zi"; the inflation panel explains empty cells.
- B14 (part): Silk Road Intelligence node labels are Romanian (`global-intelligence.js`); `tests/global-intelligence.cjs` expects the new label.

## Cycle 44 - Critic audit 3, round 6 (2026-12-18)
- B13: `pword(p,v)` in `positioning.js` takes the net % of OI; a net-short market at p>=90 reads "cel mai putin short din 3 ani" (and the mirror case for net-long at p<=10).
- B12: Crypto breadth shows "N neschimbate"; Aave receipt tokens (AETHUSDT...) are flagged as copies in `scripts/update_crypto.py` (takes effect at the next collector run); the Fear & Greed minimum says when it was last reached.
- B10 (part): the Henry Hub axis in Rates starts at a whole number, never below zero, with four equal whole steps.

## Cycle 43 - Critic audit 3, round 5 (2026-12-18)
- B11 (part): on desktop the Crypto market map fills its panel (`crypto.css` min-width 981px: absolute canvas in a flex wrap); `crypto.js` redraws the map with a ResizeObserver when the panel height settles.
- B9 (part): phones get a faint dragon behind the home hero text (`filter:opacity`, because dynasty.js owns the inline opacity), Fiscal hero values do not wrap, the "/" separator is hidden in terminal headers.

## Cycle 42 - Critic audit 3, round 4 (2026-12-18)
- B8: `scripts/build_search_index.py` adds 35 "panel" entries (Fiscal liquidity series, Rates energy/inflation/breakeven/FX, VIX/DXY/CPI/Fed in Imperial Macro, calendar, breadth, 11 sectors, Earth layers, Fear & Greed). `zafa-search.js` has the kind "Panou" (v=5). Fiscal and Rates entries link to element ids (`#fi-cash`, `#rt-energy`); the test checks those ids exist.
- B7 (part): sector cells use Romanian decimals ("34,9% SPX").

## Cycle 41 - Critic audit 3, round 3 (2026-12-18)
- B5: `dragon-pulse.js` loads `data/positioning.json` once and passes `pos3` (NQ net % of OI for both trader groups, 155 weeks) into `evaluate`; the percentile uses it when it has 52+ points, else the 26-report history. Test added in `tests/dragon-pulse.cjs` (jsdom, CI only).
- B2 (part): the Dragon Pulse header names the session used for breadth, VIX and sectors.
- B6 (part): pillar legend reads "N fav · M adv".
- Lesson from round 2: never add `//` comments inside the one-line functions of terminal.js; use `/* */`.

## Cycle 40 - Critic audit 3, round 2 (2026-12-18)
- B1: `terminal.js` `cfdLimit()` (26 h on weekdays, 74 h over the weekend until Monday 14 UTC) replaces the 2 h limit on the Capital.com check; overview status wants the agent report under 13 h and intelligence under 9 h. `quant-panel.js` uses the same CFD window. `scripts/update_sources_status.py`: USGS, NOAA and Fed releases 12 h, EIA-930 14 h (GitHub's hourly cron really lands 1-7 h apart).
- B3: the public Quant note and the Market Core fact say that live charts on the page are TradingView widgets and that ZAFA's own CFD calculations stay private. All 16 TradingView widgets use locale "ro".
- B2 (two different "last close" days on one screen) is next.

## Cycle 39 - Critic audit 3, round 1 (2026-12-18)
- Audit 3 saved in `docs/BACKLOG.md` as B1-B15.
- B4: the home Puls card (`scripts/update_sources_status.py`) and the default topic in `pulse.js` skip topics under the 300-view floor.
- B5 (part): Dragon Pulse says "percentila N din ultimele 26 rapoarte (pe 3 ani: vezi Positioning)".
- B7 (part): `#vix-metrics` and the home Bitcoin "24 h" line use Romanian decimals; Crypto header says "o sursa indisponibila" for one.

## Cycle 38 - Critic audit 2, round 7 (2026-12-18)
- Home globe (`dynasty.js`, atlas emblem): market labels are drawn biggest mover first and a label that would cover another is skipped.
- Agent constellation (`dragon-agents.js`): an agent without a validated report reads "Fara raport valid", or "Sursa indisponibila" when its source returned no facts (news/GDELT, short volume/FINRA), instead of "LIPSA".
- Audit 2 is closed; items not reproduced (VIX format, empty grid cell, empty CFD panel) are left for audit 3.

## Cycle 37 - Critic audit 2, round 6 (2026-12-18)
- A12 Jade "Sector rotation map" (`neural-pulse.js`): both axes are fitted to the data (always including zero) instead of a symmetric box around the largest move, so bubbles use the whole plot; zero lines are drawn brighter (`.np-zero`) and the quadrant shading follows them.
- A13: sector names in the sector tables and the contribution calculator are Romanian (same names as Jade Galaxy). `tests/dashboard-smoke.cjs` expects "Tehnologie".
- A11: 36px minimum height on phones for tenor chips and FX cards (Rates), topic rows and filter chips (Puls), mover buttons (Crypto).

## Cycle 36 - Critic audit 2, round 5 (2026-12-18)
- A14 Rates: the history legend also shows 10Y-3M and the 10-year breakeven (nominal minus TIPS real), from series already in `rates.json`.
- A15: `404.html` (dark, site menu and search; uses `<base href="/FIN-DASHBOARD/">`, so its CSP has `base-uri 'self'`; cannot be previewed from a local server at `/`), `robots.txt`, canonical + Open Graph tags on the home page (no image: only SVG art exists), `#settings` redirects to `#instalare` in `zafa-boot.js`, and `ALIAS` in `zafa-search.js` lets English words find Romanian entries (gold, oil, yield, debt, settings...).
- A13 (part): thin dark scrollbars on the home/workspace pages and Earth.

## Cycle 35 - Critic audit 2, round 4 (2026-12-18)
- A10 Earth: `settled(r)` in `earth-agents.js` (exported on `ZafaAgents`) takes the newest hour that is at least 3 hours older than the latest EIA-930 point and compares it with the same hour a day before. The Macro agent and the Legaturi row use it instead of the published `change24h` (Southwest: published -19.4% on a partial hour, settled +3.3%). The hero title fades 6.5 s after load, before agent labels cross it.
- A12 (part) Positioning scatter: labels flip to the left near the right edge, stay below the corner captions and are skipped when they would cover another label (selected and hovered always show).
- A11 note: arrow keys already drive the shared cursor in Positioning, Rates and Puls (document-level handlers); nothing changed there.

## Cycle 34 - Critic audit 2, round 3 (2026-12-18)
- A7 Crypto: `history()` in `update_crypto.py` stores one year of daily BTC and ETH prices (CoinGecko public endpoint, keyless, attribution, personal use) in `sections.history`; `drawHist()` draws it in the selected-coin panel with the yearly change, min and max. Other coins keep the three bars. A failed fetch keeps the previous section.
- A8 Puls: `FLOOR`=300 views a day (median of the last 28 days). Topics under it (`low`) stay on the heatmap but are out of hero cards and the tape, and sit dimmed at the end of the ranking with "volum mic". 15 of 48 topics are under the floor today.
- A9 Rates: Henry Hub axis is capped at 1.25 x the 99th percentile when one spike dominates, with the peak written on the chart; "o sursa indisponibila" singular; the Fed card shows the target range (midpoint +/- 0.125). The EIA collector now asks for the same 3-year window as the other charts; EIA is failing right now ("EIA request failed"), so the left third stays empty until it succeeds.

## Cycle 33 - Critic audit 2, round 2 (2026-12-18)
- A6 Crypto: collector flag 11 is now 1 = stablecoin / gold token, 2 = wrapped or staked copy; `crypto.js` shows "stable" or "copie" and a matching sentence. Both stay out of breadth.
- A5 Calendar: `parse_fomc()` reads scheduled meetings from the Fed's FOMC calendar page (the JSON feed stops at the current month); decision at 2:00 p.m. Eastern on the last day; `window()` shows a meeting once when both Fed sources list it. The Investing.com iframe has `data-src` and gets its `src` only when its panel opens (`lazyFrame()` in `zafa-calendar.js`); its white box is 652px, centred.
- A3 (part): Guardian rows say "Date pastrate · ultima actualizare a esuat" when data is recent but the last refresh failed (FIRMS really is failing: `errors.orbit`); the sources register marks `firms` as kept in that case; coverage reads "N din 15 module au date (M cu AI)" in both places. Not done: retired agents and the SEC tab are still rendered.

## Cycle 32 - Critic audit 2, round 1 (2026-12-18)
- Second read-only audit saved in `docs/BACKLOG.md` as items A1-A15.
- A1 Fiscal: `aucStale(m,now)` (last result older than `STALE_DAYS`=21). When stale: hero cards show SOMA / reverse repo / SOFR instead of three old auctions, the tape runs on `fresh(m)` (last value and change for debt, TGA, SOMA, RRP, SOFR; click scrolls to the chart), `.fi-grid.fi-archive` puts debt, TGA and liquidity first and the auction panels below with "arhiva pana la <date>", and `#fi-archive-note` explains why. Everything goes back by itself when results resume. TreasuryDirect fallback not attempted (timed out for the critic).
- A2 Quant Monitor: the TradingView chart used `autosize` and rendered 150px high; now fixed `height:420` in the config and the container.
- A4 Home constellation: `TREE` in `dynasty.js` lists current pages (Piete with 8, Lume, Orderflow without the 404 liquidity page, Surse & setari); the private terminal hub is gone from the public map; leaf fan narrows for big hubs. `tests/zafa-nav.cjs` fails if retired names return or a menu page is missing. Source tags renamed (Jade Markets, no Ninja Flow).

## Cycle 31 - Critic loop, round 8 (2026-12-18)
- Earth: `data/satellites_core.json` (written by `write_core()` in `update_satellites.py`: everything except Starlink and OneWeb, `partial:true`, `total`). `earth.js` boots on the core file (~106 KB instead of ~1.5 MB), then `upgradeSats(full)` swaps in the full set and keeps the selected and hovered satellite by NORAD id. If the core file is missing, the full file is used directly.
- Fiscal: canvases are focusable; arrows move the shared day (Shift = a week), Home/End jump, Escape releases. Focus ring `.ps-canvas-wrap canvas:focus-visible` in `positioning.css`.
- Backlog left: 7 (auctions source stalled upstream), 10 (keyboard/pointer in the other terminals), 17 (small leftovers). Next: fresh critic audit.

## Cycle 30 - Critic loop, round 7 (2026-12-18)
- Own calendar: `scripts/update_calendar.py` -> `data/calendar.json` (Federal Reserve `json/calendar.json`, BEA schedule page, Census indicator calendar; Eastern time converted to UTC by `eastern_to_utc`; window today-2 .. today+60; `key` marks market-moving titles). Workflow `update-calendar.yml` every 6 h. Tests `tests/calendar_parse.py`, `tests/zafa-calendar.cjs`.
- `zafa-calendar.js` renders into `#zafa-calendar` (first child of `#economic-calendar`, above the Investing.com `<details>`); pure `plan(events, now, all, limitDays)`; times shown in the visitor's zone; styles `.zc*` in `dynasty-shell.css`.
- Limits: schedules only (no forecast/actual); BLS returns 403 to scripts, so CPI and jobs dates are absent and the page says so. On localhost the Investing.com widget shows "Please restore the link" (their check).

## Cycle 29 - Critic loop, round 6 (2026-12-18)
- Rates: world map `#rt-map` (`drawMap`, `mapAt`, `bindMap`, `mapBank` in `rates.js`). Countries come from `assets/geo/ne_110m_admin_0_countries.geojson` (`ISO_A2_EH`), equirectangular, coloured by `bankRate(b,cur())` on a 0-15% scale; euro members (`EURO`) map to BIS code `XM`. Hover shows the bank and rate, click calls `setBank`. Follows the time slider.
- Not done: own economic calendar (backlog 14) - needs a schedule source; still the Investing.com iframe.

## Cycle 28 - Critic loop, round 5 (2026-12-18)
- Fiscal: new section `liquidity` in `data/fiscal.json` (`liquidity()` in `update_fiscal.py`, parsers `parse_soma`, `parse_rrp`, `parse_sofr`; New York Fed Markets Data API, no key): SOMA holdings weekly (tril. USD), reverse repo accepted per day (mld. USD), SOFR daily (%). Panel `.fi-liq` with canvases `fi-soma`, `fi-rrp`, `fi-sofr`, drawn by `drawSeries` and tied to the shared hover time.
- `drawSeries` adds 22% headroom so the value label never covers the line.
- Sources register row `nyfed` is marked non-commercial: the NY Fed terms page could not be read by script. Check by hand before any commercial use.

## Cycle 27 - Critic loop, round 4 (2026-12-18)
- Home hero board: `highlights.board` in `data/sources.json` (built by `board()` in `update_sources_status.py`: US 10Y, EUR/RON, BTC, Fear & Greed, US debt, Nasdaq net speculators; value + last 60 real points + date + deep link). Drawn by `board()` in `home-terminals.js` into `#dy-board` with inline SVG sparklines; styles `.dy-board`, `.dy-fig` in `dynasty.css`.
- Touch: `onPoint` / `onLeave` helpers (pointer events; a touch tooltip stays after lift) in `fiscal.js` and `pulse.js`; canvases get `touch-action:pan-y`; controls are 36px tall under 700px; thin dark scrollbars site-wide (`positioning.css`).
- Phone: Rates curve labels skip collisions, the history legend wraps, Earth title is small on phones.

## Cycle 26 - Critic loop, round 3 (2026-12-18)
- `zafa-links.js` (`W.ZafaLinks.related(kind,key)` / `fill(el,kind,key)`, kinds tenor, line, cftc, coin, topic): fixed table of the same subject on other terminals. Each terminal has a `<p class="zl">` row ("Vezi și") filled from its selection code; styles in `zafa-nav.css`. `tests/zafa-links.cjs` checks every link exists in the published data.
- positioning, rates, crypto, pulse and fiscal listen to `hashchange` (their own hash writes use `replaceState`, so no loop). `zafa-search.js` no longer reloads when the page has `ZafaLinks`.
- Rates: `drawSurface()` in `rates.js` (canvas `#rt-surf`): date x maturity x yield mesh, painter-sorted quads, gold ridge at the cursor day, ivory line for the selected tenor; drag or arrow keys rotate (`SF.yaw`, `SF.pitch`), click picks day and tenor.

## Cycle 25 - Critic loop, rounds 1-2 (2026-12-18)
- The owner asked for an autonomous loop: a read-only critic subagent audits the site, the ranked list lives in `docs/BACKLOG.md`, items are built in order without asking. Skip anything needing money, accounts, keys or installs.
- Round 1: `update_sources_status.py` (auctions late after 14 days; error key `"*"` = any failed part), WRAPPED set in `update_crypto.py` (flag index 11, same as stables), shared `ticks()` nice-axis helper in `fiscal.js` and `rates.js`, Fiscal and Puls cards on home (`highlights.fiscal`, `highlights.pulse`).
- Round 2: private-only tags in `index.html` are wrapped as `<!--private:...-->`; `build_private_dashboard.cjs` unwraps them (leaflet, world-observatory.js, ninja-dojo.js, private-cfd-chart.js). `#zafa-intelligence` carries `wo-enabled` statically. Natural Earth 110m outlines are self-hosted in `assets/geo/` (v5.1.2, public domain, trimmed properties, 0.01 degree coordinates). Shadow Quant public: class `zq-public` set by `quant-panel.js` hides the empty first-passage panel, connect button and current-session legend.

## Cycle 24 - Fiscal terminal (2026-12-18)
- New page `fiscal.html` + `fiscal.js` + `fiscal.css` (strict CSP, `ps-*` template, exports `W.ZafaFiscal`). Deep link `fiscal.html#<line>` (e.g. `#10Y`).
- Collector `scripts/update_fiscal.py` -> `data/fiscal.json` (sections auctions, debt, cash, contracts). Workflow `update-fiscal.yml` (3 runs a day). A failed section keeps its previous values and is listed in `errors`.
- Sources: U.S. Treasury Fiscal Data (auctions, Debt to the Penny, Daily Treasury Statement), USAspending (contract obligations by agency, recipient, NAICS, month). All public domain.
- Known limit: the auctions dataset had no results after 2026-10-15 on first run; the page says "sursa e în urmă" when the last result is older than 21 days. Contracts are obligations, the last 3 months are drawn hatched as incomplete.
- Wiring: "Fiscal" added to the Piețe group in `index.html` and `zafa-nav.js` (v=2), search kinds `auction` and `contract` (`zafa-search.js` v=2, `build_search_index.py`), 3 rows in `update_sources_status.py`.
- Tests: `tests/fiscal.cjs`, `tests/fiscal_parse.py` (both in CI).

## Cycle 23 - global search, Ctrl+K (2026-12-18)
- `zafa-search.js` + `zafa-search.css` (new), loaded on index.html and the six terminal pages (after `zafa-nav.js`, which index.html now loads too for the page list). Ctrl+K or the "⌕ Caută" button opens one palette: pages, 44 CFTC markets, 100 coins, 39 central banks, Treasury tenors, 14 FX pairs, 48 Puls topics, 23 exchanges, 28 straits, 34 sources. Diacritics ignored, every word must match, pages rank first.
- Index: `data/search.json` (~20 KB) built by `scripts/build_search_index.py` from the published data files; `.github/workflows/update-search.yml` rebuilds it every 6 h and commits only when it changed. Satellites are not indexed (12,775); Earth keeps its own satellite search.
- Deep links added so results open the item: `pulse.html#<topic id>`, `earth.html#burse=<ISO>`. Existing ones reused: `positioning.html#SYM`, `crypto.html#SYM`, `rates.html#TENOR@BANK`, `earth.html#cp=<name>`. A result on the page you are on sets the hash and reloads.
- The old palette in `dragon-terminal.js` hands over to `ZafaSearch.open()` when present; its button is hidden by CSS.
- `tests/zafa-search.cjs`: ranking, index shape, every deep link resolves in the published data (coins: at least 80%, the top 100 shifts between builds).

## Cycle 22 - one visual style (2026-12-18)
- `zafa-nav.js` + `zafa-nav.css` (new): the home page menu (Acasă · Piețe ▾ · Lume ▾ · Surse · Setări) is now mounted on all six terminal pages (positioning, rates, crypto, pulse, sources, earth), replacing the single "Acasă ↗" back link. Built with DOM nodes and classes only (strict CSP). Below 1180px (Earth: below 1500px) it collapses to one "Meniu" button. `tests/zafa-nav.cjs` fails if this menu and the `dy-nav` menu in index.html drift apart, so edit both together.
- `dynasty-shell.css`: old workspace pages (Dragon Command, Shadow Quant, Jade Markets, Imperial Macro, Silk Road, Settings) restyled to the terminal look: breadcrumb title hidden, the workspace banner became the page intro (mono eyebrow, large serif title, lead), section and inner h1 titles reduced to panel size, tape in mono with one hairline, Market Core nodes in black/gold instead of slate blue. CSS only, no markup or JS changed.
- Not unified: the home landing chapters keep their own cinematic layout; widgets from TradingView keep their own look.

## Cycle 21 - Ninja Flow merged into Positioning

- Positioning already had the same CFTC data for NQ and ES (Leveraged Funds and Asset Managers, 155 weeks against Ninja Flow's 26). The one thing missing was the per-category table, now in the detail panel for all 44 markets: `groupRows(c,w)` in `positioning.js` (long, short, weekly change of each, net, net change over 1 and 4 weeks), table `#ps-groups-table`.
- Public site: Ninja Flow is out of the Piețe menu, home chapter 04 links to Positioning, and `zafa-boot.js` `moved()` sends public `#cftc` to `./positioning.html`. The `#cftc` section stays in index.html (hidden nav anchor) because the private terminal and several CI tests use it; `dragon-pulse.js` drill links still say `#cftc` (pinned by its test) and are redirected.
- Not done: the public page still downloads `ninja-dojo.js` and the `#cftc` markup it no longer shows.

## Cycle 20 - Dragon Atlas and the old Earth map merged into Earth 3D

- Owner asked for fewer pages. Public site: the two sections built by `world-observatory.js` (`#np-world`, `#np-earth-map`) are gone; the script returns early unless `meta[name="zafa-private-mode"]` exists (it still adds `wo-enabled` so the legacy stage stays hidden). The private terminal keeps both, because the Esri HD map lives there.
- `earth-markets.js` adds the only thing Dragon Atlas had that Earth 3D lacked: world stock indices (`data/world_markets.json`, Yahoo, personal use only). "Burse" button in the top bar, panel with 1D/1M/1Y, ranked list, detail with sparkline, dots on the globe. Markets listed in the file's `errors` are labelled "închidere veche", never estimated. `earth.html#burse` opens the panel.
- `zafa-boot.js` `moved()`: public `#np-world` -> `./earth.html#burse`, `#np-earth-map` -> `./earth.html`. Menu "Lume" is now Earth 3D, Puls, Silk Road Intel. The two `[data-zt-page]` anchors stay in the nav inside `<span hidden>` because terminal.js routing and its test use them.
- Home chapters 05/06 link to Earth 3D. The constellation in `dynasty.js` still uses the old hashes (redirected) because `tests/dynasty.cjs` pins its link pattern.
- Tests: `tests/earth-markets.cjs`, redirect cases in `tests/zafa-boot.cjs`.

## Cycle 19 - Puls (public attention and official announcements)

- `pulse.html` / `pulse.js` / `pulse.css`, linked from the Lume menu group (no new top-level button). Checked live in Chrome on desktop and at phone width (filters, selection, replay, no console errors).
  - 48 economic topics (list in `scripts/update_pulse.py`, `TOPICS`) as daily English Wikipedia user views for 180 days. Every topic is compared with the median of its own previous 28 days (needs 14 known days, else empty).
  - Panels share one selected topic and one day: heatmap (90 days), detail line, "day vs 7 days" scatter, ranking, hero cards, tape. Time slider, play, arrow keys.
  - Official announcements: Fed, ECB, SEC, EIA press feeds; title, date and link only; links must be https on the publisher's own site, at most 30 days old.
- `scripts/update_pulse.py` -> `data/pulse.json` (`sections.attention`, `sections.official`; a failed section keeps its last good copy, a failed topic or feed is left out). Workflow `update-pulse.yml`, every 4 hours.
- GDELT was planned for news volume but answers HTTP 429 both from the owner's PC and from GitHub Actions (the older `news` feed in intelligence.json fails the same way), so it is not used here.
- Tests: `tests/pulse.cjs`, `tests/pulse_feed.py` in test-dashboard CI. Surse register has two new rows.

## Cycle 18 - Grouped top menu

- Owner feedback: too many buttons at the top. The top navigation now has five entries: Acasă, Piețe (dropdown), Lume (dropdown), Surse, Setări, plus the Orderflow button.
  - Markup: `.dy-grp > button.dy-grp-btn + .dy-menu > a` (each link has `<b>` name and `<small>` plain description). All ten `[data-zt-page]` links are still inside `.dy-shell-top`, so `terminal.js` routing and `tests/terminal.cjs` are unchanged.
  - Behaviour in `zafa-boot.js` (`menus()`): click toggles, hover opens on desktop (CSS), Escape / outside click / picking a link closes. The group button is highlighted when one of its links is the current page (`:has`).
  - New pages go inside a group, not as a new top-level button.

## Cycle 17 - Surse page, faster home, cleaner top, linked charts

- **Surse** (`sources.html`, `sources.js`, `sources.css`): every source with what it feeds, licence, commercial use (yes / with conditions / non-commercial / own account), the date found in the published file and a freshness badge re-checked in the browser. Filters by domain and by commercial use, search, a "waiting" panel (SEC EDGAR, Kystverket via BarentsWatch).
  - `scripts/update_sources_status.py` holds the register (32 sources) and reads dates only from `data/*.json`; writes `data/sources.json` (`sources`, `waiting`, `highlights`). The commercial column is a reading of public terms on the `reviewed` date, not legal advice: re-check before changing it.
  - `.github/workflows/update-sources.yml` runs hourly and commits only when something other than `builtAt` changed.
- **Speed** (`zafa-boot.js`, loaded first on index.html): same-origin `data/*.json` GETs are shared for 240 s (each caller gets a clone, failures are not kept), and the 16 TradingView widgets start only when scrolled near (`<script type="application/json" data-tv-src=...>`). Local measure of the home page: 6.7 s / 111 requests / 6.5 MB before, about 0.2-0.3 s / 50 requests / 2.5 MB after. New widgets must use `data-tv-src`, not `src`.
- **Home**: new "Terminale" strip (`home-terminals.js`) with one real figure per terminal, read from `data/sources.json` highlights; a missing figure leaves the card with its description only. Chapters are shorter on desktop; footer links to Surse; nav has `Surse`.
- **Workspace top**: the duplicate ticker band is hidden, header is compact, the public Market Core shows Nasdaq-100 breadth instead of an empty CFD price ("NECONFIRMAT" is gone), and the four empty CFD cells are hidden on the public page (they still show in the private terminal).
- **Linked charts**: one window event, `zafa-link`, detail `{topic, src, ...}`.
  - `topic:'sector'` (`k`, `period`, `hover`): Jade Galaxy, the sector rotation map, the sector table rows and the S&P weight tiles select, hover and change horizon together.
  - `topic:'cot'` (`market`, `date`): Ninja Dojo, "Institutional positioning" and the CFTC figures share NQ/ES; the dojo week and the replay slider follow each other by report date.
  - A widget ignores its own `src` and never re-emits what it received, so there are no loops.
- Tests: `tests/sources.cjs`, `tests/zafa-boot.cjs`, `tests/home-terminals.cjs` in test-dashboard CI; dashboard-smoke selectors use `data-tv-src`.

## Cycle 16 - Norwegian ships (Kystverket AIS)

- `scripts/update_mobility.py`: new `ais_norway()` reads the Kystverket open AIS stream (TCP 153.44.253.27:5631, NLOD 2.0, no registration) for 60 s, sends a newline every 2 s to keep it open.
  - Own small decoder (`decode_position`): NMEA checksum, optional tag block `c:` time, single-fragment types 1-3 and 18-19 only; one latest position per MMSI, MMSI never published; bounds lon -10..45, lat 55..82.
  - Ships feed now merges Baltic (Fintraffic) and Norway: points get a 6th field `B`/`N`, `regions` counts, source/licence list both, cap 6000 points. Either source alone still publishes.
- Earth drawer shows the ship's source; home observatory label "Baltica + Norvegia".
- Test `tests/mobility_ais.py` (reference AIVDM messages) runs in test-dashboard CI.
- The raw TCP stream timed out both from the owner's PC and from GitHub Actions (first CI run: `TimeoutError`), so it is now only a fallback with an 8 s connect timeout.
- Main route: BarentsWatch Live AIS API (same Kystverket data, NLOD 2.0) via `barentswatch()`; needs a free BarentsWatch account + API client, stored as GitHub secrets `BARENTSWATCH_CLIENT_ID` / `BARENTSWATCH_CLIENT_SECRET` (not set yet). Without them the ships feed stays Baltic-only.

## Cycle 15 - Crypto terminal (CoinLore, alternative.me)

- New page `crypto.html` (+ `crypto.js`, `crypto.css` on top of `positioning.css`), linked as `Crypto ↗` in the site menu.
- Collector `scripts/update_crypto.py` writes `data/crypto.json`; workflow `update-crypto.yml` every 3 hours.
  - CoinLore top 100 (price, 1h/24h/7d, market cap, volume, supply) and global stats; free API, attribution to CoinLore.
  - alternative.me Fear & Greed full daily history since 2018; attribution shown next to the data.
  - Stablecoins and gold tokens flagged (`STABLE` set) and kept out of market breadth.
  - `snapshots`: one real market-wide observation per UTC day (cap, dominance, breadth, BTC/ETH, F&G), up to 400 days; never back-filled.
- Page: squarified treemap (size by cap or volume, colour by 1h/24h/7d), selected-coin panel, 24h vs 7d scatter, breadth histogram with risers/fallers, F&G gauge + history + day calendar, sortable searchable top-100 table. Selection in any panel drives all; URL hash `#SYM@period`.
- Replaces the need for the non-commercial CoinGecko feed on this page (research-sources still uses it).

## Cycle 14 - Earthquakes on Earth (USGS)

- `scripts/update_intelligence.py` adds `quakes()`: USGS M2.5+ last 7 days (public domain) to `data/quakes.json` each hourly run; a failure keeps the old file.
- Earth (`earth.js` v12): layer chip "Cutremure", dots sized by magnitude and coloured by depth, pulsing rings for M5+ in the last 48 h, list tab, detail drawer (time, depth, tsunami flag, PAGER alert, link to the USGS event page).
- Agents (`earth-agents.js` v8): Termic also reports the six strongest quakes; quake reports carry their own tags only (`ownTags`), so "cutremur" and "incendii" route correctly.
- SEC Form 4 insiders (package 2, part 2) are blocked: SEC returns 403 without a declared contact. Needs GitHub secret SEC_USER_AGENT ("Name email") set by the owner.

## Cycle 13 - Rates terminal (official rates and macro, commercial-reuse sources)

- New page `rates.html` (+ `rates.js`, `rates.css` on top of `positioning.css`), linked as `Rates ↗` in the site menu.
- Collector `scripts/update_rates.py` writes `data/rates.json`; workflow `update-rates.yml` runs weekdays 07:20, 17:20, 22:50 UTC.
  - US curve 1M-30Y, TIPS real yields, effective fed funds: Fed Board H.15 bulk zip (public domain). Note: Fed says its DDP download is being retired; watch for a new URL.
  - 39 central-bank policy rates with history and changes: BIS WS_CBPOL (Fed shown as midpoint of target range).
  - EUR reference rates for 14 currencies: ECB.
  - Annual inflation 36 months: Eurostat HICP (EU/EFTA), US BLS CPI-U (own YoY, two keyless requests of 3 years), UK ONS D7G7.
  - WTI, Brent, Henry Hub spot: EIA (needs secret EIA_API_KEY; errors never echo the URL).
  - A failed source keeps its last good section; the page shows a plain "indisponibil" message, never raw errors.
- One time cursor (slider, play, arrows, URL hash `#tenor@bank@date`) drives curve, history, bank bars, bank detail, inflation heatmap, FX cards and energy.
- Tests: `tests/rates.cjs` (CSP, no external URLs, model maths, data shape) wired into test-dashboard.yml.

## 2026-12-17 · Claude (Opus 5.5) · cycle 12 · whole-world fire grid

- Problem: the page showed only the 500 strongest FIRMS detections, so one region (wherever the hottest fires were) dominated.
- `scripts/update_intelligence.py` now also writes `data/fires.json`: every valid NOAA-20 VIIRS detection of the last 24 h counted once in 0.5° cells `[lon, lat (mean of detections), count, FRP sum, FRP max, latest UTC]`. `intelligence.json` keeps the top-500 points for older consumers. Intelligence workflow now hourly (one global FIRMS request per run, still far under quota) and commits `data/fires.json`.
- Earth: when `fires.json` is at least as new as the intelligence snapshot, the fire layer, list, drawer, chip (total detections) and the Termic agent use the cells; dot size grows with the count. Test checks the grid counts every detection exactly once.
- FIRMS itself publishes NRT detections roughly 3 h after the satellite pass; hourly collection is the practical floor.

## 2026-12-17 · Claude (Opus 5.5) · cycle 11 · city-level zoom on Earth

- Below camera distance 1.03 the day detail crop comes from EOX Sentinel-2 cloudless 2016 (`LAYERS=s2cloudless`, ~10 m, CC BY 4.0, contains modified Copernicus data); only the 2016 layer is used because later years are CC BY-NC-SA. Credit shown on the globe and in the sources footer. CSP img-src now allows `https://tiles.maps.eox.at` (CORS allows the Pages origin).
- Night lights at city zoom: Black Marble (~500 m) is blurred and masked by built-up brightness of the Sentinel-2 image, then tone-mapped, so streets stay readable instead of a white blob.
- Deeper zoom: min distance 1.0025 (~16 km altitude); near clip plane and camera easing thresholds scale with altitude.
- Verified in Chrome: Bucharest at 1.0026 shows Herăstrău/Floreasca lakes, Dâmbovița and boulevards; zoom back to globe normal; no console errors.

## 2026-12-17 · Claude (Opus 5.5) · cycle 10 · Legături (connections) panel

Added
- `earth-links.js`: 8 topics (Petrol și energie, Gaz natural, Acțiuni SUA, Dobânzi și dolar, Aur și metale, Agricole și Marea Neagră, Comerț maritim global, Crypto), 52 measurements across CFTC positioning, PortWatch chokepoints and port calls, Cboe volatility, EIA US48 and regional demand, NOAA winter alerts, TSA, NASA FIRMS Gulf anomalies.
- Each measurement is compared with its own history: z-score (≥10 points) or 3-year percentile; "departe de normal" = |z| ≥ 2, percentile ≤5/≥95, or the stated threshold. Low-traffic and possibly incomplete PortWatch days are never flagged; items without history say so; missing items are listed, never estimated.
- Panel: topic chips, radial SVG graph (flagged nodes pulse gold), rows with value, percentile/z meter and sparkline; click focuses the globe or opens Positioning. Globe overlay draws great-circle arcs from the topic hub to every located measurement.
- Entry points: top-bar "Legături", "Legături →" in chokepoint drawer and in agent reports (findings carry a `links` key). Agents expose `ZafaAgents.ctx()` and fire `zafa:ctx`.
- `tests/earth-links.cjs`: z/percentile maths, flags, honest nulls, topic routing, and every topic key resolves in the published data. Wired into CI.

Verified
- Chrome desktop: no console errors; oil topic 10 rows; Bosporus report → "Agricole și Marea Neagră" with arcs to Kerch, CME and ICE. Phone 390 px: panel 374 px, no overflow.

## 2026-12-17 · Claude (Opus 5.5) · cycle 9 · Earth agents + sharp zoom

Added
- Sharp zoom: when the camera is close (dist < 2.4) and still for 350 ms, earth.js loads a 2048×1024 NASA GIBS WMS crop (BlueMarble_NextGeneration + VIIRS_Black_Marble) of the visible area and blends it on the globe in the shader. CSP img-src now allows only https://gibs.earthdata.nasa.gov (CORS *, no key). Zoom compounds (zoomBy), min distance 1.06 (~500 m/px source limit); auto-rotate off when zoomed in.
- `earth-agents.js`: six rule-based agents (Maritim, Orbital, Termic, Aerian, Poziționare, Macro SUA) over data already on the page + data/positioning.json. They fly from București along great-circle arcs, scan with rings, and post findings (title, text, source, date, "departe de normal" badge) to a new default "Agenți" tab. Ask box routes a query (Hormuz, NQ, ISS, incendii, Texas, VIX, satellite names) to the right agents; unknown queries say nothing was found. Patrol every 16 s while idle.
- Honest caveats: low-traffic chokepoints are down-weighted and never flagged; a last PortWatch day far below the mean is flagged as possibly incomplete; Gulf thermal clusters mention gas flares; positioning wording is relative to the 3-year history.
- earth.js API: screen(v), focusKey(type,key), flyTo, onOverlay, onReady, cam; DATA.intel / DATA.mob kept for agents.
- `tests/earth-agents.cjs` (vm): maritime/thermal/positioning/macro/aerial/orbital rules on synthetic data, query routing, nothing-found, no storage/external URLs. Wired into CI.

Verified
- Chrome desktop: agents fly, scan and report with no console errors; "Hormuz" dispatches Maritim; zoom over Istanbul is sharp. Phone 390 px: no overflow, drawer closed, feed fills.

## 2026-12-17 · Claude (Opus 5.5) · cycle 8 · Earth 3D terminal

Added
- `earth.html` / `earth.js` / `earth.css`: standalone WebGL globe, strict CSP, no storage, no external requests. Linked from the nav ("Earth 3D ↗").
- Day/night shader blends NASA Blue Marble (`assets/earth/day.jpg`) and Black Marble 2016 (`assets/earth/night.jpg`) by the computed sub-solar point; both 4096×2048 from GIBS WMS (EPSG:4326, layers BlueMarble_NextGeneration and VIIRS_Black_Marble), public domain.
- Satellites propagated in the browser from public orbital elements (two-body + J2 secular drift, GMST rotation). Click = orbit ring + ground track, altitude/speed/period, next pass over București (>10°), "Follow".
- Layers: AIS ships (Baltic), ADS-B aircraft (sample around hubs), NASA FIRMS fires (shown up to the chosen time), IMF PortWatch chokepoints (static coordinate table in earth.js, 7-day change, daily history sparkline).
- Time bar: −12 h…+12 h slider, 1×/60×/600×, "Acum". Satellites and Sun move with time; other layers stay at their publish time (stated on the page).
- `scripts/update_satellites.py` + `.github/workflows/update-satellites.yml` (every 6 h): CelesTrak GP JSON groups, SatNOGS TLE fallback; drops elements older than 30 days or perigee < 120 km.
- `tests/earth.cjs` (vm, no jsdom): ISS altitude/speed/period, J2 regression, GEO, solstices/equinox, GMST J2000, pass prediction, ingestion drops bad rows, CSP/no storage/no external URLs, published data shape. Wired into test-dashboard.yml.

Verified
- Chrome desktop: no console errors; 1,419 satellites, 632 ships, 839 aircraft, 500 fires, 28 chokepoints; ISS 420 km / 92.9 min; time slider and chokepoint drawer work. Phone 390 px: no horizontal overflow; drawer stays closed at start below 900 px.

Notes
- Local runs cannot reach CelesTrak (timeout) and fall back to SatNOGS; CI reaches CelesTrak (12,775 satellites incl. 11,145 Starlink, ~1.5 MB). At 1× positions refresh ~11×/s; >100 fps at 600× in Chrome desktop.
- MMS 1-4 are real highly elliptical orbits (apogee ~171,000 km); the data test checks altitude within perigee/apogee, not a fixed band.

## 2026-12-17 · Claude (Opus 5.5) · cycle 7 · Positioning terminal

Owner direction: raise the site toward the level of andramarkets.com (interactive terminals, linked charts, heatmaps, maps). Inspiration only: no code, graphics or text copied.

### Added
- **Positioning terminal** (`positioning.html/.js/.css`), linked from the top nav and from Ninja Flow. 44 CFTC futures markets in 7 groups (indices, rates, FX, crypto, energy, metals, ags), 155 weekly reports (Jan 2024 onward).
  - One selection and one time cursor drive every panel: 6 hero cards (most extreme vs own 3-year history), 52-week percentile heatmap, contract detail chart (speculators vs other side, OI area), crowding-vs-flow scatter (dots glide when time moves), weekly flow bars, 44 small multiples with 3-year band, full table.
  - Hover on heatmap / detail / small multiples previews that week everywhere; click commits. Play button replays two years; arrow keys, `p`, Esc; group filter chips; state in the URL hash (`#GC@2026-12-14`), no storage.
  - Ticker tape and header chips list markets at p≥90 / p≤10 and moves ≥2 pp of OI in the latest report.
  - Own strict CSP (self only, no inline script/style, frame-src none). Missing data shows an honest message, never a placeholder number.
- `scripts/update_positioning.py`: CFTC TFF (Leveraged Funds vs Asset Managers) + Disaggregated (Managed Money vs Producer/Merchant), futures only, three annual archives plus current-week files, keyless. Output `data/positioning.json` (~230 KB). Never replaces a newer file with an older one.
- `.github/workflows/update-positioning.yml` (Fri/Sat evening + Mon/Sat morning UTC). `tests/positioning.cjs` (no jsdom needed) wired into `test-dashboard.yml`.

### Verified
Chrome desktop 1568 px and 375 px (same-origin iframe): no console errors on the page, no horizontal overflow after a fix to the time controls; selection, hover cursor and playback checked by hand.

### Notes
- Percentile = rank of the week's net % OI within up to 156 weeks ending that week; blank before 26 weeks of history (left edge of the heatmap during replay).
- `data/cot_tff.json` (NQ/ES, Ninja Flow) is unchanged and keeps its own collector.

### Next candidates (owner's Andra-level roadmap)
Agents that visibly fly to sources and return findings; one Earth map with ships, jets, fires, night lights and real satellite orbits plus a time slider; Attention (Wikipedia pageviews), Predictions (Polymarket/Kalshi), Insiders (SEC Form 4) and Power terminals; a "Connections" drawer per subject with far-from-normal flags.

## 2026-12-04 · Claude (Opus 5.5) · cycle 6 · pearl, Jade Galaxy, Ninja Dojo

### Changed
- Home hero: the visitor's pointer holds the flaming pearl; the dragon chases it along its own trail (autonomous path resumes after 3.5 s idle; off with reduced motion).
- Home manifest: text and status line share one sticky block (`.dy-pin`), so they can no longer overlap.
- **Jade Galaxy** (`jade-galaxy.js`, `jade-dojo.css`) at the top of Jade Markets (#heatmap): sectors as stones on value orbits; radius = return for D (1D), W (2W) or M (1M) on labelled rings, gold dashed ring = 0% (inside = negative, crimson; outside = positive, jade); size = SPDR weight. Hover tooltip, click/list for details, keyboard ←/→ for period. Momentum table kept behind "Vezi tabelul detaliat". Home Jade emblem reuses the same renderer (1M) with label collision avoidance.
- **Ninja Dojo** (`ninja-dojo.js`) at the top of Ninja Flow (#cftc): Asset Managers (jade) vs Leveraged Funds (crimson) ninjas standing on / hanging under katanas at net %OI for the selected CFTC TFF week; draggable shuriken timeline over all reports, ←/→, Play, NQ/ES; clicking throws a shuriken at the clan with the largest weekly change and shows the real pp change. Motion is decorative; values and dates are from data/cot_tff.json.
- Test `tests/jade-dojo.cjs` added to CI.

## 2026-12-04 · Claude (Opus 5.5) · cycle 5 · space theme everywhere, interactive agents

### Changed
- **Dragon Agents Observatory** (`dragon-agents.js/.css`) replaces the radial Agent source network view: tilted dotted world (Natural Earth), each agent a pearl circled by a small dragon, beams to real evidence locations (strongest FIRMS detections by FRP, IMF PortWatch chokepoints, ADS-B hubs, agency HQs), real AIS/ADS-B/FIRMS particles on the map, flowing particles only for agents with a fresh report (stale/unavailable = dim dashed + LIPSĂ). Hover tooltip with first fact; click selects the agent in the existing Agent Trace panel through the old accessible SVG node (kept, visually hidden). Live line cycles real facts with dates; bottom strip: ships, orbit, aircraft, US energy, maritime, travel, weather alerts, active agents (sparklines where history exists).
- **Space theme**: no boxed panels anywhere; starfield shows through; main blocks framed only by corner brackets that brighten on hover; small tiles lift on hover; opaque blocks found by scanning every workspace made transparent (`dynasty-shell.css`).
- Home constellation: hovering a star lifts it, lights its whole branch with faster sparkles, dims the rest; stars twinkle; chapter emblems lift on hover.
- Test `tests/dragon-agents.cjs` added to CI.

## 2026-12-04 · Claude (Opus 5.5) · cycle 4 · single site in the Dragon Dynasty design

Owner direction: no separate landing; the new design must be the only place to open every tab, the old look retired.

### Changed
- `index.html` is now one site: the Dragon Dynasty home (`#acasa`, also empty hash and `#dy-*` anchors) plus every workspace. Old sidebar and in-page tab strip removed; one fixed top navigation (`.dy-shell-top`, `[data-zt-page]`) opens Acasă, Dragon Command, Shadow Quant, Jade Markets, Imperial Macro, Ninja Flow, Silk Road Intel, Dragon Atlas, Earth, Setări and Orderflow.
- `terminal.js` routing: home mode hides `.wrap`; workspace routes hide `#dy-home`. All existing workspace logic unchanged.
- `dynasty-shell.css` (loaded last) re-skins every workspace: starfield through glass panels, serif headings, gold eyebrows, gold controls, entrance animation.
- `dynasty.html` now only redirects to `./#acasa`; `entry.js` removed.
- Dragon Atlas globe: new default **Relief** mode (NASA GIBS BlueMarble_ShadedRelief_Bathymetry converted to grey land / black ocean), countries tinted green/red by the selected period with intensity proportional to |return| (multiply blend keeps relief), neutral lighting from upper-left, white atmosphere. Satellite and political modes kept.
- Ships: `scripts/update_mobility.py` can collect a **global** AIS snapshot from aisstream.io (stdlib WebSocket client, 75 s window, one latest position per vessel, no identifiers) when the repo secret `AISSTREAM_API_KEY` exists; Fintraffic Baltic kept and merged. Without the secret behaviour is unchanged (Baltic only). Map no longer truncates ships at 2 000 points.
- Private build CSP allows `https://fapi.binance.com` (public klines on the home page).

### Owner action needed
- Global ships require a free aisstream.io key added as GitHub secret `AISSTREAM_API_KEY` (Settings → Secrets and variables → Actions). Not tested live without the key.

## 2026-12-04 · Claude (Opus 5.5) · cycle 3 · Dragon Dynasty landing

### Added
- `dynasty.html` / `dynasty.css` / `dynasty.js`: cinematic landing page (original procedural art, no third-party assets), inspired by the *experience* of andramarkets.com but not copying its code, graphics or marks.
  - Hero: serpentine Chinese dragon assembled from ~5,500 gold particles chasing a flaming pearl; starfield with parallax.
  - Scroll word-by-word manifesto, right-side section rail, chapter fade-ins.
  - Seven data emblems drawn from published data: Dragon Pulse ring, S&P sector jade orbits (weight / 1M), VIX brush stroke, CFTC NQ shuriken, draggable dotted globe with 23 indices (1D), night globe with NASA FIRMS detections + IMF PortWatch chokepoints, BTCUSDT 1h ink candles (Binance public klines).
  - Each chapter shows the real value with date and source as DOM text; missing data says "indisponibil", never a placeholder number.
  - Draggable constellation hub linking every ZAFA route (dashboard, private terminal, Orderflow pages).
- Own CSP (no inline script/style, `frame-src 'none'`); connects only to self, jsDelivr (Natural Earth) and Binance public API. No storage writes, no keys.
- `tests/dynasty.cjs` (CSP, real-data facts with dates, offline honesty, Binance-blocked path, routes, XSS, no storage) wired into `test-dashboard.yml`.

### Verified
Local Chrome preview desktop + 390 px: all chapters render, no horizontal overflow, drag on constellation does not navigate, no console errors after fix (negative arc radius for western chokepoints; each animation job is now isolated).

### Still open
- ~~Entry page~~ → done (owner approved 2026-12-04): `entry.js` sends a fresh visit to the root/`index.html` without a route to `dynasty.html`. Dashboard stays reachable via any `#route`, `?terminal`, or a link from another ZAFA page; `private.html` untouched. Sidebar has a link back to Dragon Dynasty (desktop). Tests: `tests/entry.cjs`.
- Dragon emblem artwork is illustrative, not data.

## 2026-12-03 · Claude (Opus 5.5) · cycle 2 · Atlas + Earth visual QA

### Inspected live in Chrome
- Dragon Atlas: globe renders (WebGL), no console errors, România search focuses ROU at 300 % and states BET has no validated automatic quote.
- Earth Intelligence: Sentinel-2 imagery sharp at city zoom (Constanța), clusters show real counts, historical positions are labelled as such, no console errors.

### Fixed
- Atlas: zoom scaled the 2D canvas with CSS, so markers/labels grew and blurred (Western Europe unreadable at 300 %). Markers and labels now draw on an unscaled overlay (`.wo-globe-labels`) mapped through the zoom: constant size, sharp, anchored to geography. Hit-testing unchanged. CSS zoom transition removed so markers stay locked to the globe.
- Earth: 25 mixed toolbar buttons on 3 rows → labelled groups **Imagine / Hartă / Regiune**; ten region buttons replaced by one select. All actions preserved.
- Tests extended in `tests/world-observatory.cjs`.

### Still open
- Atlas header still reads "World markets / World Observatory" under the Dragon Atlas route.
- `world_markets.json` latest closes are T-1/T-2 (collector cadence), shown with dates.
- Earth: AIS is Baltic-only; aircraft positions are periodic regional samples.
- Two panels share the "Dragon Pulse" name on Overview (new Evidence Matrix and the agent Decision brief).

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
