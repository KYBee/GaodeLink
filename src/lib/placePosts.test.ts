import { describe, expect, it } from "vitest";
import { getAllPosts } from "./blog";
import { getPostsForPlace, placePostIndex } from "./placePosts";

describe("장소 ↔ 블로그 글 연결", () => {
  it("글의 places에 적힌 장소마다 그 글이 거꾸로 걸린다", () => {
    for (const post of getAllPosts()) {
      for (const key of post.places) {
        expect(getPostsForPlace(key).map((p) => p.slug), `${post.slug} → ${key}`).toContain(post.slug);
      }
    }
  });

  it("장소 쪽 목록에는 places에 그 장소를 적은 글만 있다", () => {
    const posts = new Map(getAllPosts().map((post) => [post.slug, post]));
    for (const [key, links] of placePostIndex()) {
      for (const link of links) expect(posts.get(link.slug)?.places, `${key} ← ${link.slug}`).toContain(key);
    }
  });

  it("지금 보고 있는 글은 뺄 수 있다", () => {
    const [post] = getAllPosts().filter((p) => p.places.length);
    const key = post.places[0];
    expect(getPostsForPlace(key, post.slug).map((p) => p.slug)).not.toContain(post.slug);
  });

  it("글이 없는 장소는 빈 목록", () => {
    expect(getPostsForPlace("shanghai/shanghai-the-bund")).toEqual([]);
  });
});
