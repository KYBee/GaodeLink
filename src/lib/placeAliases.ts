import aliases from "../../data/place-aliases.json";

// 같은 가게가 두 번 들어 있어 하나로 합친 장소의 옛 이름표.
// 옛 키를 담아 둔 기기·공유 링크·계정 목록, 옛 주소(/place, /go, /{도시}/place/{옛 slug})가 남긴 장소로 이어지게 한다.
// 새로 합칠 때는 data/place-aliases.json 에 옛 키와 옛 id 를 적는다. 블로그·묶음에는 남긴 쪽 키만 쓴다.

/** "도시/옛 slug" → "도시/남긴 slug" */
export const PLACE_KEY_ALIASES: Readonly<Record<string, string>> = aliases.keys;
/** 옛 id → 남긴 장소의 id */
export const PLACE_ID_ALIASES: Readonly<Record<string, string>> = aliases.ids;

export function resolvePlaceKey(key: string): string {
  return PLACE_KEY_ALIASES[key] ?? key;
}
