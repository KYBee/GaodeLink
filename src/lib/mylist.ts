// 내 리스트: 지금은 이 기기(localStorage)에만 저장한다.
// 저장·불러오기는 이 파일만 거치게 해서, 나중에 로그인/서버 저장으로 바꿀 때 화면을 건드리지 않게 한다.

export const MY_LIST_STORAGE_KEY = "gaodelink:mylist:v1";
export const MY_LIST_EVENT = "gaodelink:mylist";
export const MY_LIST_MAX = 100;
export const SHARE_PARAM = "p";
// 리스트 이름은 장소 목록과 따로 저장해서, 이미 저장된 목록의 형식을 건드리지 않는다.
export const MY_LIST_NAME_STORAGE_KEY = "gaodelink:mylist:name:v1";
export const MY_LIST_NAME_MAX = 30;
export const SHARE_NAME_PARAM = "n";

import { resolvePlaceKey } from "./placeAliases";

const KEY_PATTERN = /^[a-z0-9-]+\/[a-z0-9-]+$/;

export function placeKey(place: { region: string; slug: string }): string {
  return `${place.region}/${place.slug}`;
}

export function isPlaceKey(value: unknown): value is string {
  return typeof value === "string" && KEY_PATTERN.test(value);
}

/**
 * 순서를 지키면서 형식이 틀린 값과 중복을 버린다.
 * 합친 장소의 옛 키는 남긴 장소의 키로 바꾼다(placeAliases). 기기 저장값·공유 링크·계정 목록·서버가 모두 이 함수를 거쳐서,
 * 옛 키와 새 키가 섞여도 한 장소로 세고 지운 장소가 동기화로 되살아나지 않는다.
 * resolveAliases: false 는 서버가 받은 값이 형식에 맞는지만 볼 때 쓴다.
 */
export function normalizeKeys(values: unknown, { resolveAliases = true }: { resolveAliases?: boolean } = {}): string[] {
  if (!Array.isArray(values)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    if (!isPlaceKey(value)) continue;
    const key = resolveAliases ? resolvePlaceKey(value) : value;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(key);
    if (result.length >= MY_LIST_MAX) break;
  }
  return result;
}

export function parseStoredList(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    return normalizeKeys(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function toggleKey(keys: string[], rawKey: string): string[] {
  if (!isPlaceKey(rawKey)) return keys;
  const key = resolvePlaceKey(rawKey);
  return keys.includes(key)
    ? keys.filter((item) => item !== key)
    : normalizeKeys([...keys, key]);
}

export function addKeys(keys: string[], extra: string[]): string[] {
  return normalizeKeys([...keys, ...extra]);
}

/** 여러 곳을 한 번에 담은 결과. failed 면 아무것도 저장되지 않았고 added 는 0이다. */
export interface AddManyResult {
  /** 새로 담은 곳 */
  added: number;
  /** 이미 담겨 있던 곳 */
  already: number;
  /** 100곳(MY_LIST_MAX)을 넘어서 담지 못한 곳 */
  overflow: number;
  /** 브라우저가 저장을 막았다(사생활 보호 모드, 저장 공간 가득 등) */
  failed: boolean;
}

/**
 * 담을 곳을 지금 목록 뒤에 붙이고 몇 곳이 어떻게 됐는지 센다. 저장은 하지 않는다.
 * 형식이 틀린 값은 세지 않고, 옛 키는 남긴 장소로 바꿔 한 곳으로 센다.
 */
export function mergeKeys(
  keys: string[],
  extra: string[]
): { keys: string[]; added: number; already: number; overflow: number } {
  const current = normalizeKeys(keys);
  const saved = new Set(current);
  const next = [...current];
  const handled = new Set<string>();
  let added = 0;
  let already = 0;
  let overflow = 0;
  for (const value of extra) {
    if (!isPlaceKey(value)) continue;
    const key = resolvePlaceKey(value);
    if (handled.has(key)) continue;
    handled.add(key);
    if (saved.has(key)) {
      already += 1;
      continue;
    }
    if (next.length >= MY_LIST_MAX) {
      overflow += 1;
      continue;
    }
    next.push(key);
    added += 1;
  }
  return { keys: next, added, already, overflow };
}

/** 공유 링크에 담는 값. 예: "dalian/xi-ding,shanghai/shanghai-the-bund" */
export function encodeShare(keys: string[]): string {
  return normalizeKeys(keys).join(",");
}

export function decodeShare(param: string | null | undefined): string[] {
  if (!param) return [];
  return normalizeKeys(param.split(","));
}

/**
 * 리스트 이름을 한 줄, 30자까지로 다듬는다. 주소에서 온 값도 거치므로
 * 줄바꿈 같은 제어 문자와 글자 방향을 뒤집는 문자는 버리고, 보이는 글자가 없으면 이름이 없는 것으로 본다.
 */
export function normalizeListName(value: unknown): string {
  if (typeof value !== "string") return "";
  const cleaned = value
    .normalize("NFC")
    .replace(/\s+/gu, " ")
    .replace(/[\p{Cc}\u061c\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069]/gu, "")
    .trim();
  if (!/[\p{L}\p{N}\p{P}\p{S}]/u.test(cleaned)) return "";
  return Array.from(cleaned).slice(0, MY_LIST_NAME_MAX).join("").trim();
}

/** 이름이 없으면 예전과 똑같은 주소(/list?p=...)가 된다. */
export function buildShareUrl(origin: string, keys: string[], name = ""): string {
  const url = new URL("/list", origin);
  url.searchParams.set(SHARE_PARAM, encodeShare(keys));
  const listName = normalizeListName(name);
  if (listName) url.searchParams.set(SHARE_NAME_PARAM, listName);
  return url.toString();
}

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function readRawList(): string {
  try {
    return storage()?.getItem(MY_LIST_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

/** 저장했으면 true. 저장이 막힌 브라우저(사생활 보호 모드 등)에서는 조용히 넘어가고 false. */
export function writeList(keys: string[]): boolean {
  let saved = false;
  try {
    const store = storage();
    if (store) {
      const value = JSON.stringify(normalizeKeys(keys));
      store.setItem(MY_LIST_STORAGE_KEY, value);
      // 오류 없이 넘어가고도 저장하지 않는 브라우저가 있어서 다시 읽어 본다.
      saved = store.getItem(MY_LIST_STORAGE_KEY) === value;
    }
  } catch {
    saved = false;
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(MY_LIST_EVENT));
  }
  return saved;
}

/** 이 기기 목록에 여러 곳을 담는다. 새로 담을 곳이 없으면 저장하지 않는다. */
export function addMany(extra: string[]): AddManyResult {
  const merged = mergeKeys(parseStoredList(readRawList()), extra);
  if (merged.added === 0) return { added: 0, already: merged.already, overflow: merged.overflow, failed: false };
  const failed = !writeList(merged.keys);
  return { added: failed ? 0 : merged.added, already: merged.already, overflow: merged.overflow, failed };
}

export function readListName(): string {
  try {
    return normalizeListName(storage()?.getItem(MY_LIST_NAME_STORAGE_KEY));
  } catch {
    return "";
  }
}

export function writeListName(name: string): void {
  try {
    const listName = normalizeListName(name);
    if (listName) storage()?.setItem(MY_LIST_NAME_STORAGE_KEY, listName);
    else storage()?.removeItem(MY_LIST_NAME_STORAGE_KEY);
  } catch {
    // 저장이 막힌 브라우저(사생활 보호 모드 등)에서는 조용히 넘어간다.
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(MY_LIST_EVENT));
  }
}

export function subscribeMyList(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(MY_LIST_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(MY_LIST_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}
