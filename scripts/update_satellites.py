"""Build data/satellites.json: public orbital elements for the Earth terminal.

Primary source: CelesTrak GP data (OMM JSON, keyless, grouped). Fallback when CelesTrak
cannot be reached: SatNOGS DB TLE list (keyless). The browser propagates the elements
itself (two-body + J2 secular drift), so positions move with the time slider.
CelesTrak asks for no more than one download per group every two hours; the workflow
runs every six hours.
"""
import json
import math
import re
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.request import Request, urlopen

OUTPUT = Path("data/satellites.json")
UA = {"User-Agent": "ZAFA research dashboard (GitHub Actions)", "Accept": "application/json"}
CELESTRAK = "https://celestrak.org/NORAD/elements/gp.php?GROUP={group}&FORMAT=json"
SATNOGS = "https://db.satnogs.org/api/tle/?format=json"
# order matters: a satellite keeps the first category it appears in
GROUPS = [
    ("stations", "Stații"),
    ("gps-ops", "Navigație"), ("galileo", "Navigație"), ("glo-ops", "Navigație"), ("beidou", "Navigație"),
    ("weather", "Meteo"),
    ("resource", "Observare"),
    ("science", "Știință"),
    ("starlink", "Starlink"),
    ("oneweb", "OneWeb"),
    ("geo", "Geostaționari"),
]
NAME_RULES = [
    (r"\bISS\b|ZARYA|NAUKA|TIANHE|TIANGONG|\bCSS\b|WENTIAN|MENGTIAN", "Stații"),
    (r"NAVSTAR|GPS|GALILEO|GSAT0|GLONASS|BEIDOU|COSMOS 2[45]\d\d", "Navigație"),
    (r"NOAA|GOES|METEOSAT|METOP|FENGYUN|FY-|HIMAWARI|METEOR|ELEKTRO|EWS-G|DMSP", "Meteo"),
    (r"LANDSAT|SENTINEL|CARTOSAT|WORLDVIEW|PLEIADES|SPOT|TERRA|AQUA|SUOMI|JPSS|RESURS|KOMPSAT|GAOFEN|RADARSAT", "Observare"),
    (r"HUBBLE|SWIFT|FERMI|CHANDRA|NUSTAR|TESS|AGILE|INTEGRAL", "Știință"),
    (r"STARLINK", "Starlink"),
    (r"ONEWEB", "OneWeb"),
]
MU = 398600.4418


def get(url, limit=30_000_000):
    with urlopen(Request(url, headers=UA), timeout=60) as r:
        data = r.read(limit + 1)
    if len(data) > limit:
        raise ValueError("oversized response")
    return json.loads(data.decode("utf-8"))


def epoch_ms(text):
    t = datetime.fromisoformat(str(text).replace("Z", "+00:00"))
    if t.tzinfo is None:
        t = t.replace(tzinfo=timezone.utc)
    return int(t.timestamp() * 1000)


def tle_epoch_ms(field):
    yy = int(field[:2])
    day = float(field[2:])
    year = 2000 + yy if yy < 57 else 1900 + yy
    t = datetime(year, 1, 1, tzinfo=timezone.utc) + timedelta(days=day - 1)
    return int(t.timestamp() * 1000)


def row(name, norad, group, ep, inc, raan, ecc, argp, ma, n, bstar):
    if not (0 < n < 20) or not (0 <= ecc < 0.95) or not (0 <= inc <= 180):
        raise ValueError("implausible elements")
    a = (MU / (n * 2 * math.pi / 86400) ** 2) ** (1 / 3)
    if a * (1 - ecc) < 6378.137 + 120:
        raise ValueError("perigee below 120 km (decayed)")
    return [str(name).strip()[:40], int(norad), group, int(ep), round(inc, 4), round(raan, 4),
            round(ecc, 7), round(argp, 4), round(ma, 4), round(n, 8), float(f"{bstar:.4e}")]


