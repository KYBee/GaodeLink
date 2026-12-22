import fs from "node:fs";
import path from "node:path";
import { Marked } from "marked";

export { BLOG_FILTERS, blogFilterOf, blogLabel, formatBlogDate, type BlogFilterId } from "./blogFormat";

// 블로그 글은 content/blog/*.md 파일이다. 자동화가 파일 하나를 PR로 올리면 글 하나가 된다.
export interface BlogMeta {
  slug: string;
  title: string;
  description: string;
  date: string; // 게시일 YYYY-MM-DD
  visited?: string; // 다녀온 때 YYYY-MM
  city?: string;
  type?: string;
  cover?: string;
  places: string[]; // "region/slug"
}

export type BlogBlock =
  | { kind: "html"; html: string }
  | { kind: "place"; key: string }
  | { kind: "photo"; src: string; caption: string }
  | { kind: "info"; rows: Array<{ label: string; html: string }> };

export interface BlogPost extends BlogMeta {
  blocks: BlogBlock[];
}

const BLOG_DIR = path.join(process.cwd(), "content", "blog");

function unquote(value: string): string {
  const trimmed = value.trim();
  return /^".*"$/.test(trimmed) ? trimmed.slice(1, -1).replace(/\\"/g, '"') : trimmed;
}

export function parseFrontmatter(raw: string): { data: Record<string, string | string[]>; body: string } {
  const match = /^---\n([\s\S]*?)\n---\n?/.exec(raw);
  if (!match) return { data: {}, body: raw };
  const data: Record<string, string | string[]> = {};
  for (const line of match[1].split("\n")) {
    const at = line.indexOf(":");
    if (at < 1) continue;
    const key = line.slice(0, at).trim();
    const value = line.slice(at + 1).trim();
    data[key] = /^\[.*\]$/.test(value)
      ? value.slice(1, -1).split(",").map(unquote).filter(Boolean)
      : unquote(value);
  }
  return { data, body: raw.slice(match[0].length) };
}

// 마크다운 표준은 "**法排(파파이)**인"처럼 괄호로 끝난 굵은 글씨 바로 뒤에 글자가 붙으면 굵게 보지 않아 별표가 그대로 나온다.
// 한국어는 조사가 바로 붙으므로 이 모양만 먼저 굵게 읽고, 나머지는 원래 규칙에 맡긴다.
const BOLD_BEFORE_LETTER = /^\*\*(?=\S)([^*\n]*[^\s*])\*\*(?=[\p{L}\p{N}])/u;

const marked = new Marked({
  extensions: [
    {
      name: "boldBeforeLetter",
      level: "inline",
      start(src) {
        const at = src.indexOf("**");
        return at < 0 ? undefined : at;
      },
      tokenizer(src) {
        const match = BOLD_BEFORE_LETTER.exec(src);
        if (!match) return undefined;
        return { type: "strong", raw: match[0], text: match[1], tokens: this.lexer.inlineTokens(match[1]) };
      },
    },
  ],
});

/** 한자가 이어진 부분을 중국어 글꼴로 감싼다. 태그 안(속성)은 건드리지 않는다. */
export function wrapHanzi(html: string): string {
  return html
    .split(/(<[^>]+>)/)
    .map((part) =>
      part.startsWith("<")
        ? part
        : part.replace(/[\p{Script=Han}][\p{Script=Han}0-9·]*/gu, (run) => `<span class="zh" lang="zh-CN">${run}</span>`),
    )
    .join("");
}

/** 본문을 일반 글, 장소 카드(::place), 사진(::photo), 기본 정보 표(::info)로 나눈다. */
export function splitBlocks(body: string): BlogBlock[] {
  const blocks: BlogBlock[] = [];
  let buffer: string[] = [];
  let info: Array<{ label: string; html: string }> | null = null;
  const flush = () => {
    const text = buffer.join("\n").trim();
    buffer = [];
    if (text) blocks.push({ kind: "html", html: wrapHanzi(marked.parse(text, { async: false }) as string) });
  };
  for (const line of body.split("\n")) {
    // ::info 다음 줄부터 빈 줄까지 "- 항목: 값" 한 줄이 표 한 줄이다.
    if (info) {
      const row = /^-?\s*([^:：]+?)\s*[:：]\s*(.+)$/.exec(line.trim());
      if (line.trim() && row) {
        info.push({ label: row[1], html: wrapHanzi(marked.parseInline(row[2], { async: false }) as string) });
        continue;
      }
      if (info.length) blocks.push({ kind: "info", rows: info });
      info = null;
      if (!line.trim()) continue;
    }
    if (/^::info\s*$/.test(line)) {
      flush();
      info = [];
      continue;
    }
    const place = /^::place\s+([a-z0-9-]+\/[a-z0-9-]+)\s*$/.exec(line);
    const photo = /^::photo\s+(\/\S+)\s*(?:\|\s*(.*))?$/.exec(line);
    if (place) {
      flush();
      blocks.push({ kind: "place", key: place[1] });
    } else if (photo) {
      flush();
      blocks.push({ kind: "photo", src: photo[1], caption: (photo[2] ?? "").trim() });
    } else {
      buffer.push(line);
    }
  }
  if (info?.length) blocks.push({ kind: "info", rows: info });
  flush();
  return blocks;
}

export function parsePost(slug: string, raw: string): BlogPost {
  const { data, body } = parseFrontmatter(raw);
  const text = (key: string) => (typeof data[key] === "string" ? (data[key] as string) : "");
  return {
    slug,
    title: text("title"),
    description: text("description"),
    date: text("date"),
    visited: text("visited") || undefined,
    city: text("city") || undefined,
    type: text("type") || undefined,
    cover: text("cover") || undefined,
    places: Array.isArray(data.places) ? data.places : [],
    blocks: splitBlocks(body),
  };
}

export function getAllPosts(): BlogPost[] {
  if (!fs.existsSync(BLOG_DIR)) return [];
  return fs
    .readdirSync(BLOG_DIR)
    .filter((file) => file.endsWith(".md"))
    .map((file) => parsePost(file.replace(/\.md$/, ""), fs.readFileSync(path.join(BLOG_DIR, file), "utf8")))
    .filter((post) => post.title && post.date)
    .sort((a, b) => (a.date < b.date ? 1 : -1));
}

export function getPost(slug: string): BlogPost | undefined {
  return getAllPosts().find((post) => post.slug === slug);
}
