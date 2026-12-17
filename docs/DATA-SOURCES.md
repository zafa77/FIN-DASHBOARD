# ZAFA — public data integration register
Reference inventory: https://andramarkets.com/sources/ (reviewed 2026-12-01).
Independent implementation. Availability, observation time, collection time and permission to redistribute are separate. Check provider terms before commercial publication. No claim of partnership or live status merely because an animation runs.

| Provider | ZAFA scope | State |
|---|---|---|
| TradingView | Indicative cash CFD widgets | Display only; not a numeric API |
| Yahoo Finance | Nasdaq cash daily research, breadth, correlation | Implemented, best-effort |
| FRED / US Treasury / BLS / NY Fed / ECB | US macro and indicative DXY | Implemented; failures tracked |
| Cboe | VIX closes; VIX9D/VIX3M/VIX6M/VVIX/OVX collector | Existing VIX; curve collector added |
| State Street | Sector ETF NAV changes | Implemented |
| CFTC | NQ/ES weekly leveraged-fund positioning | Implemented; not a price feed |
| Wikimedia | Daily attention | Implemented |
| IMF PortWatch | Aggregate reported port calls | Implemented; not live AIS |
| NASA FIRMS | NOAA-20 VIIRS thermal anomalies | Authenticated collector verified; observation and collection dates tracked |
| NASA GIBS | Earth imagery basemap | Planned |
| NASA Black Marble | Monthly night-light composites | Planned; Earthdata access/workflow to validate |
| Esri | Imagery and geographic labels | Planned; attribution/licensing review |
| AISstream | Live maritime stream | Blocked for new users: key creation disabled per AISstream docs; future continuous backend and terms |
| OpenSky | Aggregate aircraft observations | Deferred: written licence required for operational REST API use; see https://opensky-network.org/about/terms-of-use |
| EIA | Hourly US48 demand | Authenticated hourly-demand collector verified |
| TSA | Daily checkpoint screenings | Collector added |
| FINRA | Daily selected-tech reported short-sale volume | Collector added; not short interest |
| SEC EDGAR | Form 4 open-market purchases/sales, aggregate | Planned; fair-access contact and XML validation |
| USAspending | Federal contract actions | Collector added: top 100 positive obligations >= $10m in 45 days, not entire market |
| Finnhub / Financial Modeling Prep | Corporate news, fundamentals, earnings | Planned; keys and free-plan entitlements |
| BEA / Census / DOL / Eurostat / ONS / ISM / S&P Global / other official calendar sources | Release calendar and actuals | Existing economic calendar widget; independent ingestion planned |
| BoE / BIS | International policy rates | Planned |
| OECD / World Bank / IMF | International economic history | Planned |
| Shiller / Yale | Long-run total-return research | Deferred |
| CoinGecko / Coin Metrics / mempool.space / Deribit / DefiLlama | Crypto market, network, derivatives, stablecoin data | Deferred; separate crypto research scope |
| Polymarket / Kalshi | Market-implied event pricing | Deferred; not trading integration |
| Solar System Scope | Static visual textures | Not used; license attribution required if added |

Additional ZAFA sources: NOAA/NWS active alerts; USGS earthquake events; GDELT headline coverage intensity (may be unavailable); Natural Earth public domain land geometry; official Federal Reserve RSS.

## Activation
Only owner can add secrets in GitHub Settings → Secrets and variables → Actions → New repository secret.
- FIRMS_MAP_KEY: https://firms.modaps.eosdis.nasa.gov/api/map_key/
- EIA_API_KEY: https://www.eia.gov/opendata/register.php
- GROQ_API_KEY: https://console.groq.com/keys (optional, limited free tier subject to changes)

Never put secrets in frontend or commit them. Capital.com direct DEMO access is verified; the public dashboard exposes connectivity only and the authenticated online private terminal supplies numerical calculations through Cloudflare Worker 2.1. The local terminal is optional. No paid feeds or new subscriptions assumed. Actual source status appears in data/intelligence.json and data/agent_report.json.

## FIRMS request budget
Provider limit shown at registration: 5,000 transactions per 10-minute interval; large requests can count as multiple transactions. ZAFA uses one global one-day NOAA-20 VIIRS request per scheduled two-hour collection (nominally 12 HTTP requests/day, not necessarily 12 quota transactions), with serialized runs, a 30-minute persisted attempt cooldown, and a two-hour cooldown following HTTP 429. No automatic FIRMS retries or calls per visitor. Public dashboard reads cached JSON only. Attempt cooldown depends on successful snapshot publication; other uses of the same key count toward the same quota. Monitor actual transactions via the FIRMS key status page before increasing scope.

