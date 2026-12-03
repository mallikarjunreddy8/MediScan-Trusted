"""
Builds MediScan's official alert list from CDSCO's public NSQ / spurious drug database
(https://cdscoonline.gov.in/CDSCO/viewPublicNSQDrug, the table embedded in
https://cdsco.gov.in/opencms/opencms/en/Notifications/nsq-drugs/).

  NSQ      = "Not of Standard Quality": a tested batch failed quality tests  -> SUBSTANDARD
  Spurious = the real manufacturer says it never made that batch           -> FAKE

Run monthly to stay current:   py build_alerts.py
Months already downloaded are cached in raw/ and not fetched again (except the latest two).
Output: ../app/data/alerts.json
"""

import json
import re
import time
from datetime import date
from pathlib import Path

import requests

BASE = "https://cdscoonline.gov.in/CDSCO"
HERE = Path(__file__).resolve().parent
RAW = HERE / "raw" / "cdsco"
OUT = HERE.parent / "app" / "data" / "alerts.json"
PAUSE_S = 1.0  # be polite to a government server

session = requests.Session()
session.headers["User-Agent"] = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) MediScan-AI-student-project"


def get_json(path, retries=4, **params):
    """GET a JSON endpoint, waiting longer after each failure (the server sometimes drops connections)."""
    for attempt in range(retries):
        time.sleep(PAUSE_S * (1 + 3 * attempt))
        try:
            r = session.get(f"{BASE}/{path}", params=params, timeout=60)
            r.raise_for_status()
            return json.loads(r.content.decode("cp1252", errors="replace"))  # server sends Windows-1252 text
        except (requests.RequestException, ValueError):
            if attempt == retries - 1:
                raise


def month_rows(tab, month, refresh):
    """All rows for one tab ('nsq' or 'spurious') and month like 'Sep-2026', cached on disk."""
    cache = RAW / f"{tab}_{month}.json"
    if cache.exists() and not refresh:
        return json.loads(cache.read_text(encoding="utf-8"))
    endpoint = "filteredNsqDrugTable" if tab == "nsq" else "filteredSpuriousDrugTable"
    data = get_json(endpoint, month=month, source="All", tab=tab)
    rows = data.get("aaData", data) if isinstance(data, dict) else data
    cache.write_text(json.dumps(rows, ensure_ascii=False), encoding="utf-8")
    return rows


def clean(s):
    return re.sub(r"\s+", " ", str(s or "")).strip(" ,()")


def norm_batch(b):
    """Batch numbers as printed vary in spaces, dots and dashes: compare without them."""
    return re.sub(r"[^A-Z0-9]", "", str(b or "").upper())


def record(tab, r):
    product = clean(r.get("str_product_name") or r.get("product_name_from_dtl"))
    return {
        "type": "fake" if tab == "spurious" else "substandard",
        "batch": clean(r.get("str_batch_no")),
        "key": norm_batch(r.get("str_batch_no")),
        "brand": clean(r.get("str_brand_name")),
        "product": product,
        "mfg": clean(r.get("dt_manufacturing_date")),
        "exp": clean(r.get("dt_expiry_date")),
        "maker": clean(r.get("str_manufactured_by"))[:160],
        "reason": clean(r.get("str_nsq_result"))[:220],
        "reported": clean(r.get("dt_reporting_month_year")),
        "by": clean(r.get("str_reported_by_lab_or_state")),
    }


def main():
    RAW.mkdir(parents=True, exist_ok=True)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    session.get(f"{BASE}/viewPublicNSQDrug", timeout=60)  # sets the session cookie the site expects

    records, months_done = [], 0
    for tab in ("nsq", "spurious"):
        years = get_json("reportingYears", tab=tab)
        all_months = []
        for y in years:
            try:
                all_months += [(y, m) for m in get_json("publicReportingMonths", year=y, tab=tab)]
            except Exception as e:
                print(f"  ! {tab} {y}: month list unavailable ({e})")
        latest = {f"{m}-{y}" for y, m in all_months[-2:]}  # the newest lists can still be amended
        for y, m in all_months:
            month = f"{m}-{y}"
            try:
                rows = month_rows(tab, month, refresh=month in latest)
            except Exception as e:  # one bad month shouldn't stop the update
                print(f"  ! {tab} {month}: {e}")
                continue
            records += [record(tab, r) for r in rows if clean(r.get("str_batch_no"))]
            months_done += 1
            print(f"  {tab:8} {month}: {len(rows)} batches")

    # one entry per (batch, type, brand); a fake listing outranks a substandard one in the app
    seen, unique = set(), []
    for r in records:
        k = (r["key"], r["type"], r["brand"].upper(), r["product"].upper())
        if k not in seen:
            seen.add(k)
            unique.append(r)

    out = {
        "source": "CDSCO public NSQ / spurious drug database (cdscoonline.gov.in)",
        "updated": date.today().isoformat(),
        "counts": {"fake": sum(r["type"] == "fake" for r in unique), "substandard": sum(r["type"] == "substandard" for r in unique)},
        "alerts": unique,
    }
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"\n{months_done} monthly lists -> {len(unique)} batches "
          f"({out['counts']['fake']} fake, {out['counts']['substandard']} substandard) -> {OUT}")


if __name__ == "__main__":
    main()
