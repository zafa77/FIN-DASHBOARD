# FIN-DASHBOARD map (read first)

Static market dashboard on GitHub Pages: https://zafa77.github.io/FIN-DASHBOARD/ . Talk to the user in Romanian, short and simple. Code and docs in English. Log every change in `HANDOFF.md` (newest first, never rewrite old entries).

## Where things are
- Pages: one `<name>.html` + `<name>.js` + `<name>.css` per tab at the repo root (`index`, `pulse`, `rates`, `fiscal`, `positioning`, `crypto`, `earth`, `dynasty`, `quant`, `sources`, `private`). Shared shell: `zafa-*.js/css`.
- Data: `data/*.json`, one file per collector, read by the pages. Each comes from `scripts/update_<name>.py`, run by `.github/workflows/update-<name>.yml` (cron), which commits only on `main`.
- AI agents: `scripts/market_agents.py` (Groq) → `data/agent_report.json`, workflow `market-agents.yml`.
- History for research: `data/history/<id>.csv` (`date,value,known_from`) and `data/history/catalog.json`, built by `scripts/update_history.py` (daily). Point-in-time: a value may be used only after `known_from`. Read with `research/zafa_data.py` (docs: `research/README.md`).
- Docs: `docs/DATA-SOURCES.md` (every source), `docs/BACKLOG.md`, private terminal in `docs/PRIVATE-TERMINAL.md` and `cfd-gateway/`.
- Tests: `tests/*.cjs` (Node, one per page) and `tests/*.py`, run by `test-dashboard.yml`.

## Related repo
- `zafa77/zafa-quant` (private): trading strategy research, site https://zafa-quant.pages.dev . It reads `data/history/` from here through `zafa_data.py`; its `/brain/` page maps both repos. Change the history format only with a matching change there.

## Rules
- Never commit API keys; they live in GitHub Actions secrets (`FRED_API_KEY`, `GROQ_API_KEY`, ...).
