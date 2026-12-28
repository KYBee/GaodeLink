// 화면에서 쓰는 로그인 도우미. 서버가 함께 쓰는 규칙은 account.ts 에 있다.
import {
  isAccountProvider,
  needsLogin,
  parseAccountProviders,
  type AccountProvider,
  type GatedAction,
} from "./account";
import { features } from "./features";
import { normalizeKeys, normalizeListName } from "./mylist";

/** 비어 있으면 로그인에 관한 것은 아무것도 그리지 않고 서버도 부르지 않는다. */
export const ACCOUNT_ENABLED = Boolean(process.env.NEXT_PUBLIC_ACCOUNT_PROVIDERS);
export const ACCOUNT_LOGIN = parseAccountProviders(process.env.NEXT_PUBLIC_ACCOUNT_PROVIDERS);
/** 담기에도 로그인을 받을지. 공개할 때는 켜지 않는다. */
export const SAVE_REQUIRES_LOGIN = process.env.NEXT_PUBLIC_SAVE_REQUIRES_LOGIN === "1";

export const ACCOUNT_STORAGE_KEY = "gaodelink:account:v1";
const ACCOUNT_EVENT = "gaodelink:account";

export const PROVIDER_LABELS: Record<AccountProvider, string> = { kakao: "카카오" };

export interface ListContent {
  name: string;
  keys: string[];
}

/** 이 기기에서 로그인한 기록. 로그인 상태 자체는 스크립트가 읽을 수 없는 쿠키에 있다. */
export interface AccountRecord {
  owner: string;
  provider: AccountProvider;
  version: number;
  /** 마지막으로 서버와 같았던 모습. null 이면 아직 한 번도 맞추지 않았다. */
  base: ListContent | null;
}

export interface RemoteList extends ListContent {
  version: number;
}

export interface Me {
  user: { id: string; provider: AccountProvider } | null;
  list?: RemoteList;
}

export function parseAccountRecord(raw: string | null | undefined): AccountRecord | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Record<string, unknown> | null;
    if (!value || typeof value.owner !== "string" || !value.owner) return null;
    if (typeof value.provider !== "string" || !isAccountProvider(value.provider)) return null;
    const base = value.base as Record<string, unknown> | null | undefined;
    return {
      owner: value.owner,
      provider: value.provider,
      version: typeof value.version === "number" ? value.version : 0,
      base: base && typeof base === "object" ? { name: normalizeListName(base.name), keys: normalizeKeys(base.keys) } : null,
    };
  } catch {
    return null;
  }
}

export function readRawAccount(): string {
  try {
    return typeof window === "undefined" ? "" : (window.localStorage.getItem(ACCOUNT_STORAGE_KEY) ?? "");
  } catch {
    return "";
  }
}

export function writeAccount(record: AccountRecord | null): void {
  try {
    if (record) window.localStorage.setItem(ACCOUNT_STORAGE_KEY, JSON.stringify(record));
    else window.localStorage.removeItem(ACCOUNT_STORAGE_KEY);
  } catch {
    // 저장이 막힌 브라우저(사생활 보호 모드 등)에서는 조용히 넘어간다.
  }
  window.dispatchEvent(new Event(ACCOUNT_EVENT));
}

export function subscribeAccount(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(ACCOUNT_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(ACCOUNT_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/**
 * 지금 로그인을 받아야 하는지. 서버에 묻지 않고 기기의 기록으로 본다.
 * 폰의 공유창은 누른 바로 그때 열어야 하고, 신호가 약해도 담기와 공유는 되어야 한다.
 */
export function mustLogIn(action: GatedAction): boolean {
  return needsLogin(action, {
    providers: ACCOUNT_LOGIN.providers,
    saveRequiresLogin: SAVE_REQUIRES_LOGIN,
    hasAccount: parseAccountRecord(readRawAccount()) !== null,
    shareWithoutLogin: features.shareWithoutLogin(),
  });
}

/** 인스타그램, 카카오톡처럼 앱 안에서 열린 화면. 크롬이나 사파리와 저장 공간이 다르다. */
export function isInAppBrowser(userAgent: string): boolean {
  return /Instagram|FBAN|FBAV|KAKAOTALK|NAVER\(inapp|Line\/|; wv\)/.test(userAgent);
}

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string; list?: RemoteList };

/** 서버가 답하지 않거나 답을 읽을 수 없으면 error 는 "offline". */
export async function callApi<T>(method: "GET" | "POST" | "PUT", path: string, body?: unknown): Promise<ApiResult<T>> {
  try {
    const response = await fetch(path, {
      method,
      cache: "no-store",
      ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    });
    const data = await response.json();
    if (response.ok) return { ok: true, data: data as T };
    return { ok: false, error: typeof data?.error === "string" ? data.error : "offline", list: data?.list };
  } catch {
    return { ok: false, error: "offline" };
  }
}

export function loginUrl(provider: AccountProvider): string {
  return `/api/auth/${provider}/start`;
}

const LOGIN_NOTICES: Record<string, string> = {
  ok: "로그인했어요.",
  cancel: "로그인을 취소했어요.",
};

/** 다시 눌러야 하는 까닭. expired: 시간이 지났거나 다른 브라우저로 돌아옴, error: 서버나 카카오의 문제 */
export type LoginFailure = "expired" | "error";

/** 카카오에서 돌아온 주소(/list?login=...)를 읽는다. 모르는 값은 무시한다. */
export function readLoginResult(search: string): {
  signUp: boolean;
  signedIn: boolean;
  cancelled: boolean;
  failed: LoginFailure | null;
  notice: string;
} {
  const value = new URLSearchParams(search).get("login") ?? "";
  return {
    signUp: value === "new",
    signedIn: value === "ok",
    cancelled: value === "cancel",
    failed: value === "expired" || value === "error" ? value : null,
    notice: Object.hasOwn(LOGIN_NOTICES, value) ? LOGIN_NOTICES[value] : "",
  };
}
