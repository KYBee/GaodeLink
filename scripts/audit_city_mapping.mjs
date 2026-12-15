#!/usr/bin/env node

import fs from "node:fs/promises";
import path from "node:path";

const REGION_TO_CITY = {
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

const DEFAULT_JSON_PATH = "audit-report.json";
const SEARCH_HOSTS = new Set(["uri.amap.com"]);

function toText(value) {
  if (typeof value === "string") return value.trim();
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

function parseArgs(argv) {
  const args = argv.slice(2);
  let jsonPath = DEFAULT_JSON_PATH;
  let failOnIssues = false;

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];

    if (arg === "--json") {
      const next = args[i + 1];
      if (!next || next.startsWith("--")) {
        throw new Error("--json requires a path value");
      }
      jsonPath = next;
      i += 1;
      continue;
    }

    if (arg === "--fail-on-issues") {
      failOnIssues = true;
      continue;
    }

    throw new Error(`Unknown argument: ${arg}`);
  }

  return { jsonPath, failOnIssues };
}

async function getPlaceFiles(rootDir) {
  const dataDir = path.join(rootDir, "data");
  const entries = await fs.readdir(dataDir, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const filePath = path.join(dataDir, entry.name, "place.json");
    try {
      await fs.access(filePath);
      files.push(filePath);
    } catch {
      // Ignore directories without place.json
    }
  }

  files.sort();
  return files;
}

function getUriCity(amapUri) {
  const raw = toText(amapUri);
  if (!raw) return { present: false };

  try {
    const parsed = new URL(raw);
    const pathname = parsed.pathname.replace(/\/+$/, "") || "/";
    const isSearchPath = pathname === "/search";
    const isSearchHost = SEARCH_HOSTS.has(parsed.hostname);

    if (!isSearchHost || !isSearchPath) {
      return { present: true, checked: false };
    }

    return {
      present: true,
      checked: true,
      city: toText(parsed.searchParams.get("city")),
    };
  } catch {
    return { present: true, checked: false, parseError: true };
  }
}

function createIssue({
  file,
  index,
  place,
  expectedCity,
  actualCityFromField,
  actualCityFromUri,
  issueType,
}) {
  return {
    file,
    index,
    id: toText(place.id) || undefined,
    slug: toText(place.slug) || undefined,
    region: toText(place.region) || undefined,
    expectedCity: expectedCity || undefined,
    actualCityFromField: actualCityFromField || undefined,
    actualCityFromUri: actualCityFromUri || undefined,
    issueType,
  };
}

function addIssue(collection, issueCounts, issue) {
  collection.push(issue);
  issueCounts[issue.issueType] = (issueCounts[issue.issueType] || 0) + 1;
}

async function main() {
  const { jsonPath, failOnIssues } = parseArgs(process.argv);
  const rootDir = process.cwd();
  const files = await getPlaceFiles(rootDir);

  const issues = [];
  const issueCounts = {};
  const unknownRegions = new Set();

  let totalPlaces = 0;

  for (const filePath of files) {
    const fileRegion = path.basename(path.dirname(filePath));
    const relativeFile = path.relative(rootDir, filePath);
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw);

    if (!Array.isArray(parsed)) {
      throw new Error(`Expected array in ${relativeFile}`);
    }

    totalPlaces += parsed.length;

    for (let i = 0; i < parsed.length; i += 1) {
      const place = parsed[i];
      if (!place || typeof place !== "object" || Array.isArray(place)) {
        continue;
      }

      const placeRegion = toText(place.region);
      const expectedCityByPlaceRegion = REGION_TO_CITY[placeRegion] || "";
      const expectedCityByFileRegion = REGION_TO_CITY[fileRegion] || "";
      const fieldCity = toText(place.amap_search_city);
      const uriCityInfo = getUriCity(place.amap_uri);
      const uriCity = uriCityInfo.checked ? toText(uriCityInfo.city) : "";

      if (!expectedCityByPlaceRegion) {
        unknownRegions.add(placeRegion || "(empty)");
        addIssue(
          issues,
          issueCounts,
          createIssue({
            file: relativeFile,
            index: i,
            place,
            expectedCity: "",
            actualCityFromField: fieldCity,
            actualCityFromUri: uriCity,
            issueType: "unknown_region",
          })
        );
      }

      if (placeRegion !== fileRegion) {
        addIssue(
          issues,
          issueCounts,
          createIssue({
            file: relativeFile,
            index: i,
            place,
            expectedCity: expectedCityByFileRegion,
            actualCityFromField: fieldCity,
            actualCityFromUri: uriCity,
            issueType: "region_mismatch",
          })
        );
      }

      if (expectedCityByPlaceRegion && fieldCity !== expectedCityByPlaceRegion) {
        addIssue(
          issues,
          issueCounts,
          createIssue({
            file: relativeFile,
            index: i,
            place,
            expectedCity: expectedCityByPlaceRegion,
            actualCityFromField: fieldCity,
            actualCityFromUri: uriCity,
            issueType: "amap_search_city_mismatch",
          })
        );
      }

      if (uriCityInfo.checked && expectedCityByPlaceRegion && uriCity !== expectedCityByPlaceRegion) {
        addIssue(
          issues,
          issueCounts,
          createIssue({
            file: relativeFile,
            index: i,
            place,
            expectedCity: expectedCityByPlaceRegion,
            actualCityFromField: fieldCity,
            actualCityFromUri: uriCity,
            issueType: "amap_uri_city_mismatch",
          })
        );
      }
    }
  }

  const report = {
    generatedAt: new Date().toISOString(),
    totalFiles: files.length,
    totalPlaces,
    issueCount: issues.length,
    issueCounts,
    regionMismatchCount: issueCounts.region_mismatch || 0,
    amapSearchCityMismatchCount: issueCounts.amap_search_city_mismatch || 0,
    amapUriCityMismatchCount: issueCounts.amap_uri_city_mismatch || 0,
    unknownRegions: Array.from(unknownRegions).sort(),
    issues,
  };

  const resolvedJsonPath = path.resolve(rootDir, jsonPath);
  await fs.writeFile(resolvedJsonPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");

  console.log(`[Audit] files=${report.totalFiles}, places=${report.totalPlaces}`);
  console.log(`[Audit] issues=${report.issueCount}`);

  const issueTypes = Object.keys(report.issueCounts).sort();
  if (issueTypes.length === 0) {
    console.log("[Audit] issueTypes=(none)");
  } else {
    console.log("[Audit] issueTypes:");
    for (const type of issueTypes) {
      console.log(`- ${type}: ${report.issueCounts[type]}`);
    }
  }

  console.log(`[Audit] region_mismatch=${report.regionMismatchCount}`);
  console.log(`[Audit] amap_search_city_mismatch=${report.amapSearchCityMismatchCount}`);
  console.log(`[Audit] amap_uri_city_mismatch=${report.amapUriCityMismatchCount}`);
  console.log(
    `[Audit] unknown_region=${report.unknownRegions.length > 0 ? report.unknownRegions.join(", ") : "(none)"}`
  );
  console.log(`[Audit] json=${path.relative(rootDir, resolvedJsonPath)}`);

  if (failOnIssues && report.issueCount > 0) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(`[ERROR] ${error.message}`);
  process.exit(1);
});
