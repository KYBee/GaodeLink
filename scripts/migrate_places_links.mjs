#!/usr/bin/env node

import fs from "node:fs/promises";
import path from "node:path";

const REGION_CITY_MAP = {
  shanghai: "310000",
  beijing: "110000",
  qingdao: "370200",
  yantai: "370600",
  dalian: "210200",
  xian: "610100",
  nanjing: "320100",
  harbin: "230100",
};

function toText(value) {
  if (typeof value === "string") return value.trim();
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

function parseArgs(argv) {
  const args = new Set(argv.slice(2));
  const hasDryRun = args.has("--dry-run");
  const hasWrite = args.has("--write");
  const rewriteTravelUri = args.has("--rewrite-amap-uri-for-travel");

  for (const arg of args) {
    if (
      arg !== "--dry-run" &&
      arg !== "--write" &&
      arg !== "--rewrite-amap-uri-for-travel"
    ) {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  if (hasDryRun && hasWrite) {
    throw new Error("Use either --dry-run or --write, not both.");
  }

  return {
    mode: hasWrite ? "write" : "dry-run",
    rewriteTravelUri,
  };
}

async function listPlaceFiles(rootDir) {
  const dataDir = path.join(rootDir, "data");
  const entries = await fs.readdir(dataDir, { withFileTypes: true });

  return entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join(dataDir, entry.name, "place.json"))
    .sort();
}

function normalizedCategory(rawCategory) {
  const category = toText(rawCategory).toLowerCase();
  if (category === "shopping") return "mart";
  return category;
}

function buildPoidetailUrl(poiid) {
  const params = new URLSearchParams();
  params.set("poiid", poiid);
  params.set("callnative", "1");
  params.set("src", "gaodelink");
  return `https://uri.amap.com/poidetail?${params.toString()}`;
}

async function main() {
  const { mode, rewriteTravelUri } = parseArgs(process.argv);
  const shouldWrite = mode === "write";
  const rootDir = process.cwd();
  const files = await listPlaceFiles(rootDir);

  const summary = {
    filesScanned: 0,
    filesChanged: 0,
    placesScanned: 0,
    regionCodeFilled: 0,
    categoryShoppingToMart: 0,
    searchKeywordFilled: 0,
    searchCityFilled: 0,
    travelPoidetailRewritten: 0,
  };

  for (const filePath of files) {
    const relativeFile = path.relative(rootDir, filePath);
    let raw = "";
    try {
      raw = await fs.readFile(filePath, "utf8");
    } catch {
      continue;
    }

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      throw new Error(`Expected array: ${relativeFile}`);
    }

    summary.filesScanned += 1;
    summary.placesScanned += parsed.length;

    let changed = false;

    for (const place of parsed) {
      if (!place || typeof place !== "object" || Array.isArray(place)) continue;

      const region = toText(place.region);
      const mappedCity = REGION_CITY_MAP[region] || "";
      const currentRegionCode = toText(place.region_code);
      const currentSearchCity = toText(place.amap_search_city);

      if (!currentRegionCode) {
        const nextRegionCode = currentSearchCity || mappedCity;
        if (nextRegionCode) {
          place.region_code = nextRegionCode;
          summary.regionCodeFilled += 1;
          changed = true;
        }
      }

      const currentCategory = toText(place.category);
      if (currentCategory.toLowerCase() === "shopping") {
        place.category = "mart";
        summary.categoryShoppingToMart += 1;
        changed = true;
      }

      const category = normalizedCategory(place.category);
      const regionCode = toText(place.region_code);
      const poiid = toText(place.amap_poiid);

      if (category === "travel") {
        if (rewriteTravelUri && poiid) {
          const nextUri = buildPoidetailUrl(poiid);
          if (toText(place.amap_uri) !== nextUri) {
            place.amap_uri = nextUri;
            summary.travelPoidetailRewritten += 1;
            changed = true;
          }
        }
        continue;
      }

      if (category === "food" || category === "mart") {
        const currentKeyword = toText(place.amap_search_keyword);
        if (!currentKeyword) {
          const fallbackKeyword = toText(place.name_zh) || toText(place.name_ko);
          if (fallbackKeyword) {
            place.amap_search_keyword = fallbackKeyword;
            summary.searchKeywordFilled += 1;
            changed = true;
          }
        }

        const latestSearchCity = toText(place.amap_search_city);
        if (!latestSearchCity) {
          const fallbackCity = regionCode || mappedCity;
          if (fallbackCity) {
            place.amap_search_city = fallbackCity;
            summary.searchCityFilled += 1;
            changed = true;
          }
        }
      }
    }

    if (changed) {
      summary.filesChanged += 1;
      if (shouldWrite) {
        await fs.writeFile(filePath, `${JSON.stringify(parsed, null, 2)}\n`, "utf8");
      }
    }
  }

  console.log(`[migrate_places_links] mode=${mode}`);
  console.log(`[migrate_places_links] files_scanned=${summary.filesScanned}`);
  console.log(`[migrate_places_links] files_changed=${summary.filesChanged}`);
  console.log(`[migrate_places_links] places_scanned=${summary.placesScanned}`);
  console.log(`[migrate_places_links] region_code_filled=${summary.regionCodeFilled}`);
  console.log(
    `[migrate_places_links] category_shopping_to_mart=${summary.categoryShoppingToMart}`
  );
  console.log(
    `[migrate_places_links] search_keyword_filled=${summary.searchKeywordFilled}`
  );
  console.log(`[migrate_places_links] search_city_filled=${summary.searchCityFilled}`);
  console.log(
    `[migrate_places_links] travel_poidetail_rewritten=${summary.travelPoidetailRewritten}`
  );
  console.log(
    `[migrate_places_links] rewrite_travel_uri_option=${rewriteTravelUri ? "on" : "off"}`
  );
}

main().catch((error) => {
  console.error(`[ERROR] ${error.message}`);
  process.exit(1);
});
