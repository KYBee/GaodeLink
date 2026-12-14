#!/usr/bin/env node

import fs from "node:fs/promises";
import path from "node:path";

const REGION_DEFAULTS = {
  shanghai: { amap_citycode: "310000", name_ko: "상하이", name_zh: "上海" },
  beijing: { amap_citycode: "110000", name_ko: "베이징", name_zh: "北京" },
  qingdao: { amap_citycode: "370200", name_ko: "칭다오", name_zh: "青岛" },
  yantai: { amap_citycode: "370600", name_ko: "연태", name_zh: "烟台" },
  dalian: { amap_citycode: "210200", name_ko: "대련", name_zh: "大连" },
  xian: { amap_citycode: "610100", name_ko: "시안", name_zh: "西安" },
  nanjing: { amap_citycode: "320100", name_ko: "난징", name_zh: "南京" },
  chongqing: { amap_citycode: "500000", name_ko: "충칭", name_zh: "重庆" },
  zhangjiajie: { amap_citycode: "430800", name_ko: "장가계", name_zh: "张家界" },
  chengdu: { amap_citycode: "510100", name_ko: "청두", name_zh: "成都" },
  shenzhen: { amap_citycode: "440300", name_ko: "선전", name_zh: "深圳" },
  guangzhou: { amap_citycode: "440100", name_ko: "광저우", name_zh: "广州" },
  yanji: { amap_citycode: "222400", name_ko: "연길", name_zh: "延吉" },
  harbin: { amap_citycode: "230100", name_ko: "하얼빈", name_zh: "哈尔滨" },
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

async function fileExists(targetPath) {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

async function listRegionDirectories(rootDir) {
  const dataDir = path.join(rootDir, "data");
  const entries = await fs.readdir(dataDir, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

function buildRegionPayload(regionDirName) {
  const defaults = REGION_DEFAULTS[regionDirName];
  if (!defaults) {
    return {
      payload: {
        region: regionDirName,
        amap_citycode: "",
      },
      hasEmptyCode: true,
    };
  }

  return {
    payload: {
      region: regionDirName,
      amap_citycode: defaults.amap_citycode,
      name_ko: defaults.name_ko,
      name_zh: defaults.name_zh,
    },
    hasEmptyCode: false,
  };
}

async function syncRegionFile(regionDirPath, regionDirName, shouldWrite, summary) {
  const regionJsonPath = path.join(regionDirPath, "region.json");
  const existed = await fileExists(regionJsonPath);
  let current = null;

  if (existed) {
    try {
      const raw = await fs.readFile(regionJsonPath, "utf8");
      current = JSON.parse(raw);
    } catch {
      current = null;
    }
  }

  const { payload: basePayload, hasEmptyCode } = buildRegionPayload(regionDirName);
  const payload = { ...basePayload };

  if (current && typeof current === "object" && !Array.isArray(current)) {
    const currentKo = toText(current.name_ko);
    const currentZh = toText(current.name_zh);
    if (!payload.name_ko && currentKo) payload.name_ko = currentKo;
    if (!payload.name_zh && currentZh) payload.name_zh = currentZh;
  }

  const before = current ? JSON.stringify(current) : "";
  const after = JSON.stringify(payload);
  const changed = before !== after;

  if (!existed) {
    summary.regionCreated += 1;
  } else if (changed) {
    summary.regionUpdated += 1;
  }

  if (changed) {
    summary.regionChangedFiles.push(path.relative(process.cwd(), regionJsonPath));
    if (shouldWrite) {
      await fs.writeFile(regionJsonPath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
    }
  }

  if (hasEmptyCode || !toText(payload.amap_citycode)) {
    summary.emptyCodeRegions.add(regionDirName);
  }

  return payload;
}

async function syncPlaceFile(regionDirPath, regionDirName, regionMeta, shouldWrite, summary) {
  const placePath = path.join(regionDirPath, "place.json");
  if (!(await fileExists(placePath))) {
    return;
  }

  const raw = await fs.readFile(placePath, "utf8");
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed)) {
    throw new Error(`Expected JSON array: ${path.relative(process.cwd(), placePath)}`);
  }

  let fileChanged = false;
  const expectedCode = toText(regionMeta.amap_citycode);

  for (let i = 0; i < parsed.length; i += 1) {
    const place = parsed[i];
    if (!place || typeof place !== "object" || Array.isArray(place)) continue;

    const placeRegion = toText(place.region);
    if (placeRegion !== regionDirName) {
      summary.regionMismatches.push({
        file: path.relative(process.cwd(), placePath),
        index: i,
        id: toText(place.id) || undefined,
        slug: toText(place.slug) || undefined,
        dirRegion: regionDirName,
        placeRegion: placeRegion || undefined,
      });
      continue;
    }

    const hasRegionCode = Object.prototype.hasOwnProperty.call(place, "region_code");
    const currentCode = toText(place.region_code);

    if (!hasRegionCode) {
      place.region_code = expectedCode;
      summary.regionCodeAdded += 1;
      fileChanged = true;
      continue;
    }

    if (currentCode !== expectedCode) {
      place.region_code = expectedCode;
      summary.regionCodeUpdated += 1;
      fileChanged = true;
    }
  }

  if (fileChanged) {
    summary.placeChangedFiles.push(path.relative(process.cwd(), placePath));
    if (shouldWrite) {
      await fs.writeFile(placePath, `${JSON.stringify(parsed, null, 2)}\n`, "utf8");
    }
  }
}

function printSummary(mode, summary) {
  console.log(`[sync_region_code] mode=${mode}`);
  console.log(`[sync_region_code] region.json created=${summary.regionCreated}`);
  console.log(`[sync_region_code] region.json updated=${summary.regionUpdated}`);
  console.log(
    `[sync_region_code] place region_code added=${summary.regionCodeAdded}, updated=${summary.regionCodeUpdated}`
  );
  console.log(
    `[sync_region_code] changed region.json files=${summary.regionChangedFiles.length}, place.json files=${summary.placeChangedFiles.length}`
  );

  const emptyRegions = Array.from(summary.emptyCodeRegions).sort();
  if (emptyRegions.length > 0) {
    console.warn(
      `[sync_region_code][WARN] regions with empty amap_citycode: ${emptyRegions.join(", ")}`
    );
    console.warn("[sync_region_code][WARN] manual amap_citycode input is required.");
  } else {
    console.log("[sync_region_code] regions with empty amap_citycode: (none)");
  }

  if (summary.regionMismatches.length > 0) {
    console.warn(
      `[sync_region_code][WARN] place.region mismatches: ${summary.regionMismatches.length}`
    );
    for (const issue of summary.regionMismatches) {
      console.warn(
        `- ${issue.file}#${issue.index} id=${issue.id ?? "-"} slug=${issue.slug ?? "-"} dir=${issue.dirRegion} place.region=${issue.placeRegion ?? "(empty)"}`
      );
    }
  } else {
    console.log("[sync_region_code] place.region mismatches: (none)");
  }
}

async function main() {
  const { mode } = parseArgs(process.argv);
  const shouldWrite = mode === "write";
  const rootDir = process.cwd();
  const regionDirs = await listRegionDirectories(rootDir);

  if (regionDirs.length === 0) {
    throw new Error("No region directories found in data/");
  }

  const summary = {
    regionCreated: 0,
    regionUpdated: 0,
    regionCodeAdded: 0,
    regionCodeUpdated: 0,
    regionChangedFiles: [],
    placeChangedFiles: [],
    emptyCodeRegions: new Set(),
    regionMismatches: [],
  };

  for (const regionDirName of regionDirs) {
    const regionDirPath = path.join(rootDir, "data", regionDirName);
    const regionMeta = await syncRegionFile(
      regionDirPath,
      regionDirName,
      shouldWrite,
      summary
    );
    await syncPlaceFile(regionDirPath, regionDirName, regionMeta, shouldWrite, summary);
  }

  printSummary(mode, summary);
}

main().catch((error) => {
  console.error(`[ERROR] ${error.message}`);
  process.exit(1);
});
