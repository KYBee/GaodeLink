import { getAllPosts } from "./blog";

// 장소 ↔ 블로그 글 연결. 기준은 글 머리말의 places 한 곳뿐이고, 장소 쪽은 여기서 거꾸로 찾는다.
// 그래서 글에 places만 적으면 장소 카드·장소 상세에 자동으로 링크가 붙고, 두 방향이 어긋나지 않는다.
export interface PlacePostLink {
  slug: string;
  title: string;
  date: string;
  visited?: string;
  cover?: string;
}

let cache: Map<string, PlacePostLink[]> | null = null;

export function placePostIndex(): Map<string, PlacePostLink[]> {
  if (cache) return cache;
  const index = new Map<string, PlacePostLink[]>();
  for (const post of getAllPosts()) {
    for (const key of post.places) {
      const list = index.get(key) ?? [];
      list.push({ slug: post.slug, title: post.title, date: post.date, visited: post.visited, cover: post.cover });
      index.set(key, list);
    }
  }
  cache = index;
  return index;
}

/** "region/slug" 장소에 연결된 글. 최신 글이 먼저다. exclude는 지금 보고 있는 글을 뺄 때 쓴다. */
export function getPostsForPlace(key: string, exclude?: string): PlacePostLink[] {
  return (placePostIndex().get(key) ?? []).filter((post) => post.slug !== exclude);
}
