# ZAFA Private Terminal (no Cloudflare)

The public dashboard uses licensed provider widgets and publishes only Capital.com connection health, not broker prices or derived metrics. Written redistribution permission has not been confirmed. The private terminal serves the same dashboard locally and computes Quant Monitor, range expansion, momentum and the Market Decision Engine using your own DEMO connection.

## Windows
1. Download and extract https://github.com/zafa77/FIN-DASHBOARD/archive/refs/heads/main.zip
2. Install Python 3.12+ from https://www.python.org/downloads/ if not present. Double-click `START-PRIVATE-TERMINAL.cmd` inside the extracted folder.
3. Enter the existing Capital.com email, API key and custom API password in the local console (input is hidden).
4. Your browser opens http://127.0.0.1:8765/#quant-monitor . Keep the console running; Ctrl+C stops it.

No Cloudflare, no subscriptions, no new broker API key, no secret saved by this program. GitHub Actions secrets are deliberately not accessible from your PC or browser. The same three credentials must therefore be entered locally when starting the program (or injected through local environment variables).

## macOS/Linux
From the extracted repository: `python3 scripts/private_terminal.py`.

## Operation
- DEMO endpoint only; no trading or account mutations other than creating/closing an API session.
- Refreshes on demand from your browser, at most once per minute; closed M5 candles only. Browser checks every 15 seconds. Data gaps and age above seven minutes disable momentum confirmation.
- No raw OHLC or derived broker data is committed, logged or uploaded.
- Private HTTP server binds only to 127.0.0.1:8765; requests require the local host and header. It rejects cross-site access, frames and external executable scripts. Do not expose it through port forwarding, reverse proxies, tunnels or on a shared machine.
- Public data files are read through a fixed allowlist from the public GitHub repository and cached 5 minutes. Third-party TradingView scripts and the economic-calendar iframe are omitted in the private copy to protect the broker data; use the public website for those widgets.
- GitHub Actions separately checks the broker connection every hour, 12–22 UTC weekdays, and publishes health only. GitHub's scheduler is best effort, not a real-time feed.
- The historic reference originates from another broker and its transferability is unvalidated. Neither the decision engine nor first-passage frequency is a validated trading signal.

If you need continuously updated numerical CFD data on a remotely hosted dashboard, use an authenticated private backend and confirm provider licensing first. Do not expose the broker's trade-capable API key to the browser. For public redistribution, ask Capital.com for explicit permission covering raw and derived data.
