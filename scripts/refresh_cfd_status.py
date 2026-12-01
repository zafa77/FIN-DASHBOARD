#!/usr/bin/env python3
"""Public operational health only. Never publish broker observations or derived values."""
import json, os
from datetime import datetime, timezone
from pathlib import Path
from test_capital_connection import collect_snapshot, ProbeError

OUT=Path(__file__).resolve().parents[1]/"data"/"cfd_connection.json"
def refresh():
    result={"version":1,"checkedAt":datetime.now(timezone.utc).isoformat(),"provider":"Capital.com DEMO","connected":False,"delivery":"private_only"}
    try:
        # Keep raw data in process memory, not logs, artifacts or repository.
        collect_snapshot()
        result["connected"]=True
        result["status"]="authenticated_and_m5_validated"
    except ProbeError as e:
        result["status"]="connection_unavailable"
        # ProbeError messages are generic and generated locally, never broker response bodies.
        result["diagnostic"]=str(e)
    except Exception:
        result["status"]="connection_unavailable"
        result["diagnostic"]="Unexpected response structure"
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps(result,indent=2)+"\n",encoding="utf-8")
    print("Capital.com connectivity:",result["status"],flush=True)
if __name__=="__main__":refresh()
