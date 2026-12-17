import type { Place } from "@/lib/types";

// 따종디엔핑(大众点评) 가게 링크.
// place.dianping_url 값은 세 가지다.
// - 문자열: 디엔핑 가게 주소 (웹 /shop/ 주소나 앱 공유 짧은 주소)
// - null: 디엔핑에서 찾아봤는데 없음
// - 없음(undefined): 아직 안 찾아봄. 화면에 아무것도 안 띄운다.
const DIANPING_HOSTS = ["dianping.com", "dpurl.cn"];

export function isDianpingUrl(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return false;
    const host = url.hostname.toLowerCase();
    return DIANPING_HOSTS.some((allowed) => host === allowed || host.endsWith(`.${allowed}`));
  } catch {
    return false;
  }
}

export type DianpingState = { kind: "link"; url: string } | { kind: "none" } | undefined;

export function getDianpingState(place: Pick<Place, "dianping_url">): DianpingState {
  if (place.dianping_url === null) return { kind: "none" };
  const url = place.dianping_url?.trim();
  if (url && isDianpingUrl(url)) return { kind: "link", url };
  return undefined;
}
