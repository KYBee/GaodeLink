import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const data = await import("./data");

describe("bundles in data/bundles.json", () => {
  it("every bundle points only at published places in its own city", () => {
    for (const bundle of data.bundles) {
      const places = data.getBundlePlaces(bundle);
      expect(places.length).toBe(bundle.places.length);
      for (const place of places) expect(place.region).toBe(bundle.region);
    }
  });

  it("the Dalian dinner bundle from the design lists its five places in order", () => {
    const bundle = data.getBundle("dalian", "dalian-dinner-5");
    expect(bundle?.title).toBe("대련 저녁 5곳");
    expect(data.getBundlePlaces(bundle!).map((p) => p.name_zh)).toEqual([
      "喜鼎海胆水饺",
      "三清火锅",
      "鸣记烤鱼",
      "大地春饼",
      "外婆家",
    ]);
  });
});

describe("getSearchItems", () => {
  it("has one item per published place with a canonical link and a city · category label", () => {
    const items = data.getSearchItems();
    expect(items).toHaveLength(data.publishedPlaces.length);
    const bund = items.find((i) => i.name_zh === "外滩");
    expect(bund?.href).toBe("/shanghai/place/shanghai-the-bund");
    expect(bund?.context).toBe("상하이 · 여행지");
    expect(items.find((i) => i.key === "dalian/xi-ding")?.context).toBe("대련 · 맛집");
  });
});
