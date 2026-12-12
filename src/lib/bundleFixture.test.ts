import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

// e2e가 쓰는 연습용 묶음도 실제 장소만 가리켜야 화면 테스트가 의미가 있다.
describe("tests/fixtures/bundles.json", () => {
  it("points only at published places, in order", async () => {
    const { publishedPlaces } = await import("./data");
    const { parseBundles } = await import("./bundles");
    const { placeKey } = await import("./mylist");
    const raw = JSON.parse(fs.readFileSync(path.join(process.cwd(), "tests/fixtures/bundles.json"), "utf8"));
    const parsed = parseBundles(raw, new Set(publishedPlaces.map((p) => placeKey(p))));
    expect(parsed).toHaveLength(raw.length);
    expect(parsed[0].places).toEqual(raw[0].places);
  });
});
