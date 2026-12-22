// 로그인하러 가기 전에 하던 일. 서버로 넘기지 않고 이 기기에만 적어 둔다.
import { normalizeKeys, normalizeListName } from "@/lib/mylist";

const STORAGE_KEY = "gaodelink:login-return";
const VALID_MS = 30 * 60 * 1000;

export interface LoginReturn {
  /** share: 이 리스트를 공유하려던 중, save: 이 장소를 담으려던 중 */
  then: "share" | "save";
  keys: string[];
  name: string;
  /** 담던 화면의 주소. 이 사이트 안의 경로만 둔다. */
  back: string;
}

/** 다른 사이트로 나가는 주소(//evil.example, /\evil.example)를 버린다. */
function safePath(value: unknown): string {
  if (typeof value !== "string" || !/^\/(?![/\\])/.test(value) || /[\u0000-\u001f]/.test(value)) return "";
  return value;
}

export function parseLoginReturn(raw: string | null | undefined, now: number): LoginReturn | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Record<string, unknown> | null;
    if (!value || (value.then !== "share" && value.then !== "save")) return null;
    if (typeof value.at !== "number" || value.at > now || now - value.at > VALID_MS) return null;
    const keys = normalizeKeys(value.keys);
    if (keys.length === 0) return null;
    return { then: value.then, keys, name: normalizeListName(value.name), back: safePath(value.back) };
  } catch {
    return null;
  }
}

export function rememberLoginReturn(value: { then: "share" | "save"; keys: string[]; name?: string; back?: string }): void {
  try {
    // 카카오톡을 거쳐 새 탭으로 돌아와도 읽히도록 sessionStorage 를 쓰지 않는다.
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ name: "", back: "", ...value, at: Date.now() }));
  } catch {
    // 적지 못해도 로그인은 된다. 돌아온 뒤 다시 누르면 된다.
  }
}

/** 한 번 읽으면 지운다. */
export function takeLoginReturn(): LoginReturn | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    window.localStorage.removeItem(STORAGE_KEY);
    return parseLoginReturn(raw, Date.now());
  } catch {
    return null;
  }
}
