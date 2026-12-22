import Link from "next/link";
import AmapOpenButton from "@/components/AmapOpenButton";
import { ChainNote, MapButtonLabel } from "@/components/MapButtonLabel";
import { getMapTarget, type MapTargetPlace } from "@/lib/mapTarget";
import type { SearchItem } from "@/lib/search";

// 검색 결과 한 줄. 이름을 누르면 상세로, 오른쪽 버튼은 바로 고덕지도로.
export default function SearchResultCard({ item }: { item: SearchItem }) {
  const target = getMapTarget(item as SearchItem & MapTargetPlace);

  return (
    <article className="flex items-center gap-2.5 rounded-[18px] border border-[color:var(--ring)]/12 bg-[color:var(--card)] px-3.5 py-3 md:rounded-[20px] md:p-4">
      <Link href={item.href} className="flex min-w-0 flex-[1_1_0] flex-col gap-0.5">
        <span className="text-xs font-bold text-[color:var(--accent-text)]">{item.context}</span>
        <span lang="zh-CN" className="zh break-words text-[26px] font-black leading-[1.2]">
          {item.name_zh}
        </span>
        <h2 className="break-words text-[15px] font-bold">{item.name_ko}</h2>
        <ChainNote target={target} />
        {item.short_desc && (
          <span className="text-xs leading-normal text-[color:var(--muted)]">{item.short_desc}</span>
        )}
      </Link>
      <AmapOpenButton
        place={target.place}
        className="min-h-11 max-w-[7.5rem] shrink-0 break-keep rounded-[14px] bg-[color:var(--point-strong)] px-4 py-2 text-[15px] font-bold leading-tight text-white transition hover:opacity-90"
      >
        <MapButtonLabel target={target} />
      </AmapOpenButton>
    </article>
  );
}
