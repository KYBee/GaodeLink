import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { getAllPosts, parsePost, splitBlocks } from "./blog";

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

  it("list every embedded place card in the front matter, so the place page links back to the post", () => {
    for (const post of getAllPosts()) {
      const embedded = post.blocks.flatMap((block) => (block.kind === "place" ? [block.key] : []));
      for (const key of embedded) expect(post.places, `${post.slug}: ::place ${key} 가 places에 없음`).toContain(key);
    }
  });

  it("have what search results need: a description and a date", () => {
    for (const post of getAllPosts()) {
      expect(post.description.length, post.slug).toBeGreaterThan(30);
      expect(post.date, post.slug).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
});

describe("기본 정보 표와 한자 글꼴", () => {
  it("::info 아래 '항목: 값' 줄을 표 한 줄씩으로 만든다", () => {
    const post = parsePost(
      "info",
      `---\ntitle: "t"\ndate: "2026-12-15"\n---\n\n앞 문단.\n\n::info\n- 이름: 신큐 카오바 新Q烤吧\n- 주소: [지도](https://example.com/a:b)\n- 결제: 알리페이\n\n뒤 문단.`,
    );
    const kinds = post.blocks.map((block) => block.kind);
    expect(kinds).toEqual(["html", "info", "html"]);
    const info = post.blocks[1];
    if (info.kind !== "info") throw new Error("info 블록이 아님");
    expect(info.rows.map((row) => row.label)).toEqual(["이름", "주소", "결제"]);
    expect(info.rows[0].html).toContain('<span class="zh" lang="zh-CN">新</span>Q<span class="zh" lang="zh-CN">烤吧</span>');
    expect(info.rows[1].html).toContain('href="https://example.com/a:b"');
  });

  it("태그 속성 안의 한자는 감싸지 않는다", async () => {
    const { wrapHanzi } = await import("./blog");
    expect(wrapHanzi('<a title="上海">上海</a>')).toBe('<a title="上海"><span class="zh" lang="zh-CN">上海</span></a>');
  });

  it("글 유형을 목록 분류로 묶는다", async () => {
    const { blogFilterOf, blogLabel, formatBlogDate } = await import("./blogFormat");
    expect(blogFilterOf("가 본 곳 후기")).toBe("visited");
    expect(blogFilterOf("여행 준비")).toBe("practical");
    expect(blogLabel({ city: "dalian", type: "가 본 곳 후기" })).toBe("대련 · 가 본 곳 후기");
    expect(blogLabel({ type: "여행 준비" })).toBe("여행 준비");
    expect(formatBlogDate("2025-06")).toBe("2025년 6월");
    expect(formatBlogDate("2026-12-13")).toBe("2026년 12월 13일");
  });
});

describe("굵은 글씨 뒤에 붙는 조사", () => {
  const html = (body: string) =>
    splitBlocks(body)
      .map((block) => (block.kind === "html" ? block.html.replace(/<\/?span[^>]*>/g, "") : ""))
      .join("");

  it("괄호로 끝난 굵은 글씨 바로 뒤에 한글이 와도 굵게 나온다", () => {
    expect(html("이름표가 **法排(파파이)**인 칸")).toContain("<strong>法排(파파이)</strong>인 칸");
    expect(html("**小牛汤(샤오니우탕)**은 맑은 국이다.")).toContain("<strong>小牛汤(샤오니우탕)</strong>은");
    expect(html("**火燎鸭心(훠랴오야신)**과 **芥末鸭掌(제모야장)**도")).toContain(
      "<strong>火燎鸭心(훠랴오야신)</strong>과 <strong>芥末鸭掌(제모야장)</strong>도",
    );
  });

  it("원래 되던 굵은 글씨, 코드, 곱셈 기호는 그대로 둔다", () => {
    expect(html("**내가 코드를 보여 준다**: 결제")).toContain("<strong>내가 코드를 보여 준다</strong>: 결제");
    expect(html("`**a(b)**가`")).toContain("<code>**a(b)**가</code>");
    expect(html("2 ** 3 ** 4가")).toContain("2 ** 3 ** 4가");
  });

  it("올라간 글 본문에 별표가 그대로 보이는 곳이 없다", () => {
    for (const post of getAllPosts()) {
      for (const block of post.blocks) {
        if (block.kind !== "html") continue;
        expect(block.html.replace(/<(code|pre)[\s\S]*?<\/\1>/g, ""), post.slug).not.toContain("**");
      }
    }
  });
});
