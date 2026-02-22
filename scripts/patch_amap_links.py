#!/usr/bin/env python3
from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any
from urllib.parse import urlencode

SEARCH_BASE = "https://uri.amap.com/search"
POI_BASE = "https://uri.amap.com/poidetail"
COMMON_QUERY = {"callnative": "1", "src": "gaodelink"}

# Expand this mapping as new regions are added.
REGION_CITY_CODES: dict[str, str] = {
    "beijing": "110000",
    "shanghai": "310000",
    "qingdao": "370200",
    "harbin": "230100",
    "xian": "610100",
    "dalian": "210200",
    "yantai": "370600",
    "nanjing": "320100",
}


def _to_str(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, str):
        return value
    return str(value)


def _resolve_city(item: dict[str, Any]) -> str:
    city = _to_str(item.get("amap_search_city")).strip()
    if city:
        return city

    region = _to_str(item.get("region")).strip()
    mapped = REGION_CITY_CODES.get(region, "")
    if mapped:
        return mapped

    raise ValueError(
        f"missing city code: region={region!r}, id={item.get('id')!r}, slug={item.get('slug')!r}"
    )


def _build_amap_uri(item: dict[str, Any]) -> str:
    poiid = _to_str(item.get("amap_poiid")).strip()
    if poiid:
        query = urlencode(
            {
                "poiid": poiid,
                **COMMON_QUERY,
            }
        )
        return f"{POI_BASE}?{query}"

    keyword = _to_str(item.get("amap_search_keyword")).strip()
    if not keyword:
        keyword = _to_str(item.get("name_zh")).strip()
    if not keyword:
        raise ValueError(
            f"missing keyword: id={item.get('id')!r}, slug={item.get('slug')!r}"
        )

    city = _resolve_city(item)
    query = urlencode(
        {
            "keyword": keyword,
            "city": city,
            "view": "list",
            **COMMON_QUERY,
        }
    )
    return f"{SEARCH_BASE}?{query}"


def patch_file(path: Path) -> tuple[int, int]:
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, list):
        raise ValueError(f"{path}: expected top-level JSON array")

    updated = 0
    for item in data:
        if not isinstance(item, dict):
            continue
        new_uri = _build_amap_uri(item)
        if item.get("amap_uri") != new_uri:
            item["amap_uri"] = new_uri
            updated += 1

    path.write_text(
        json.dumps(data, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return (len(data), updated)


def verify_file(path: Path) -> None:
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, list):
        raise ValueError(f"{path}: expected top-level JSON array")

    for item in data:
        if not isinstance(item, dict):
            continue

        amap_uri = _to_str(item.get("amap_uri")).strip()
        if not amap_uri:
            raise ValueError(f"{path}: missing amap_uri for slug={item.get('slug')!r}")

        poiid = _to_str(item.get("amap_poiid")).strip()
        if poiid:
            if not amap_uri.startswith(POI_BASE):
                raise ValueError(
                    f"{path}: poiid entry must use poidetail for slug={item.get('slug')!r}"
                )
            if "callnative=1" not in amap_uri or "src=gaodelink" not in amap_uri:
                raise ValueError(
                    f"{path}: poidetail query missing defaults for slug={item.get('slug')!r}"
                )
            continue

        if not amap_uri.startswith(SEARCH_BASE):
            raise ValueError(
                f"{path}: search entry must use /search for slug={item.get('slug')!r}"
            )
        if "city=" not in amap_uri:
            raise ValueError(
                f"{path}: city is required for search entry slug={item.get('slug')!r}"
            )
        if "view=list" not in amap_uri:
            raise ValueError(
                f"{path}: view=list missing for slug={item.get('slug')!r}"
            )
        if "callnative=1" not in amap_uri or "src=gaodelink" not in amap_uri:
            raise ValueError(
                f"{path}: search query missing defaults for slug={item.get('slug')!r}"
            )


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Patch all place JSON files with normalized amap_uri links."
    )
    parser.add_argument(
        "--data-dir",
        default="data",
        help="Root data directory (default: data)",
    )
    parser.add_argument(
        "--sample",
        default="data/qingdao/places.json",
        help="Sample file to verify after patch (default: data/qingdao/places.json)",
    )
    parser.add_argument(
        "--verify-only",
        action="store_true",
        help="Only run verification without patching files.",
    )
    args = parser.parse_args()

    data_dir = Path(args.data_dir)
    files = sorted(data_dir.glob("*/places.json"))

    if not files:
        raise SystemExit(f"No places.json files found under: {data_dir}")

    if not args.verify_only:
        total_rows = 0
        total_updates = 0
        for file_path in files:
            rows, updates = patch_file(file_path)
            total_rows += rows
            total_updates += updates
        print(f"patched {len(files)} files, rows={total_rows}, updated={total_updates}")

    sample = Path(args.sample)
    verify_file(sample)
    print(f"sample check passed: {sample}")


if __name__ == "__main__":
    main()
