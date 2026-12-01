"""Read-only ZAFA US100.cash M1 file bridge. No orders, no server, no account data.
Requires Windows MT5 connected to your broker, Python and MetaTrader5 package.
The raw MT5 bar clock must match the historical research convention NY+7h.
"""
import json
import math
import time
from pathlib import Path
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo
import MetaTrader5 as mt5

SYMBOL = "US100.cash"
OUT = Path(__file__).resolve().with_name("zafa_quant_live.json")
POLL = 10

def publish(payload):
    # Overwrite the same file so a browser-granted file handle can reread it.
    # A concurrent partial read is rejected by the browser and retried.
    OUT.write_text(json.dumps(payload, separators=(",", ":"), allow_nan=False), encoding="utf-8")

def snapshot():
    now = datetime.now(timezone.utc)
    ny = now.astimezone(ZoneInfo("America/New_York"))
    label = (ny.replace(tzinfo=timezone.utc) + timedelta(hours=7)).timestamp()
    rates = mt5.copy_rates_from_pos(SYMBOL, mt5.TIMEFRAME_M1, 0, 1700)
    if rates is None or len(rates) < 2:
        raise RuntimeError(f"No MT5 M1 data: {mt5.last_error()}")
    rows = []
    for r in rates:
        t = int(r["time"])
        # Exclude the current incomplete M1 candle by label, including market pauses.
        if t + 60 > label:
            continue
        v = [float(r[k]) for k in ("open", "high", "low", "close")]
        if not all(math.isfinite(x) and x > 0 for x in v) or v[1] < max(v) or v[2] > min(v):
            raise RuntimeError("Invalid MT5 OHLC")
        rows.append([t, *v, int(r["tick_volume"])])
    rows.sort()
    if not rows or len({r[0] for r in rows}) != len(rows):
        raise RuntimeError("No complete bars or duplicate timestamps")
    # Refuse an apparently live but mismatched clock during the monitored session.
    # Outside market hours old data can be shown only as historical/stale.
    age = label - (rows[-1][0] + 60)
    if age < -2:
        raise RuntimeError("MT5 timestamps are ahead of NY+7 clock. Verify broker time.")
    return {"version":1,"symbol":SYMBOL,"clock":"NY+7-label","generated_at":int(now.timestamp()),"bars":rows}

def main():
    if not mt5.initialize():
        raise RuntimeError(f"Open MT5 and connect to broker: {mt5.last_error()}")
    try:
        if not mt5.symbol_select(SYMBOL, True):
            raise RuntimeError(f"Missing symbol {SYMBOL}: {mt5.last_error()}")
        print(f"ZAFA file: {OUT}\nRead-only. Leave this window running. Ctrl+C to stop.")
        while True:
            try:
                payload = snapshot()
                publish(payload)
                print(datetime.now().strftime("%H:%M:%S"), len(payload["bars"]), "closed M1 bars", flush=True)
            except Exception as e:
                publish({"version":1,"symbol":SYMBOL,"clock":"NY+7-label","generated_at":int(time.time()),"error":str(e)})
                print("Unavailable:", e, flush=True)
            time.sleep(POLL)
    except KeyboardInterrupt:
        print("Stopped.")
    finally:
        mt5.shutdown()

if __name__ == "__main__":
    main()
