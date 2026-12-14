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

const SEARCH_HOSTS = new Set(["uri.amap.com"]);
const MAX_PREVIEW_ITEMS = 30;

function toText(value) {
  if (typeof value === "string") return value.trim();
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

function parseArgs(argv) {
  const args = new Set(argv.slice(2));
  const hasDryRun = args.has("--dry-run");
  const hasWrite = args.has("--write");

  for (const arg of args) {
    if (arg !== "--dry-run" && arg !== "--write") {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  if (hasDryRun && hasWrite) {
    throw new Error("Use either --dry-run or --write, not both.");
  }

  if (!hasDryRun && !hasWrite) {
    return { mode: "dry-run" };
  }

  return { mode: hasWrite ? "write" : "dry-run" };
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

function parseSearchUri(rawUri) {
  const raw = toText(rawUri);
  if (!raw) return { present: false };

  try {
    const url = new URL(raw);
    const pathname = url.pathname.replace(/\/+$/, "") || "/";
    if (!SEARCH_HOSTS.has(url.hostname) || pathname !== "/search") {
      return { present: true, updatable: false, reason: "unsupported_uri_format" };
    }
    return { present: true, updatable: true, url };
  } catch {
    return { present: true, updatable: false, reason: "invalid_uri" };
  }
}

function addManualIssue(manualIssues, reason, payload) {
  if (!manualIssues[reason]) manualIssues[reason] = [];
  manualIssues[reason].push(payload);
}

async function main() {
  const { mode } = parseArgs(process.argv);
  const shouldWrite = mode === "write";
  const rootDir = process.cwd();
  const files = await getPlaceFiles(rootDir);

  let totalPlaces = 0;
  let totalFieldFixes = 0;
  let totalUriFixes = 0;

  const fileFixCounts = {};
  const fixedItems = [];
  const manualIssues = {};

  for (const filePath of files) {
    const relativeFile = path.relative(rootDir, filePath);
    const fileRegion = path.basename(path.dirname(filePath));
    const expectedByFileRegion = REGION_TO_CITY[fileRegion] || "";

    const raw = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw);

    if (!Array.isArray(parsed)) {
      throw new Error(`Expected array in ${relativeFile}`);
    }

    totalPlaces += parsed.length;

    let fileFixCount = 0;

    for (let i = 0; i < parsed.length; i += 1) {
      const place = parsed[i];
      if (!place || typeof place !== "object" || Array.isArray(place)) {
        continue;
      }

      const placeRegion = toText(place.region);
      const expectedByPlaceRegion = REGION_TO_CITY[placeRegion] || "";
      const slug = toText(place.slug);
      const id = toText(place.id);
      const label = id || slug || `index:${i}`;

      if (!expectedByFileRegion) {
        addManualIssue(manualIssues, "unknown_file_region", {
          file: relativeFile,
          index: i,
          id: id || undefined,
          slug: slug || undefined,
          fileRegion,
          region: placeRegion || undefined,
        });
        continue;
      }

      if (!expectedByPlaceRegion) {
        addManualIssue(manualIssues, "unknown_region", {
          file: relativeFile,
          index: i,
          id: id || undefined,
          slug: slug || undefined,
          fileRegion,
          region: placeRegion || undefined,
        });
        continue;
      }

      if (placeRegion !== fileRegion) {
        addManualIssue(manualIssues, "region_mismatch_manual", {
          file: relativeFile,
          index: i,
          id: id || undefined,
          slug: slug || undefined,
          fileRegion,
          region: placeRegion,
          expectedCity: expectedByFileRegion,
          actualSearchCity: toText(place.amap_search_city) || undefined,
        });
        continue;
      }

      const expectedCity = expectedByPlaceRegion;
      const itemChanges = [];

      const currentSearchCity = toText(place.amap_search_city);
      if (currentSearchCity !== expectedCity) {
        place.amap_search_city = expectedCity;
        itemChanges.push({ field: "amap_search_city", from: currentSearchCity, to: expectedCity });
        totalFieldFixes += 1;
        fileFixCount += 1;
      }

      const uriInfo = parseSearchUri(place.amap_uri);
      if (uriInfo.present) {
        if (!uriInfo.updatable) {
          addManualIssue(manualIssues, uriInfo.reason || "uri_not_updatable", {
            file: relativeFile,
            index: i,
            id: id || undefined,
            slug: slug || undefined,
            uri: toText(place.amap_uri) || undefined,
          });
        } else {
          const currentUriCity = toText(uriInfo.url.searchParams.get("city"));
          if (currentUriCity !== expectedCity) {
            uriInfo.url.searchParams.set("city", expectedCity);
            place.amap_uri = uriInfo.url.toString();
            itemChanges.push({ field: "amap_uri.city", from: currentUriCity, to: expectedCity });
            totalUriFixes += 1;
            fileFixCount += 1;
          }
        }
      }

      if (itemChanges.length > 0) {
        fixedItems.push({
          file: relativeFile,
          index: i,
          id: id || undefined,
          slug: slug || undefined,
          label,
          changes: itemChanges,
        });
      }
    }

    if (fileFixCount > 0) {
      fileFixCounts[relativeFile] = fileFixCount;
      if (shouldWrite) {
        await fs.writeFile(filePath, `${JSON.stringify(parsed, null, 2)}\n`, "utf8");
      }
    }
  }

  const changedFiles = Object.keys(fileFixCounts).sort();
  const totalFixes = totalFieldFixes + totalUriFixes;

  console.log(`[Fix] mode=${mode}`);
  console.log(`[Fix] files=${files.length}, places=${totalPlaces}`);
  console.log(`[Fix] changed_files=${changedFiles.length}`);
  if (changedFiles.length > 0) {
    console.log("[Fix] file_counts:");
    for (const file of changedFiles) {
      console.log(`- ${file}: ${fileFixCounts[file]}`);
    }
  } else {
    console.log("[Fix] file_counts: (none)");
  }

  console.log(`[Fix] total_fixes=${totalFixes}`);
  console.log(`[Fix] amap_search_city_fixes=${totalFieldFixes}`);
  console.log(`[Fix] amap_uri_city_fixes=${totalUriFixes}`);

  const previewItems = fixedItems.slice(0, MAX_PREVIEW_ITEMS);
  console.log(`[Fix] fixed_items_preview=${previewItems.length}/${fixedItems.length}`);
  for (const item of previewItems) {
    const changeText = item.changes
      .map((change) => `${change.field}: '${change.from}' -> '${change.to}'`)
      .join(", ");
    console.log(`- ${item.file}#${item.index} (${item.label}) | ${changeText}`);
  }

  const manualTypes = Object.keys(manualIssues).sort();
  if (manualTypes.length === 0) {
    console.log("[Fix] manual_issues: (none)");
  } else {
    let manualCount = 0;
    for (const type of manualTypes) {
      manualCount += manualIssues[type].length;
    }
    console.log(`[Fix] manual_issues=${manualCount}`);
    for (const type of manualTypes) {
      console.log(`- ${type}: ${manualIssues[type].length}`);
    }
  }
}

main().catch((error) => {
  console.error(`[ERROR] ${error.message}`);
  process.exit(1);
});
