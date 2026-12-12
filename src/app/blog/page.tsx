import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import { getAllPosts } from "@/lib/blog";
import { buildPageMetadata } from "@/lib/seo";

export const dynamic = "force-static";

export const metadata: Metadata = buildPageMetadata({
  title: "블로그: 직접 다녀온 중국 여행",
  description: "직접 다녀온 중국 여행지와 맛집 후기. 글 속 장소는 한자 입력 없이 고덕지도에서 바로 열 수 있습니다.",
  path: "/blog",
});

export default function BlogIndexPage() {
  const posts = getAllPosts();
  return (
    <main className="grid-overlay">
      <SiteHeader />
      <section className="container space-y-6 py-8 md:py-12">
        <h1 className="text-[28px] font-black tracking-tight md:text-4xl">블로그</h1>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((post) => (
            <li key={post.slug}>
              <Link
                href={`/blog/${post.slug}`}
                className="flex h-full flex-col gap-2.5 rounded-[20px] border border-[color:var(--ring)]/12 bg-[color:var(--card)] p-3.5 pb-5"
              >
                {post.cover && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={post.cover} alt="" loading="lazy" className="aspect-[16/10] w-full rounded-xl object-cover" />
                )}
                {post.type && <span className="px-1.5 text-[13px] font-bold text-[color:var(--accent-text)]">{post.type}</span>}
                <span className="px-1.5 text-lg font-bold leading-snug">{post.title}</span>
                <time dateTime={post.date} className="px-1.5 text-[13px] text-[color:var(--muted)]">{post.date}</time>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
