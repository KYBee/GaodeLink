import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { getAllPosts, parsePost } from "./blog";

// data.ts 는 서버 전용이라 테스트에서는 장소 파일을 직접 읽는다.
function publishedPlaceKeys(): Set<string> {
  const root = path.join(process.cwd(), "data");
  const keys = new Set<string>();
  for (const region of fs.readdirSync(root)) {
    const file = path.join(root, region, "place.json");
    if (!fs.existsSync(file)) continue;
    for (const place of JSON.parse(fs.readFileSync(file, "utf8")) as Array<{ region: string; slug: string; status: string }>) {
      if (place.status === "published") keys.add(`${place.region}/${place.slug}`);
    }
  }
  return keys;
}

const RAW = `---
title: "제목: 콜론이 있어도 됨"
description: "설명"
date: "2026-12-13"
places: [dalian/xi-ding, dalian/heytea]
---

첫 문단.

::place dalian/xi-ding

::photo /blog/a.jpg | 사진 설명

## 소제목
`;

describe("blog post file", () => {
  it("reads the title, date and the places the post links to", () => {
    const post = parsePost("sample", RAW);
    expect(post.title).toBe("제목: 콜론이 있어도 됨");
    expect(post.date).toBe("2026-12-13");
    expect(post.places).toEqual(["dalian/xi-ding", "dalian/heytea"]);
  });

  it("keeps place cards and photos in the order they were written between the text", () => {
    const kinds = parsePost("sample", RAW).blocks.map((block) => block.kind);
    expect(kinds).toEqual(["html", "place", "photo", "html"]);
  });

  it("carries the photo caption so it can be used as alt text", () => {
    const photo = parsePost("sample", RAW).blocks.find((block) => block.kind === "photo");
    expect(photo).toEqual({ kind: "photo", src: "/blog/a.jpg", caption: "사진 설명" });
  });
});

describe("published posts", () => {
  const known = publishedPlaceKeys();

  it("only embed places that exist on the site, so every map button works", () => {
    for (const post of getAllPosts()) {
      const embedded = post.blocks.flatMap((block) => (block.kind === "place" ? [block.key] : []));
      for (const key of [...post.places, ...embedded]) {
        expect(known.has(key), `${post.slug}: ${key}`).toBe(true);
      }
    }
  });

  it("have what search results need: a description and a date", () => {
    for (const post of getAllPosts()) {
      expect(post.description.length, post.slug).toBeGreaterThan(30);
      expect(post.date, post.slug).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
});
