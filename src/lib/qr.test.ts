import { describe, expect, it } from "vitest";
import { qrSvg } from "./qr";

describe("qrSvg", () => {
  it("draws an SVG QR code in the site ink color", async () => {
    const svg = await qrSvg("https://uri.amap.com/search?keyword=%E5%96%9C%E8%8C%B6&city=210200");
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).toContain("#1f1a17");
    expect(svg).toContain("viewBox");
  });

  it("makes a bigger code for a longer link", async () => {
    const size = (svg: string) => Number(/viewBox="0 0 (\d+)/.exec(svg)?.[1]);
    expect(size(await qrSvg("https://a.b/" + "x".repeat(200)))).toBeGreaterThan(size(await qrSvg("https://a.b/")));
  });
});
