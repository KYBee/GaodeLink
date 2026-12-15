"use client";

import Link from "next/link";
import { useState } from "react";
import { formatBlogDate, type BlogFilterId } from "@/lib/blogFormat";

export interface BlogListItem {
  slug: string;
  title: string;
  date: string;
  label: string;
  cover?: string;
  filter?: BlogFilterId;
}

interface BlogListProps {
  posts: BlogListItem[];
  /** 글이 있는 분류만 */
  filters: Array<{ id: BlogFilterId; label: string }>;
}

const CHIP = "inline-flex min-h-11 items-center whitespace-nowrap rounded-full border-[1.5px] px-3.5 text-[13px] font-bold transition md:px-[18px] md:text-sm";

// 폰: 왼쪽 작은 사진 + 글자. PC: 위에 넓은 사진이 있는 카드 3열.
export default function BlogList({ posts, filters }: BlogListProps) {
  const [active, setActive] = useState<BlogFilterId | "all">("all");
  const shown = active === "all" ? posts : posts.filter((post) => post.filter === active);
  const chips: Array<{ id: BlogFilterId | "all"; label: string }> = [{ id: "all", label: "전체" }, ...filters];

  return (
    <>
      {filters.length > 1 && (
        <nav aria-label="글 분류" className="-mx-1 flex gap-2 overflow-x-auto px-1 md:flex-wrap md:overflow-visible">
          {chips.map((chip) => {
            const on = active === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                aria-pressed={on}
                onClick={() => setActive(chip.id)}
                className={`${CHIP} ${
                  on
                    ? "border-[color:var(--ink)] bg-[color:var(--ink)] text-[color:var(--card)]"
                    : "border-[color:var(--ring)]/30 hover:border-[color:var(--ring)]/60"
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </nav>
      )}
      <ul className="grid gap-3 md:grid-cols-2 md:gap-4 lg:grid-cols-3">
        {shown.map((post) => (
          <li key={post.slug}>
            <Link
              href={`/blog/${post.slug}`}
              className="flex h-full gap-3 rounded-[18px] border border-[color:var(--ring)]/12 bg-[color:var(--card)] p-3 transition hover:border-[color:var(--ring)]/30 md:flex-col md:gap-2.5 md:rounded-[20px] md:p-3.5 md:pb-5"
            >
              {post.cover ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={post.cover}
                  alt=""
                  loading="lazy"
                  className="size-24 shrink-0 rounded-xl object-cover md:aspect-[16/10] md:h-auto md:w-full"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="zh flex size-24 shrink-0 items-center justify-center rounded-xl bg-[color:var(--tag-bg)] text-3xl font-black text-[color:var(--muted)] md:aspect-[16/10] md:h-auto md:w-full md:text-5xl"
                  lang="zh-CN"
                >
                  中
                </span>
              )}
              <span className="flex min-w-0 flex-col gap-1 md:gap-2.5 md:px-1.5">
                <span className="text-xs font-bold text-[color:var(--accent-text)] md:text-[13px]">{post.label}</span>
                <span className="text-[15px] font-bold leading-[1.45] md:text-[19px]">{post.title}</span>
                <time dateTime={post.date} className="text-xs text-[color:var(--muted)] md:text-[13px]">
                  {formatBlogDate(post.date)}
                </time>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