## Capital.com direct GitHub connectivity
Read-only DEMO probe: scripts/test_capital_connection.py, workflow .github/workflows/test-capital-connection.yml. Uses CAP_API_KEY, CAP_IDENTIFIER, CAP_API_PASSWORD from Actions secrets; authenticates, discovers Nasdaq cash index (not futures), validates closed M5 observations, logs only pass/fail stages, and closes the session. No account data, quotes, candles, derived metrics, credentials or session tokens are published. Public operational health is checked hourly during 12–22 UTC weekdays, with no broker observations or derived values published. Private numerical delivery is available via https://zafa77.github.io/FIN-DASHBOARD/private.html#quant-monitor and the authenticated Worker. The private page stores ACCESS_TOKEN in memory by default. Explicit opt-in remembers the read-only gateway token in browser localStorage for up to 30 days and reconnects on opening. Logout or HTTP 401 removes the saved token. Storage is accessible to scripts on the same origin; use only on a trusted personal device. Broker API credentials never enter the browser. Closed M5 observations refresh every minute while visible. The optional loopback terminal is documented in PRIVATE-TERMINAL.md. Public redistribution remains disabled pending provider permission. Capital.com terms: https://capital.com/en-eu/terms-and-policies ; API documentation: https://open-api.capital.com/ . GitHub Actions schedule has a five-minute minimum and potential delays; unsuitable for dependable real-time execution.

## Online terminal release verification
Capital.com Worker 2.1 returned Connected and discovered US100 (cash CFD) in the owner's Cloudflare test on 2026-12-01. The source mirror is cfd-gateway/worker.mjs. The public page never retrieves or publishes private candles; the private page performs authenticated reads only. The Groq report is a periodically generated public-data context report, not a live CFD trading agent. The Overview's CFD status and last close are derived from the authenticated browser snapshot and cleared when disconnected. Range and momentum are suppressed if observations are stale, non-contiguous or unavailable. No guarantees of trading performance or independent statistical calibration on Capital.com are made.

## World Observatory (2026-12-01)
- International indices: Yahoo Finance via yfinance, best-effort research-only daily closes in local index units; 23 configured markets. 1D uses previous close; 1M and 1Y use the close on or before 30 and 365 calendar days earlier. Not real-time. Commercial/public redistribution rights require verification before production use.
- Earth imagery: NASA GIBS Blue Marble historic composite and dated MODIS Terra true-color imagery, not continuous live satellite video. Natural Earth geographic boundaries are a vector fallback. NASA ESDIS/GIBS attribution in UI.
- Baltic ships: Fintraffic / digitraffic.fi, CC BY 4.0; filtered regional AIS position observations with timestamp, speed and course, no vessel identities. https://www.digitraffic.fi/en/marine-traffic/ . Collection twice hourly; no global coverage or simulated trajectories.
- Norwegian coastal ships: Kystverket (Norwegian Coastal Administration) open AIS stream, NLOD 2.0, no registration; raw NMEA over TCP 153.44.253.27:5631, decoded in `scripts/update_mobility.py` (types 1-3, 18, 19, checksum-verified), 60 s window, one latest position per vessel, MMSI never published. https://www.kystverket.no/en/sea-transport-and-ports/ais/access-to-ais-data/
- Aircraft: adsb.lol ODbL 1.0; bounded London, Frankfurt and New York samples, filtered large civil-type aircraft, no ownership/identity publication. https://www.adsb.lol/docs/open-data/api . Collection twice hourly (144 nominal point calls/day); no guarantee of availability or global coverage. Derived filtered database remains open under ODbL. Not for navigation.
- US 2Y: Treasury CSV/XML/official HTML and FRED CSV; optional FRED_API_KEY if provided. Latest official November 30 observation of 4.74% was checked manually on December 1 because all automated endpoints failed; automated status remains explicitly unconfirmed. See data/macro_indicators.json for date, verification metadata and source URL.
- Macro conclusion: transparent contextual rules and coverage; no causal or statistical trading-performance claim. Sector rotation axes change with selected horizon. CFTC playback replays actual weekly reports, not live order flow.

