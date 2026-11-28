"""Download the public PMBI/Jan Aushadhi product catalogue for MediScan.

Run from the MediScan-Screening folder:
    py tools/update_pmbi_catalog.py
"""
from __future__ import annotations

import json
import urllib.request
from datetime import datetime, timezone
from pathlib import Path


BASE = "https://janaushadhi.gov.in:8443"
TOKEN_URL = f"{BASE}/auth/generateGuestToken"
PRODUCT_URL = f"{BASE}/api/v1/website/getAllProductForWeb"
OUTPUT = Path(__file__).resolve().parents[1] / "app" / "data" / "pmbi-products.json"


def request_json(url: str, *, token: str | None = None, payload: dict | None = None) -> dict:
    body = json.dumps(payload).encode("utf-8") if payload is not None else None
    headers = {"Accept": "application/json"}
    if payload is not None:
        headers["Content-Type"] = "application/json"
    if token:
        headers["Authorization"] = f"Bearer {token}"
    request = urllib.request.Request(url, data=body, headers=headers, method="POST" if body else "GET")
    with urllib.request.urlopen(request, timeout=60) as response:
        return json.load(response)


def main() -> None:
    token_response = request_json(TOKEN_URL)
    token = token_response["responseBody"]
    payload = {
        "pageIndex": 0,
        "pageSize": 1_000_000,
        "searchText": "",
        "orderBy": "asc",
        "columnName": "drug_code",
    }
    response = request_json(PRODUCT_URL, token=token, payload=payload)
    raw_products = response["responseBody"]["newProductResponsesList"]
    products = [
        {
            "code": item.get("drugCode"),
            "name": item.get("genericName", "").strip(),
            "pack": item.get("unitSize", "").strip(),
            "mrp": item.get("mrp"),
            "group": item.get("groupName", "").strip(),
        }
        for item in raw_products
        if item.get("status") == 1 and item.get("genericName")
    ]
    result = {
        "source": "Pharmaceuticals & Medical Devices Bureau of India (PMBI)",
        "sourceUrl": "https://janaushadhi.gov.in/product-portfolio/product-view-list",
        "stockNote": "Catalogue listing only; confirm current stock with a pharmacy or Jan Aushadhi Kendra.",
        "fetchedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "count": len(products),
        "products": products,
    }
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Saved {len(products)} PMBI products to {OUTPUT}")


if __name__ == "__main__":
    main()