def from_celestrak():
    seen, sats, errors = set(), [], []
    for group, label in GROUPS:
        try:
            items = get(CELESTRAK.format(group=group))
        except Exception as exc:
            errors.append(f"celestrak {group}: {exc}")
            if not sats and len(errors) >= 2:
                break  # host unreachable: do not wait on every group
            continue
        for o in items:
            try:
                norad = int(o["NORAD_CAT_ID"])
                if norad in seen:
                    continue
                sats.append(row(o["OBJECT_NAME"], norad, label, epoch_ms(o["EPOCH"]), float(o["INCLINATION"]),
                                float(o["RA_OF_ASC_NODE"]), float(o["ECCENTRICITY"]), float(o["ARG_OF_PERICENTER"]),
                                float(o["MEAN_ANOMALY"]), float(o["MEAN_MOTION"]), float(o.get("BSTAR") or 0)))
                seen.add(norad)
            except (KeyError, ValueError, TypeError):
                continue
    return sats, errors


def classify(name):
    up = name.upper()
    for pattern, label in NAME_RULES:
        if re.search(pattern, up):
            return label
    return "Altele"


def from_satnogs():
    sats, seen = [], set()
    for o in get(SATNOGS):
        try:
            l1, l2 = o["tle1"], o["tle2"]
            norad = int(l2[2:7])
            if norad in seen:
                continue
            name = re.sub(r"^0 ", "", o.get("tle0") or str(norad))
            bstar_field = l1[53:61].strip()
            mant, exp = bstar_field[:-2], bstar_field[-2:]
            bstar = float((mant[0] if mant[:1] in "+-" else "") + "0." + mant.lstrip("+-")) * 10 ** int(exp) if mant else 0.0
            sats.append(row(name, norad, classify(name), tle_epoch_ms(l1[18:32]), float(l2[8:16]), float(l2[17:25]),
                            float("0." + l2[26:33]), float(l2[34:42]), float(l2[43:51]), float(l2[52:63]), bstar))
            seen.add(norad)
        except (KeyError, ValueError, TypeError, IndexError):
            continue
    return sats


CORE = Path("data/satellites_core.json")
LARGE = ("Starlink", "OneWeb")


def write_core(out):
    """Same file without the large constellations: the page draws these first, then loads the full set."""
    core = dict(out, sats=[s for s in out["sats"] if s[2] not in LARGE], partial=True, total=len(out["sats"]))
    CORE.write_text(json.dumps(core, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def main():
    now = datetime.now(timezone.utc).replace(microsecond=0)
    sats, errors = from_celestrak()
    source, url = "CelesTrak GP data (NORAD elements)", "https://celestrak.org/NORAD/elements/"
    if len(sats) < 200:
        try:
            sats = from_satnogs()
            source, url = "SatNOGS DB (TLE, sourced from Space-Track)", "https://db.satnogs.org/"
            errors.append("CelesTrak unavailable; SatNOGS fallback used")
        except Exception as exc:
            errors.append(f"satnogs: {exc}")
    stale = now.timestamp() * 1000 - 30 * 86400 * 1000
    sats = [s for s in sats if s[3] >= stale]
    if len(sats) < 200:
        raise SystemExit("too few satellites: " + "; ".join(errors))
    counts = {}
    for s in sats:
        counts[s[2]] = counts.get(s[2], 0) + 1
    out = {
        "source": source,
        "sourceUrl": url,
        "updatedAt": now.isoformat(),
        "method": "Mean orbital elements; positions are propagated in the browser with a two-body model plus "
                  "J2 secular drift of node and perigee. Error grows with time from the element epoch "
                  "(typically a few to tens of km within a day): good for display, not for tracking.",
        "fields": ["name", "norad", "group", "epochMs", "incDeg", "raanDeg", "ecc", "argpDeg", "meanAnomDeg",
                   "meanMotionRevPerDay", "bstar"],
        "counts": counts,
        "sats": sats,
        "warnings": errors,
    }
    OUTPUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    write_core(out)
    print(source, len(sats), json.dumps(counts))
    for e in errors:
        print("warning:", e, file=sys.stderr)


if __name__ == "__main__":
    main()
