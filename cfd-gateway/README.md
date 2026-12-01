# ZAFA NAS100 CFD gateway (personal demo)
TradingView chart: CAPITALCOM:NAS100. The official Capital.com demo API supplies closed 5-minute midpoint candles; the dashboard polls the private gateway every 15 seconds while visible. This does not claim tick-by-tick streaming or a guaranteed latency.

## Setup
1. Create a Capital.com demo account, enable 2FA and create an API integration key and its separate API password in Settings > API Integrations. Do not send passwords in chat or commit them.
2. Deploy worker.mjs as a Cloudflare Worker (free tier subject to limits), e.g. through the Workers dashboard. Set the following as encrypted Worker secrets: CAP_API_KEY, CAP_IDENTIFIER (login identifier), CAP_API_PASSWORD (API key password), ACCESS_TOKEN (independently generated long random string). Optional CAP_EPIC defaults to NAS100; verify the broker's exact cash CFD epic in its API.
3. At ZAFA dashboard > Quant Monitor > Conectare privata CFD, enter the HTTPS Worker origin and ACCESS_TOKEN. The token stays in sessionStorage; no broker credentials or trading session tokens are sent to the browser. The gateway only invokes login and market/price reads. Close the tab to stop polling.
4. Check the last closed bar, market status and data source. If market closed, missing bars, wrong instrument or old observations, the engine suppresses momentum/quant confirmation. Never assume a TradingView widget provides numerical API data.
5. Check broker terms for personal use and redistribution; do not make a shared public price feed without authorization. The Worker has no public market-data endpoint without the private token. Rotate token if exposed. No live trading account is used.

The API connection has not been tested with your credentials. The legacy US100.cash reference is another broker and needs validation before any probability estimates can be enabled.
Official documentation: https://open-api.capital.com/ ; https://www.tradingview.com/widget-docs/faq/data/
