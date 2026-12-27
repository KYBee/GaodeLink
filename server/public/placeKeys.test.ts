import { describe, expect, it, vi } from "vitest";
import { placeKey } from "../../src/lib/mylist";
import { PLACE_KEY_ALIASES } from "../../src/lib/placeAliases";
import { PLACE_KEYS } from "./placeKeys.generated";

vi.mock("server-only", () => ({}));

const data = await import("../../src/lib/data");

describe("server/public/placeKeys.generated.ts (짧은 링크가 받는 장소 키)", () => {
  it("matches the published places in data/; run `npm run gen:place-keys` if this fails", () => {
    const keys = Array.from(new Set(data.publishedPlaces.map(placeKey))).sort();
    expect(PLACE_KEYS).toEqual(keys);
  });

  it("합친 장소는 남긴 키만 있고 옛 키는 없다", () => {
    const set = new Set(PLACE_KEYS);
    for (const [oldKey, kept] of Object.entries(PLACE_KEY_ALIASES)) {
      expect(set.has(kept), kept).toBe(true);
      expect(set.has(oldKey), oldKey).toBe(false);
    }
  });
});
