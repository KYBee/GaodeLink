#!/usr/bin/env node

import fs from "node:fs/promises";
import path from "node:path";

const SEARCH_BASE = "https://uri.amap.com/search";
const REGION_CITY_MAP = {
  shanghai: "310000",
  beijing: "110000",
  qingdao: "370200",
  yantai: "370600",
  dalian: "210200",
  xian: "610100",
  nanjing: "320100",
  chongqing: "500000",
  zhangjiajie: "430800",
  chengdu: "510100",
  shenzhen: "440300",
  guangzhou: "440100",
  yanji: "222400",
  harbin: "230100",
};
const CATEGORY_ENUM = new Set(["travel", "food", "mart"]);
const FILE_CANDIDATES = ["place.json", "places.json"];

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function toText(value) {
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

function normalizeSearchText(value) {
  return value
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/&/g, "＆")
    .replace(/'/g, "’")
    .replace(/\s+/g, " ")
    .trim();
}

function buildSearchUri(keyword, city) {
  const params = new URLSearchParams();
  params.set("keyword", normalizeSearchText(keyword));
  if (city) params.set("city", city);
  params.set("view", "list");
  params.set("callnative", "1");
  params.set("src", "gaodelink");
  return `${SEARCH_BASE}?${params.toString()}`;
}

function makeItemLabel(item, index) {
  const identity =
    toText(item.id) ||
    toText(item.slug) ||
    toText(item.name_zh) ||
    toText(item.name_ko) ||
    `index:${index}`;
  return identity;
}

async function fileExists(targetPath) {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

async function discoverDataFiles(rootDir) {
  const dataDir = path.join(rootDir, "data");
  const entries = await fs.readdir(dataDir, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const regionDir = path.join(dataDir, entry.name);

    let selected = null;
    for (const candidate of FILE_CANDIDATES) {
      const candidatePath = path.join(regionDir, candidate);
      if (await fileExists(candidatePath)) {
        selected = candidatePath;
        break;
      }
    }

    if (selected) files.push(selected);
  }

  files.sort();
  return files;
}

function processItem(item, index, filePath, stats, runtime) {
  const itemLabel = makeItemLabel(item, index);
  const before = JSON.stringify(item);
  const originalUri = toText(item.amap_uri);
  const region = toText(item.region).toLowerCase();

  const existingKeyword = toText(item.amap_search_keyword);
  const derivedKeyword = existingKeyword || toText(item.name_zh) || toText(item.name_ko);
  if (existingKeyword) {
    const normalizedKeyword = normalizeSearchText(existingKeyword);
    if (normalizedKeyword !== existingKeyword) {
      item.amap_search_keyword = normalizedKeyword;
    }
  } else if (derivedKeyword) {
    item.amap_search_keyword = normalizeSearchText(derivedKeyword);
    stats.addedSearchKeyword += 1;
  }

  let cityForUri = toText(item.amap_search_city);
  if (!cityForUri) {
    const mappedCity = REGION_CITY_MAP[region] || "";
    if (mappedCity) {
      item.amap_search_city = mappedCity;
      cityForUri = mappedCity;
      stats.addedSearchCity += 1;
    } else {
      runtime.unmappedRegions.add(region || "(empty)");
      runtime.unmappedRegionItems.push(`${filePath}#${index + 1} (${itemLabel})`);
    }
  }

  const keywordForUri = toText(item.amap_search_keyword) || derivedKeyword;
  if (!keywordForUri) {
    runtime.missingKeywordItems.push(`${filePath}#${index + 1} (${itemLabel})`);
  }

  const normalizedUri = buildSearchUri(keywordForUri, cityForUri);
  if (originalUri.includes("poidetail")) {
    stats.poidetailToSearch += 1;
  }
  item.amap_uri = normalizedUri;

  const category = toText(item.category);
  if (category === "shopping") {
    item.category = "mart";
    stats.categoryShoppingToMart += 1;
  } else if (!CATEGORY_ENUM.has(category)) {
    item.status = "draft";
    stats.unknownCategoryToDraft += 1;
    const unknownValue = category || "(empty)";
    runtime.unknownCategoryValues.add(unknownValue);
    runtime.unknownCategoryItems.push(
      `${filePath}#${index + 1} (${itemLabel}, category=${unknownValue})`
    );
  }

  const after = JSON.stringify(item);
  if (before !== after) {
    stats.modifiedItems += 1;
  }
}

function createFileStats(filePath) {
  return {
    filePath,
    totalItems: 0,
    modifiedItems: 0,
    poidetailToSearch: 0,
    addedSearchKeyword: 0,
    addedSearchCity: 0,
    categoryShoppingToMart: 0,
    unknownCategoryToDraft: 0,
  };
}

function createTotalStats() {
  return {
    files: 0,
    totalItems: 0,
    modifiedItems: 0,
    poidetailToSearch: 0,
    addedSearchKeyword: 0,
    addedSearchCity: 0,
    categoryShoppingToMart: 0,
    unknownCategoryToDraft: 0,
  };
}

function mergeStats(total, fileStats) {
  total.files += 1;
  total.totalItems += fileStats.totalItems;
  total.modifiedItems += fileStats.modifiedItems;
  total.poidetailToSearch += fileStats.poidetailToSearch;
  total.addedSearchKeyword += fileStats.addedSearchKeyword;
  total.addedSearchCity += fileStats.addedSearchCity;
  total.categoryShoppingToMart += fileStats.categoryShoppingToMart;
  total.unknownCategoryToDraft += fileStats.unknownCategoryToDraft;
}

function printSummary(mode, fileSummaries, total, runtime) {
  console.log(`\n[Mode] ${mode}`);
  console.log(`[Files] ${total.files}`);

  for (const summary of fileSummaries) {
    const relative = path.relative(process.cwd(), summary.filePath);
    console.log(`\n[File] ${relative}`);
    console.log(`- total items: ${summary.totalItems}`);
    console.log(`- modified items: ${summary.modifiedItems}`);
    console.log(`- poidetail -> search: ${summary.poidetailToSearch}`);
    console.log(`- amap_search_keyword filled: ${summary.addedSearchKeyword}`);
    console.log(`- amap_search_city filled: ${summary.addedSearchCity}`);
    console.log(`- category shopping -> mart: ${summary.categoryShoppingToMart}`);
    console.log(
      `- unknown category -> draft: ${summary.unknownCategoryToDraft}`
    );
  }

  console.log("\n[Total]");
  console.log(`- total items: ${total.totalItems}`);
  console.log(`- modified items: ${total.modifiedItems}`);
  console.log(`- poidetail -> search: ${total.poidetailToSearch}`);
  console.log(`- amap_search_keyword filled: ${total.addedSearchKeyword}`);
  console.log(`- amap_search_city filled: ${total.addedSearchCity}`);
  console.log(`- category shopping -> mart: ${total.categoryShoppingToMart}`);
  console.log(`- unknown category -> draft: ${total.unknownCategoryToDraft}`);

  const changedFiles = fileSummaries
    .filter((item) => item.modifiedItems > 0)
    .map((item) => path.relative(process.cwd(), item.filePath));
  console.log(
    `- changed files (${changedFiles.length}): ${
      changedFiles.length > 0 ? changedFiles.join(", ") : "(none)"
    }`
  );

  const unknownValues = Array.from(runtime.unknownCategoryValues).sort();
  console.log(
    `\n[Unknown category values] ${
      unknownValues.length > 0 ? unknownValues.join(", ") : "(none)"
    }`
  );
  if (runtime.unknownCategoryItems.length > 0) {
    console.log("[Unknown category items]");
    for (const entry of runtime.unknownCategoryItems) {
      console.log(`- ${entry}`);
    }
  }

  const unmappedRegions = Array.from(runtime.unmappedRegions).sort();
  console.log(
    `\n[Unmapped regions] ${
      unmappedRegions.length > 0 ? unmappedRegions.join(", ") : "(none)"
    }`
  );
  if (runtime.unmappedRegionItems.length > 0) {
    console.log("[Unmapped region items]");
    for (const entry of runtime.unmappedRegionItems) {
      console.log(`- ${entry}`);
    }
  }

  if (runtime.missingKeywordItems.length > 0) {
    console.log("\n[Missing keyword items]");
    for (const entry of runtime.missingKeywordItems) {
      console.log(`- ${entry}`);
    }
  }
}

function parseArgs(argv) {
  const args = new Set(argv.slice(2));
  const hasDryRun = args.has("--dry-run");
  const hasWrite = args.has("--write");

  if (hasDryRun && hasWrite) {
    throw new Error("Use either --dry-run or --write, not both.");
  }
  if (!hasDryRun && !hasWrite) {
    return "dry-run";
  }
  return hasWrite ? "write" : "dry-run";
}

async function main() {
  const mode = parseArgs(process.argv);
  const rootDir = process.cwd();
  const filePaths = await discoverDataFiles(rootDir);

  if (filePaths.length === 0) {
    throw new Error("No place.json or places.json files found under data/*");
  }

  const fileSummaries = [];
  const totalStats = createTotalStats();
  const runtime = {
    unknownCategoryValues: new Set(),
    unknownCategoryItems: [],
    unmappedRegions: new Set(),
    unmappedRegionItems: [],
    missingKeywordItems: [],
  };

  for (const filePath of filePaths) {
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      throw new Error(`Expected JSON array: ${filePath}`);
    }

    const stats = createFileStats(filePath);
    stats.totalItems = parsed.length;

    for (let i = 0; i < parsed.length; i += 1) {
      const item = parsed[i];
      if (item && typeof item === "object" && !Array.isArray(item)) {
        processItem(item, i, path.relative(rootDir, filePath), stats, runtime);
      }
    }

    if (mode === "write" && stats.modifiedItems > 0) {
      await fs.writeFile(filePath, `${JSON.stringify(parsed, null, 2)}\n`, "utf8");
    }

    fileSummaries.push(stats);
    mergeStats(totalStats, stats);
  }

  printSummary(mode, fileSummaries, totalStats, runtime);
}

main().catch((error) => {
  console.error(`[ERROR] ${error.message}`);
  process.exit(1);
});
