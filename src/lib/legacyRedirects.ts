import { PLACE_ID_ALIASES, PLACE_KEY_ALIASES } from "./placeAliases";
import type { Place } from "./types";

// Cloudflare Pages 는 한 번에 올리는 파일이 2만 개까지다.
// 예전에 공유된 /place/{id|slug}, /go/{id|slug} 를 장소마다 정적 페이지로 만들면 그 한도를 금방 넘는다.
// 그래서 이 주소들은 public/_redirects 한 파일로 넘긴다.
// - /place/{키} → 정식 주소 /{도시}/place/{slug} 로 301
// - /go/{키}    → /go?key={키} 한 페이지가 장소를 찾아 지도를 연다
// 규칙은 키마다 한 줄씩이다(예전처럼 모르는 키는 404). Cloudflare 한도는 정적 규칙 2,000줄.

export const REDIRECTS_HEADER = [
  "# 자동 생성 파일: npm run gen:redirects 로 다시 만든다. 직접 고치지 않는다.",
  "# 예전에 공유된 장소 주소(/place, /go)와 합친 블로그 글 주소를 새 주소로 보낸다.",
];

type PlaceRef = Pick<Place, "id" | "slug" | "region" | "status">;

/**
 * 예전 주소 키 → 그 주소가 보여 주던 장소.
 * 예전 페이지와 똑같이 찾는다: id 가 먼저, 아니면 slug. 도시 접두어 없는 slug 는 상하이 장소(shanghai-{slug})가 있으면 그쪽.
 * places 는 src/lib/data.ts 의 places 와 같은 순서여야 한다(같은 slug 가 여러 도시에 있으면 앞의 것).
 */
export function resolveLegacyKeys<T extends PlaceRef>(places: T[], legacyKeys: Set<string>): Map<string, T> {
  const regions = new Set(places.map((place) => place.region));
  const hasRegionPrefix = (slug: string) => Array.from(regions).some((region) => slug.startsWith(`${region}-`));
  const findBySlug = (slug: string) => places.find((place) => place.slug === slug);

  const resolved = new Map<string, T>();
  for (const place of places) {
    if (place.status !== "published") continue;
    for (const key of [place.id, place.slug]) {
      if (!legacyKeys.has(key) || resolved.has(key)) continue;
      const byId = places.find((item) => item.id === key);
      const slug = !hasRegionPrefix(key) && findBySlug(`shanghai-${key}`) ? `shanghai-${key}` : key;
      const target = byId ?? findBySlug(slug);
      if (target && target.status === "published") resolved.set(key, target);
    }
  }
  // 합쳐서 없앤 장소의 옛 id·slug 는 남긴 장소로 보낸다(data/place-aliases.json).
  for (const [oldId, newId] of Object.entries(PLACE_ID_ALIASES)) {
    const target = places.find((place) => place.id === newId && place.status === "published");
    if (target && legacyKeys.has(oldId) && !resolved.has(oldId)) resolved.set(oldId, target);
  }
  for (const [oldKey, newKey] of Object.entries(PLACE_KEY_ALIASES)) {
    const oldSlug = oldKey.split("/")[1];
    const [region, slug] = newKey.split("/");
    const target = places.find((place) => place.region === region && place.slug === slug && place.status === "published");
    if (target && legacyKeys.has(oldSlug) && !resolved.has(oldSlug)) resolved.set(oldSlug, target);
  }
  return resolved;
}

/** 합친 장소의 옛 도시 주소(/{도시}/place/{옛 slug}) → 남긴 장소 주소. */
export function aliasPlaceRules(): string[] {
  return Object.entries(PLACE_KEY_ALIASES)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([oldKey, newKey]) => {
      const [oldRegion, oldSlug] = oldKey.split("/");
      const [region, slug] = newKey.split("/");
      return `/${oldRegion}/place/${oldSlug} /${region}/place/${slug} 301`;
    });
}

/** 합쳐서 없앤 블로그 글의 옛 slug → 남긴 글 slug. */
export const BLOG_SLUG_ALIASES: Record<string, string> = {
  // 베이징 솔라나점 글을 같은 메뉴의 상하이 글에 합쳤다(2026-12-25).
  "beijing-waipojia-solana": "shanghai-waipojia",
};

/** 합친 블로그 글의 옛 주소(/blog/{옛 slug}) → 남긴 글 주소. */
export function blogAliasRules(): string[] {
  return Object.entries(BLOG_SLUG_ALIASES)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([oldSlug, slug]) => `/blog/${oldSlug} /blog/${slug} 301`);
}

/** public/_redirects 내용. places 는 data.ts 순서의 전체 장소, legacyKeys 는 예전 주소를 열어 줄 키 목록. */
export function buildLegacyRedirects(places: PlaceRef[], legacyKeys: Set<string>): string {
  const targets = resolveLegacyKeys(places, legacyKeys);
  const keys = Array.from(targets.keys()).sort();
  const placeRules = keys.map((key) => {
    const place = targets.get(key)!;
    return `/place/${key} /${place.region}/place/${place.slug} 301`;
  });
  const goRules = keys.map((key) => `/go/${key} /go?key=${key} 302`);
  return `${[...REDIRECTS_HEADER, ...placeRules, ...goRules, ...aliasPlaceRules(), ...blogAliasRules()].join("\n")}\n`;
}
