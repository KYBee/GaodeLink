import fs from "node:fs";
import path from "node:path";

// 인스타 카드뉴스를 사이트에서도 본다. content/cardnews/{slug}.json 하나가 카드뉴스 하나,
// 이미지는 public/cardnews/{slug}/ 아래에 둔다.
export interface CardNewsSlide {
  src: string;
  alt: string;
}

export interface CardNews {
  slug: string;
  title: string;
  description: string;
  date: string; // YYYY-MM-DD
  slides: CardNewsSlide[];
  /** 카드뉴스 아래에 붙는 사이트 안 링크. 예: 같은 표현을 크게 보여 주는 /phrases 화면 */
  link?: { href: string; label: string };
}

const CARDNEWS_DIR = path.join(process.cwd(), "content", "cardnews");

export function parseCardNews(slug: string, raw: string): CardNews {
  const data = JSON.parse(raw) as Partial<CardNews>;
  return {
    slug,
    title: data.title ?? "",
    description: data.description ?? "",
    date: data.date ?? "",
    slides: Array.isArray(data.slides) ? data.slides.filter((slide) => slide && slide.src) : [],
    link: data.link?.href?.startsWith("/") && data.link.label ? { href: data.link.href, label: data.link.label } : undefined,
  };
}

export function getAllCardNews(): CardNews[] {
  if (!fs.existsSync(CARDNEWS_DIR)) return [];
  return fs
    .readdirSync(CARDNEWS_DIR)
    .filter((file) => file.endsWith(".json"))
    .map((file) => parseCardNews(file.replace(/\.json$/, ""), fs.readFileSync(path.join(CARDNEWS_DIR, file), "utf8")))
    .filter((item) => item.title && item.date && item.slides.length > 0)
    .sort((a, b) => (a.date === b.date ? a.slug.localeCompare(b.slug) : a.date < b.date ? 1 : -1));
}

export function getCardNews(slug: string): CardNews | undefined {
  return getAllCardNews().find((item) => item.slug === slug);
}
