import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getAllCardNews, parseCardNews } from "./cardnews";

describe("cardnews", () => {
  it("parses a card news file", () => {
    const item = parseCardNews(
      "x",
      JSON.stringify({ title: "t", description: "d", date: "2026-12-13", slides: [{ src: "/a.jpg", alt: "a" }] })
    );
    expect(item).toMatchObject({ slug: "x", title: "t", slides: [{ src: "/a.jpg", alt: "a" }] });
  });

  it("every slide image exists and has alt text", () => {
    for (const item of getAllCardNews()) {
      for (const slide of item.slides) {
        expect(fs.existsSync(path.join(process.cwd(), "public", slide.src)), slide.src).toBe(true);
        expect(slide.alt.length).toBeGreaterThan(0);
      }
    }
  });
});
