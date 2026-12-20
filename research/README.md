# Date pentru strategii (point-in-time)

Arhiva `data/history/` păstrează din 2015 datele macro, de dobânzi, de volatilitate și de poziționare. Fiecare valoare are și data la care a devenit publică. Așa un backtest folosește doar ce se știa în acel moment, fără look-ahead.

## Ce conține

`data/history/catalog.json` listează toate seriile. Pe scurt:

| Tip | Serii | Cum se știe data publicării |
|---|---|---|
| `alfred` | CPI, CPI de bază, PCE de bază, șomaj, locuri de muncă, cereri de șomaj, PIB, producție industrială, retail, locuințe, M2 | Toate versiunile din ALFRED, inclusiv revizuirile |
| `fred` | Ținta Fed, fed funds, SOFR, randamente 3L/2A/10A/30A, pante, randament real, inflație implicită, RRP, bilanț Fed, TGA, rezerve, dolar, EUR/USD, USD/JPY | Data + întârzierea tipică de publicare (`lagDays`); de acum înainte arhiva înregistrează orice schimbare |
| `cboe` | VIX, VIX9D, VIX3M, VIX6M, VVIX, OVX, SKEW | Închiderea zilei |
| `cftc` | Poziționarea speculatorilor pe 44 de contracte (indici, dobânzi, valute, crypto, energie, metale, agricole) | Marți + 3 zile (publicarea de vineri) |

Fiecare fișier CSV are coloanele `date,value,known_from`. O revizuire nu suprascrie nimic: adaugă un rând nou.

## Folosire

Copiază `zafa_data.py` lângă codul strategiei. Îți trebuie doar pandas.

```python
import pandas as pd
import zafa_data as zd

zd.catalog()                               # ce serii există
zd.snapshot("us_cpi", "2020-04-01")        # CPI așa cum se știa la 1 aprilie 2020

# barele tale de 5 minute, cu timestamp UTC
bars = pd.read_csv("nq_5m.csv", parse_dates=["timestamp"]).set_index("timestamp")
X = zd.features(["vix", "ust_10y_2y", "cot_nq_spec_net_pct"], bars.index)
X["cpi_yoy"] = zd.pit("us_cpi", bars.index, transform="yoy")["value"]
```

- `pit()` dă, pentru fiecare bară, ultima valoare publicată înainte de ea. `transform` poate fi `level`, `diff`, `pct` sau `yoy`. Variația anuală se calculează cu valorile cunoscute atunci, nu cu cele revizuite ulterior.
- Implicit, o valoare publicată în ziua D se folosește din D+1, ora 00:00 UTC. E o regulă prudentă. Pentru intraday poți da ora reală a publicării, de exemplu `delay="13h30min"` pentru CPI (08:30 ET iarna).
- Barele din MT5 (ora serverului = New York + 7) se convertesc cu `zd.mt5_time_to_utc(df["time"])` înainte de `pit()`.
- Datele se citesc de pe site. Pentru o copie locală setezi `ZAFA_DATA_URL` sau dai `base="C:/.../FIN-DASHBOARD/data/history"`.

## Limite

- Pentru seriile `fred`, `cboe` și `cftc`, data publicării dinainte de pornirea arhivei e estimată (`lagDays`), nu înregistrată.
- Rapoartele CFTC din perioadele de shutdown (dec. 2018–ian. 2019, oct.–nov. 2025) au apărut cu săptămâni mai târziu decât spune `known_from`.
- Nu există încă prețuri intraday, consensul analiștilor sau date pentru Europa. Urmează în pașii următori.
