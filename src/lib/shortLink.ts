// 짧은 공유 링크(/s/{id})를 서버에 부탁한다. 공유 버튼을 누른 때만 부른다(화면을 열거나 창을 띄울 때는 부르지 않는다).
// 서버가 1.5초 안에 200 { id } 를 주지 않으면(늦음, 404·429·503 등, 네트워크 오류) null 이고, 화면은 긴 링크로 바로 공유한다.
// 스위치(NEXT_PUBLIC_SHORT_LINKS_FROM)가 꺼져 있으면 요청을 보내지 않는다.
import type { ListContent } from "./accountClient";
import { features } from "./features";
import { normalizeKeys, normalizeListName } from "./mylist";

export const SHORT_LINK_PATH = "/api/public/share";
/** 이보다 늦으면 기다리지 않고 긴 링크로 보낸다. */
export const SHORT_LINK_WAIT_MS = 1500;
/** server/public/shares.ts 의 SHARE_ID_PATTERN 과 같다. 다른 모양이 오면 쓰지 않는다. */
const SHORT_ID = /^[0-9a-hjkmnp-tv-z]{10}$/;

/** 이 탭에서 만든 짧은 링크의 ID. 같은 이름·장소를 다시 보낼 때는 기다리지 않는다. */
const made = new Map<string, string>();
/** 아직 답을 기다리는 요청. 기다리는 사이 다시 눌러도 요청을 하나만 보낸다. */
const asking = new Map<string, Promise<string | null>>();

/** 긴 링크와 같은 규칙으로 다듬은 리스트. 서버도 같은 규칙으로 다시 다듬는다. */
function cleanList({ name, keys }: ListContent): ListContent {
  return { name: normalizeListName(name), keys: normalizeKeys(keys) };
}

const memoKey = (list: ListContent) => JSON.stringify([list.name, list.keys]);
const shortUrl = (origin: string, id: string) => new URL(`/s/${id}`, origin).toString();

/** 이 탭에서 이미 만든 짧은 링크. 없으면 null. 기다리지 않는다. */
export function knownShortLink(list: ListContent, origin: string): string | null {
  const id = made.get(memoKey(cleanList(list)));
  return id ? shortUrl(origin, id) : null;
}

/** 지금 짧은 링크를 새로 부탁할 수 있는지. 스위치가 꺼졌거나 보낼 장소가 없으면 false. */
export function canMakeShortLink(list: ListContent, now: number = Date.now()): boolean {
  return features.shortLinks(now) && cleanList(list).keys.length > 0;
}

async function ask(list: ListContent, waitMs: number): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), waitMs);
  try {
    const response = await fetch(SHORT_LINK_PATH, {
      method: "POST",
      credentials: "omit",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(list),
      signal: controller.signal,
    });
    if (response.status !== 200) return null;
    const data: unknown = await response.json();
    const id = data && typeof data === "object" ? (data as { id?: unknown }).id : undefined;
    return typeof id === "string" && SHORT_ID.test(id) ? id : null;
  } catch {
    // 늦어서 끊음, 네트워크 오류, 틀린 JSON. 모두 긴 링크로 보낸다.
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 짧은 링크를 만든다. 이미 만든 것이면 바로 돌려준다.
 * 스위치가 꺼졌으면 요청 없이 null, 서버가 늦거나 200 이 아니면 null(긴 링크로).
 */
export async function makeShortLink(
  list: ListContent,
  origin: string,
  { now = Date.now(), waitMs = SHORT_LINK_WAIT_MS }: { now?: number; waitMs?: number } = {}
): Promise<string | null> {
  const known = knownShortLink(list, origin);
  if (known) return known;
  if (!canMakeShortLink(list, now)) return null;

  const clean = cleanList(list);
  const key = memoKey(clean);
  let pending = asking.get(key);
  if (!pending) {
    pending = ask(clean, waitMs).then((id) => {
      asking.delete(key);
      if (id) made.set(key, id);
      return id;
    });
    asking.set(key, pending);
  }
  const id = await pending;
  return id ? shortUrl(origin, id) : null;
}
