import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildPageMetadata,
  categoryDescription,
  categoryTitle,
  placeCanonicalPath,
  placeDescription,
  placeJsonLd,
  placeTitle,
  regionDescription,
  SHARE_IMAGE,
  SITE_ICONS,
} from "./seo";

const bund = {
  region: "shanghai",
  slug: "shanghai-the-bund",
  name_ko: "와이탄(번드)",
  name_zh: "外滩",
  category: "travel" as const,
  short_desc: "황푸강 서안에 자리한 오래된 금융거리 명소.",
  long_desc:
    "황푸강 서안에 자리한 오래된 금융거리로 서양풍 건축과 야경이 빼어난 명소.",
};

describe("seo helpers", () => {
  it("uses the region-scoped slug URL as the single canonical place path", () => {
    expect(placeCanonicalPath(bund)).toBe("/shanghai/place/shanghai-the-bund");
  });

  it("puts Korean and Chinese names in the place title", () => {
    expect(placeTitle(bund, "상하이")).toBe(
      "와이탄(번드)(外滩) 고덕지도 링크 - 상하이"
    );
  });

  it("keeps descriptions within the search snippet limit", () => {
    const long = { ...bund, long_desc: "가".repeat(400) };
    expect(placeDescription(long, "상하이").length).toBeLessThanOrEqual(155);
    expect(placeDescription(bund, "상하이")).toContain("고덕지도");
    expect(regionDescription("상하이", "도심 랜드마크", 47)).toContain("47곳");
  });

  it("describes a category with sample place names and count", () => {
    expect(categoryTitle("상하이", "food")).toBe("상하이 맛집 고덕지도 링크 모음");
    const text = categoryDescription("상하이", "travel", ["와이탄", "예원"]);
    expect(text).toContain("와이탄, 예원");
    expect(text).toContain("2곳");
  });

  it("builds canonical and open graph metadata from one input", () => {
    const meta = buildPageMetadata({
      title: "t",
      description: "d",
      path: "/place/x",
    });
    expect(meta.alternates?.canonical).toBe("/place/x");
    expect(meta.openGraph?.url).toBe("/place/x");
  });

  it("uses the shared picture unless the page brings its own", () => {
    const base = { title: "t", description: "d", path: "/x" };
    const shared = buildPageMetadata(base);
    expect(shared.openGraph?.images).toEqual([SHARE_IMAGE]);
    expect(shared.twitter?.images).toEqual([SHARE_IMAGE]);

    const cover = { url: "/blog/x/cover.jpg", alt: "t" };
    const own = buildPageMetadata({ ...base, image: cover });
    expect(own.openGraph?.images).toEqual([cover]);
    expect(own.twitter?.images).toEqual([cover]);
  });

  it("ships the shared picture and light icons at the declared size", () => {
    const readPng = (url: string) => {
      const file = fs.readFileSync(path.join(process.cwd(), "public", url));
      return { bytes: file.length, size: `${file.readUInt32BE(16)}x${file.readUInt32BE(20)}` };
    };
    expect(readPng(SHARE_IMAGE.url).size).toBe(`${SHARE_IMAGE.width}x${SHARE_IMAGE.height}`);
    for (const icon of [...SITE_ICONS.icon, ...SITE_ICONS.apple]) {
      const { bytes, size } = readPng(icon.url);
      expect(size).toBe(icon.sizes);
      expect(bytes).toBeLessThan(100 * 1024);
    }
  });

  it("emits schema.org data pointing at the canonical URL", () => {
    const data = placeJsonLd(bund, "상하이", "https://example.com");
    expect(data["@type"]).toBe("TouristAttraction");
    expect(data.url).toBe("https://example.com/shanghai/place/shanghai-the-bund");
    expect(data.alternateName).toBe("外滩");
  });
});
