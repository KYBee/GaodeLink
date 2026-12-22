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
});
