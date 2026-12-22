import type { getMapTarget } from "@/lib/mapTarget";

type MapTarget = Pick<ReturnType<typeof getMapTarget>, "isChain" | "label">;

/** 지도 버튼 문구. 눈에는 모두 "지도 열기"로 같고, 지점부터 고르는 곳은 화면 낭독기에 그 차이를 읽어 준다. */
export function MapButtonLabel({ target }: { target: MapTarget }) {
  return (
    <>
      지도 열기
      {target.isChain && <span className="sr-only"> ({target.label})</span>}
    </>
  );
}

/** 지도에서 지점 목록이 먼저 뜨는 곳이라고 가게 이름 아래에 알린다. */
export function ChainNote({ target }: { target: MapTarget }) {
  if (!target.isChain) return null;
  return <span className="text-xs font-medium text-[color:var(--muted)] md:text-[13px]">지점 여러 곳</span>;
}
