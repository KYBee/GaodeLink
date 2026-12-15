import type { Metadata } from "next";
import BlogList from "@/components/BlogList";
import SiteHeader from "@/components/SiteHeader";
import { BLOG_FILTERS, blogFilterOf, blogLabel, getAllPosts } from "@/lib/blog";
import { buildPageMetadata } from "@/lib/seo";

export const dynamic = "force-static";

export const metadata: Metadata = buildPageMetadata({
  title: "블로그: 직접 다녀온 중국 여행",
  description: "직접 다녀온 중국 여행지와 맛집 후기. 글 속 장소는 한자 입력 없이 고덕지도에서 바로 열 수 있습니다.",
  path: "/blog",
});

export default function BlogIndexPage() {
  const posts = getAllPosts().map((post) => ({
    slug: post.slug,
    title: post.title,
    date: post.date,
    label: blogLabel(post),
    cover: post.cover,
    filter: blogFilterOf(post.type),
  }));
  const filters = BLOG_FILTERS.filter((filter) => posts.some((post) => post.filter === filter.id)).map(({ id, label }) => ({ id, label }));

  return (
    <main className="grid-overlay">
      <SiteHeader />
      <section className="container flex flex-col gap-3.5 pt-3.5 pb-10 md:gap-6 md:pt-10 md:pb-16">
        <h1 className="text-[28px] font-black tracking-tight md:text-[40px]">블로그</h1>
        <BlogList posts={posts} filters={filters} />
      </section>
    </main>
  );
}
