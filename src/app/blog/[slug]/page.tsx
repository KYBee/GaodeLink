import type { Metadata } from "next";
import { notFound } from "next/navigation";
import BlogReview from "@/components/BlogReview";
import JsonLd from "@/components/JsonLd";
import PlaceCard from "@/components/PlaceCard";
import SiteHeader from "@/components/SiteHeader";
import { getAllPosts, getPost } from "@/lib/blog";
import { publishedPlaces } from "@/lib/data";
import { placeKey } from "@/lib/mylist";
import { buildPageMetadata } from "@/lib/seo";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return getAllPosts().map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const post = getPost((await params).slug);
  if (!post) return {};
  return buildPageMetadata({ title: post.title, description: post.description, path: `/blog/${post.slug}` });
}

export default async function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const post = getPost((await params).slug);
  if (!post) notFound();
  const placeByKey = new Map(publishedPlaces.map((place) => [placeKey(place), place]));

  return (
    <main className="grid-overlay">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BlogPosting",
          headline: post.title,
          description: post.description,
          datePublished: post.date,
          inLanguage: "ko",
          image: post.cover ? `${SITE_URL}${post.cover}` : undefined,
          mainEntityOfPage: `${SITE_URL}/blog/${post.slug}`,
          publisher: { "@type": "Organization", name: SITE_NAME },
        }}
      />
      <SiteHeader />
      <article className="container max-w-2xl space-y-5 py-8 md:py-12">
        <header className="space-y-3">
          {post.type && <p className="text-sm font-bold text-[color:var(--accent-text)]">{post.type}</p>}
          <h1 className="text-[28px] font-black leading-tight tracking-tight md:text-[40px]">{post.title}</h1>
          <p className="text-[13px] text-[color:var(--muted)]">
            {post.visited && <>{post.visited.replace("-", "년 ")}월 방문 · </>}
            <time dateTime={post.date}>{post.date}</time> 작성
          </p>
        </header>
        {post.blocks.map((block, index) => {
          if (block.kind === "place") {
            const place = placeByKey.get(block.key);
            return place ? <PlaceCard key={index} place={place} /> : null;
          }
          if (block.kind === "photo") {
            return (
              <figure key={index} className="space-y-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={block.src} alt={block.caption} loading="lazy" className="max-h-[80vh] w-full rounded-2xl object-cover" />
                {block.caption && <figcaption className="text-[13px] text-[color:var(--muted)]">{block.caption}</figcaption>}
              </figure>
            );
          }
          return <div key={index} className="blog-prose" dangerouslySetInnerHTML={{ __html: block.html }} />;
        })}
        <BlogReview slug={post.slug} />
      </article>
    </main>
  );
}
