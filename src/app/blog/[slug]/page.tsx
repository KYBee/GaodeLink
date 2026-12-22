import type { Metadata } from "next";
import { notFound } from "next/navigation";
import JsonLd from "@/components/JsonLd";
import PlaceCard from "@/components/PlaceCard";
import SiteHeader from "@/components/SiteHeader";
import { blogLabel, formatBlogDate, getAllPosts, getPost, type BlogBlock } from "@/lib/blog";
import { publishedPlaces } from "@/lib/data";
import { placeKey } from "@/lib/mylist";
import { buildPageMetadata } from "@/lib/seo";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  const slugs = getAllPosts().map((post) => ({ slug: post.slug }));
  // 정적 내보내기는 빈 목록을 받지 않는다. 글이 하나도 없을 때는 404가 되는 자리만 하나 만든다.
  return slugs.length ? slugs : [{ slug: "_" }];
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const post = getPost((await params).slug);
  if (!post) return {};
  return buildPageMetadata({
    title: post.title,
    description: post.description,
    path: `/blog/${post.slug}`,
    image: post.cover ? { url: post.cover, alt: post.title } : undefined,
  });
}

function Photo({ src, caption, cover = false }: { src: string; caption: string; cover?: boolean }) {
  return (
    <figure className="space-y-2">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={caption}
        loading={cover ? "eager" : "lazy"}
        className={`w-full rounded-2xl object-cover md:rounded-[20px] ${cover ? "aspect-[4/3] md:aspect-video" : "max-h-[80vh]"}`}
      />
      {caption && <figcaption className="text-[13px] text-[color:var(--muted)]">{caption}</figcaption>}
    </figure>
  );
}

export default async function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const post = getPost((await params).slug);
  if (!post) notFound();
  const placeByKey = new Map(publishedPlaces.map((place) => [placeKey(place), place]));

  // 대표 사진이 소제목(##) 아래 설명 자리에 있는 사진이면 그 자리에만 보이고 제목 아래에는 다시 넣지 않는다.
  // 첫 소제목보다 앞에 있거나 본문에 없는 사진일 때만 제목 아래에 크게 보인다. 어느 쪽이든 한 번만 나온다.
  const coverIndex = post.blocks.findIndex((block) => block.kind === "photo" && block.src === post.cover);
  const coverBlock = coverIndex >= 0 ? post.blocks[coverIndex] : undefined;
  const coverInBody = coverBlock?.kind === "photo" ? coverBlock : undefined;
  const coverInSection = post.blocks
    .slice(0, Math.max(coverIndex, 0))
    .some((block) => block.kind === "html" && /<h2[\s>]/.test(block.html));
  const coverOnTop = Boolean(post.cover) && !coverInSection;
  const label = blogLabel(post);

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
      <SiteHeader back={{ href: "/blog", label: "블로그" }} />
      <article className="container flex max-w-[720px] flex-col gap-4 pt-4 pb-12 md:gap-5 md:pt-11 md:pb-[72px]">
        <header className="flex flex-col gap-4 md:gap-5">
          {label && <p className="text-[13px] font-bold text-[color:var(--accent-text)] md:text-sm">{label}</p>}
          <h1 className="text-[28px] font-black leading-[1.35] tracking-tight md:text-[42px] md:leading-[1.3]">{post.title}</h1>
          <p className="text-[13px] text-[color:var(--muted)] md:text-sm">
            {post.visited && <>{formatBlogDate(post.visited)} 방문 · </>}
            <time dateTime={post.date}>{formatBlogDate(post.date)}</time> 작성
          </p>
        </header>
        {post.cover && coverOnTop && <Photo src={post.cover} caption={coverInBody?.caption ?? ""} cover />}
        {post.blocks.map((block, index) => {
          if (block.kind === "place") {
            const place = placeByKey.get(block.key);
            return place ? <PlaceCard key={index} place={place} wide currentPostSlug={post.slug} /> : null;
          }
          if (block.kind === "photo") {
            return coverOnTop && block === coverInBody ? null : (
              <Photo key={index} src={block.src} caption={block.caption} />
            );
          }
          if (block.kind === "info") {
            return (
              <table key={index} className="blog-info">
                <caption className="sr-only">기본 정보</caption>
                <tbody>
                  {block.rows.map((row) => (
                    <tr key={row.label}>
                      <th scope="row">{row.label}</th>
                      <td dangerouslySetInnerHTML={{ __html: row.html }} />
                    </tr>
                  ))}
                </tbody>
              </table>
            );
          }
          return <div key={index} className="blog-prose" dangerouslySetInnerHTML={{ __html: block.html }} />;
        })}
      </article>
    </main>
  );
}
