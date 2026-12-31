import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const data = await import("./data");
const { searchPlaces } = await import("./search");

describe("bundles in data/bundles.json", () => {
  it("every bundle points only at published places in its own city", () => {
    for (const bundle of data.bundles) {
      const places = data.getBundlePlaces(bundle);
      expect(places.length).toBe(bundle.places.length);
      for (const place of places) expect(place.region).toBe(bundle.region);
    }
  });

  it("live bundles only hold places KYBee actually visited (each has a 가 본 후기 post)", async () => {
    const { getPostsForPlace } = await import("./placePosts");
    for (const bundle of data.bundles) {
      for (const key of bundle.places) expect(getPostsForPlace(key).length, `${bundle.id}: ${key}`).toBeGreaterThan(0);
    }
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

  it("finds places by the names used in the card news and blog posts", () => {
    const items = data.getSearchItems();
    const first = (query: string) => searchPlaces(items, query)[0]?.key;
    expect(first("라오추자")).toBe("harbin/laochujia-dongbei-cuisine");
    expect(first("타톡")).toBe("harbin/tatoc");
    expect(first("루브리")).toBe("dalian/lubuli-restaurant");
    expect(first("연대 먹자골목")).toBe("yantai/yantai-university-food-alley");
    expect(first("장유 와인 박물관")).toBe("yantai/changyu-wine-culture-museum");
    expect(first("명월산해간 불야성")).toBe("qingdao/mingyue-shan-haijian-night-city");
    // 덕발장으로 합친 옛 이름, 바꾼 옛 이름
    expect(first("더파창")).toBe("xian/de-fazhang-dumplings");
    expect(first("장유지 포스티커")).toBe("nanjing/jiang-you-ji-restaurant");
  });

  it("finds a city's places by the Korean reading of its hanzi name", () => {
    const items = data.getSearchItems();
    const cities = { 심천: "shenzhen", 중경: "chongqing", 성도: "chengdu", 제남: "jinan" };
    for (const [query, region] of Object.entries(cities)) {
      const found = new Set(searchPlaces(items, query).map((item) => item.key));
      for (const place of data.getPublishedPlacesByRegion(region)) {
        expect(found.has(`${region}/${place.slug}`), `${query}: ${place.slug}`).toBe(true);
      }
    }
  });
});

describe("place text", () => {
  it("has no citation marks left over from an AI answer, such as 【123†L1-L2】", () => {
    const marked = data.places.filter((place) => /【[^】]*】|†/.test(`${place.short_desc ?? ""}${place.long_desc ?? ""}`));
    expect(marked.map((place) => `${place.region}/${place.slug}`)).toEqual([]);
  });
});
