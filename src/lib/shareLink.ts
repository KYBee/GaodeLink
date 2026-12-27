// 내 리스트를 보낼 주소. 서버에 저장한 짧은 주소(/s/…)를 쓰고, 안 되면 장소를 이어 붙인 긴 주소를 쓴다.
import { ACCOUNT_ENABLED, callApi, type ListContent } from "./accountClient";
import { buildShareUrl } from "./mylist";
import { hasOpened, parseOpenDate } from "./openDate";
import { isShareId } from "./shareId";

export const SHARE_LINKS_FROM = parseOpenDate(process.env.NEXT_PUBLIC_SHARE_LINKS_FROM);

/** 서버가 느리면 기다리지 않고 긴 주소로 보낸다. */
const WAIT_MS = 2000;
/** 이 화면에서 이미 만든 주소. 같은 리스트를 다시 보낼 때는 서버를 부르지 않는다. */
const made = new Map<string, string>();

export const longShareUrl = ({ name, keys }: ListContent) => buildShareUrl(window.location.origin, keys, name);

/** waited: 서버를 기다렸는지. 기다린 뒤에는 폰이 공유창이나 복사를 막을 수 있다. */
export async function makeShareUrl(list: ListContent): Promise<{ url: string; waited: boolean }> {
  const long = longShareUrl(list);
  if (!ACCOUNT_ENABLED || !hasOpened(SHARE_LINKS_FROM, Date.now())) return { url: long, waited: false };
  const known = made.get(long);
  if (known) return { url: known, waited: false };

  const result = await Promise.race([
    callApi<{ id?: unknown }>("POST", "/api/share", { name: list.name, keys: list.keys }),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), WAIT_MS)),
  ]);
  if (!result?.ok || !isShareId(result.data?.id)) return { url: long, waited: true };
  const url = `${window.location.origin}/s/${result.data.id}`;
  made.set(long, url);
  return { url, waited: true };
}
