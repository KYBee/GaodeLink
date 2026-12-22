import Link from "next/link";
import AmapOpenButton from "@/components/AmapOpenButton";
import { ChainNote, MapButtonLabel } from "@/components/MapButtonLabel";
import SaveButton from "@/components/SaveButton";
import { getMapTarget } from "@/lib/mapTarget";
import { placeKey } from "@/lib/mylist";
import { getPostsForPlace } from "@/lib/placePosts";
import type { Place } from "@/lib/types";

interface PlaceCardProps {
  place: Place;
  /** PC에서 이름은 왼쪽, 버튼은 오른쪽에 한 줄로 (블로그 글 속 카드) */
  wide?: boolean;
  /** 도시 목록에서는 카드 전체가 상세로 이어지고 후기는 상세에만 보인다. */
  detailOnly?: boolean;
  /** 블로그 글 안에서 그 글 자신으로 가는 후기 링크는 감춘다 */
  currentPostSlug?: string;
}

export function PostIcon() {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 3h9l3 3v15H6z" />
      <path d="M9 10h6M9 14h6M9 18h4" />
    </svg>
  );
}

// 목록에서 상세로 들어가지 않고 바로 지도를 열거나 내 리스트에 담을 수 있다.
export default function PlaceCard({ place, wide = false, detailOnly = false, currentPostSlug }: PlaceCardProps) {
  const target = getMapTarget(place);
  const posts = detailOnly ? [] : getPostsForPlace(placeKey(place), currentPostSlug);

  return (
    <article
      className={`relative flex flex-col justify-between gap-3 rounded-[20px] border border-[color:var(--ring)]/12 bg-[color:var(--card)] p-4 md:gap-4 md:p-5 ${
        wide ? "md:flex-row md:flex-wrap md:items-center md:px-6" : ""
      }`}
    >
      <Link
        href={`/${place.region}/place/${place.slug}`}
        className={`flex min-w-0 flex-col gap-0.5 md:gap-1 ${
          detailOnly ? "after:absolute after:inset-0 after:rounded-[20px] after:content-['']" : ""
        }`}
      >
        <span lang="zh-CN" className="zh break-words text-[30px] font-black leading-tight md:text-4xl">
          {place.name_zh}
        </span>
        <h3 className="break-words text-[17px] font-bold md:text-lg">{place.name_ko}</h3>
        <ChainNote target={target} />
        {place.short_desc && (
          <span className="text-[13px] leading-normal text-[color:var(--muted)] md:text-sm md:leading-[1.55]">
            {place.short_desc}
          </span>
        )}
      </Link>
      {posts.length > 0 && (
        <Link
          href={`/blog/${posts[0].slug}`}
          aria-label={`가 본 후기 읽기: ${posts[0].title}`}
          className="inline-flex min-h-11 items-center gap-1.5 self-start rounded-full bg-[color:var(--tag-bg)] px-3.5 text-[13px] font-bold text-[color:var(--accent-text)] transition hover:opacity-80"
        >
          <PostIcon />
          가 본 후기{posts.length > 1 ? ` ${posts.length}편` : ""}
          <span aria-hidden="true">›</span>
        </Link>
      )}
      <div className={`flex gap-2 ${detailOnly ? "relative z-10" : ""} ${wide ? "md:shrink-0" : ""}`}>
        <AmapOpenButton
          place={target.place}
          className="min-h-12 flex-1 rounded-[14px] bg-[color:var(--point-strong)] px-4 text-base font-bold text-white transition hover:opacity-90"
        >
          <MapButtonLabel target={target} />
        </AmapOpenButton>
        <SaveButton placeKey={placeKey(place)} placeName={place.name_ko} />
      </div>
    </article>
  );
}