## 2026-12-02 — automated-only research
US02Y retired from display, macro collection, decision votes and AI correlations; previous historical documentation is retained for audit only. Independent research collectors: DefiLlama USD stablecoin market cap/history; CoinGecko global market cap and BTC dominance (optional demo API key); SEC EDGAR selected megacap filing counts (not insider buy/sell totals; optional SEC_USER_AGENT contact identifier); Polymarket Gamma and Kalshi public contract prices relating to Fed rates (no trading and no calibrated probabilities). Each source is dated, with independent error status. Data collection scheduled every two hours; GitHub Actions scheduling is best effort. Mobility and intelligence workflows also trigger after successful existing market collector runs. Historical mobility mode explicitly marks old points, not live positions. Globe uses WebGL when available, falling back to Canvas 2D; GPU performance depends on the client.

## 2026-12-02 — geographic rendering
Political globe defaults to Natural Earth 1:50m boundaries (1:110m fallback), generated locally as a 4096×2048 texture, country hit testing and Romanian search. Unsupported markets show no quote; Romania links to BVB's official BET overview until an automated quote source is validated. NASA GIBS imagery is requested in fixed geographic WMS tiles, with a viewport WMS fallback and in-motion pan/zoom previews. Native Blue Marble resolution is 500 m; higher zoom does not create new detail. Andra Markets declares Esri/Maxar/Earthstar imagery; a licensed high-resolution basemap is not enabled. No third-party executable script or CSP change.

## 2026-12-02 — Earth Intelligence v5
Replaced the custom WMS viewport with locally vendored Leaflet 1.9.4 (BSD-2-Clause). Satellite default: EOxCloudless 2025, approximately 10 m native Sentinel-2 data, non-commercial CC BY-NC-SA 4.0, attribution visible; 2016/2017 mosaic CC BY 4.0 is a separate option. EOX public endpoint is best effort, no SLA; no paid or commercial use authorization assumed. NASA GIBS dated MODIS Terra WMTS remains separate (max zoom 9). EOX zoom capped at 14 to avoid excessive overzoom; Web Mercator, inertia, pointer-wheel zoom, touch, Canvas observations and low-zoom grouping. Groups are observation aggregates, not new positions. Tile-only EOX origin added to private CSP; no new remote executable scripts. Sources: https://maps.eox.at/ ; https://cloudless.eox.at/license-non-commercial ; https://nasa-gibs.github.io/gibs-api-docs/access-basics/ ; https://leafletjs.com/reference-1.9.4.html .

## Earth Intelligence v6 — source separation
Ships use cyan bow icons; aircraft use yellow aircraft icons; thermal detections use small orange diamonds and are off by default. Low-zoom groups are labeled counts, anchored to an observed position; no simulated movement. Historical mobility is visible by default with dimmed icons, explicit timestamps and age labels; toggle excludes stale observations. Mobility expands to 16 selected civil airport regions, not global coverage; scheduled every 15 minutes, GitHub Actions best effort. NASA GIBS WMS layers VIIRS_Night_Lights (2016 annual) and VIIRS_NOAA20_GapFilled_BRDF_Corrected_DayNightBand_Radiance (selected day) are separate night-light imagery, not electricity demand. EIA US48 hourly reported demand, IMF PortWatch daily port calls, TSA screening and NASA FIRMS detection totals reuse dated validated feeds; missing values remain unavailable. Night imagery endpoint and actual browser render require live verification. AISstream/OpenSky access and monthly VNP46A3 radiance analysis remain unimplemented; no commercial satellite licence assumed.

## Earth Intelligence v7
Added independent IMF PortWatch daily chokepoint transit collection (total, tankers, containers, cargo, 30 days, complete 7-day comparison only) and EIA-930 hourly regional demand for 13 published regions (up to 14 days; same-hour 24h change). No invented observations, no summing national/region overlaps. Reference coordinates are approximate named chokepoint locations, not vessel coordinates. Source-access status panel documents AISstream signup suspension, OpenSky written licence, Earthdata monthly raster access, and Esri authorization. New collectors use existing EIA key and public PortWatch endpoint; first successful run required. NASA monthly radiance analysis not implemented.

## Earth Intelligence v8 — Esri World Imagery
Uses official authenticated imagery endpoint https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x} (Basemap styles privilege), provider attribution displayed, zoom capped at 19 with varying native detail. Only private terminal offers password input; no token in repository, browser storage, logs or backend. Token is in page memory and necessarily visible in browser tile request URLs; direct request sends origin referrer (not path) to Esri so domain restriction can work. Disconnect drops key and tile layer. Re-enter on reload. CSP only adds exact Esri image origin; no external scripts or broad referrer relaxation. Keep pay-as-you-go disabled; review current service quota in ArcGIS Usage/Billing. Imagery not live. Live credential validation requires owner input. Documentation: https://developers.arcgis.com/rest/basemap-styles/service-data/ .
