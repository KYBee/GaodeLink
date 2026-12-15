import Link from "next/link";
import AmapOpenButton from "@/components/AmapOpenButton";
import SaveButton from "@/components/SaveButton";
import { getMapTarget } from "@/lib/mapTarget";
import { placeKey } from "@/lib/mylist";
import type { Place } from "@/lib/types";

interface PlaceCardProps {
  place: Place;
  /** PC에서 이름은 왼쪽, 버튼은 오른쪽에 한 줄로 (블로그 글 속 카드) */
  wide?: boolean;
}

// 목록에서 상세로 들어가지 않고 바로 지도를 열거나 내 리스트에 담을 수 있다.
export default function PlaceCard({ place, wide = false }: PlaceCardProps) {
  const target = getMapTarget(place);

  return (
    <article
      className={`flex flex-col justify-between gap-3 rounded-[20px] border border-[color:var(--ring)]/12 bg-[color:var(--card)] p-4 md:gap-4 md:p-5 ${
        wide ? "md:flex-row md:flex-wrap md:items-center md:px-6" : ""
      }`}
    >
      <Link
        href={`/${place.region}/place/${place.slug}`}
        className="flex min-w-0 flex-col gap-0.5 md:gap-1"
      >
        <span lang="zh-CN" className="zh break-words text-[30px] font-black leading-tight md:text-4xl">
          {place.name_zh}
        </span>
        <h3 className="break-words text-[17px] font-bold md:text-lg">{place.name_ko}</h3>
        {place.short_desc && (
          <span className="text-[13px] leading-normal text-[color:var(--muted)] md:text-sm md:leading-[1.55]">
            {place.short_desc}
          </span>
        )}
      </Link>
      <div className={`flex gap-2 ${wide ? "md:shrink-0" : ""}`}>
        <AmapOpenButton
          place={target.place}
          className="min-h-12 flex-1 rounded-[14px] bg-[color:var(--point-strong)] px-4 text-base font-bold text-white transition hover:opacity-90"
        >
          {target.label}
        </AmapOpenButton>
        <SaveButton placeKey={placeKey(place)} placeName={place.name_ko} />
      </div>
    </article>
  );
}
