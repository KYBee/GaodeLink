import type { Place } from "./types";

/**
 * 택시 기사에게 보여 주는 화면(/show) 주소. 이름과 주소를 주소창에 그대로 실어서
 * 화면이 장소 데이터를 따로 받지 않아도 느린 망에서 바로 뜬다(ShowCard 의 PREFILL).
 */
export function showPath(place: Pick<Place, "name_zh" | "name_ko" | "address_zh">, isChain = false): string {
  const params = new URLSearchParams({ zh: place.name_zh, ko: place.name_ko });
  if (place.address_zh) params.set("addr", place.address_zh);
  // 지점이 정해지지 않은 브랜드 카드: 화면에 '지점을 먼저 정하세요'를 띄운다.
  if (isChain) params.set("chain", "1");
  return `/show?${params.toString()}`;
}
