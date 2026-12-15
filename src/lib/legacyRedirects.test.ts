import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { buildLegacyRedirects } from "./legacyRedirects";

vi.mock("server-only", () => ({}));

const data = await import("./data");
const redirectsFile = fs.readFileSync(path.join(process.cwd(), "public", "_redirects"), "utf8");
const rules = redirectsFile.split("\n").filter((line) => line && !line.startsWith("#"));

describe("public/_redirects (예전 /place, /go 주소)", () => {
  it("matches the data; run `npm run gen:redirects` if this fails", () => {
    expect(redirectsFile).toBe(buildLegacyRedirects(data.places, data.legacyPlaceKeySet));
  });

  it("stays within Cloudflare Pages limits (2,000 static rules, no dynamic rules)", () => {
    expect(rules.filter((line) => line.includes(":") || line.includes("*"))).toEqual([]);
    expect(rules.length).toBeLessThanOrEqual(2000);
  });

  it("has one /go rule for every old /place rule", () => {
    const placeKeys = rules.filter((l) => l.startsWith("/place/")).map((l) => l.split(" ")[0].slice(7));
    const goRules = rules.filter((l) => l.startsWith("/go/"));
    expect(goRules).toEqual(placeKeys.map((key) => `/go/${key} /go?key=${key} 302`));
  });

  it("sends every old /place key to the canonical page of a published place", () => {
    const canonical = new Set(data.publishedPlaces.map((place) => `/${place.region}/place/${place.slug}`));
    const placeRules = rules.filter((line) => line.startsWith("/place/"));
    expect(placeRules.length).toBe(data.getLegacyKeyTargets().size);
    for (const line of placeRules) {
      const [, to, status] = line.split(" ");
      expect(canonical.has(to), line).toBe(true);
      expect(status).toBe("301");
    }
  });

  it("keeps the old page's choice when a slug exists in several cities", () => {
    // 예전 /place/mixue 는 상하이 미쉐(shanghai-mixue)를 보여 줬다.
    expect(rules).toContain("/place/mixue /shanghai/place/shanghai-mixue 301");
    expect(rules).toContain("/place/sh-0001 /shanghai/place/shanghai-the-bund 301");
  });

  it("covers every old key that was public before 2026-12-14", () => {
    // 예전 키 중 지금 공개 장소에 없는 키는 없어야 한다(있다면 장소가 지워졌거나 slug 가 바뀐 것).
    const live = new Set(data.publishedPlaces.flatMap((place) => [place.id, place.slug]));
    const missing = Array.from(data.legacyPlaceKeySet).filter((key) => !live.has(key));
    expect(missing).toEqual([]);
  });
});
