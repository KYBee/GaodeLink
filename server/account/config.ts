import { parseAccountProviders, type AccountSwitch } from "../../src/lib/account";
import type { Db } from "./db";

/** Cloudflare 화면에서 넣는 값. 표는 docs/11_ACCOUNT_DESIGN.md 3장. */
export interface AccountEnv {
  DB?: Db;
  APP_ORIGIN?: string;
  ACCOUNT_SECRET?: string;
  NEXT_PUBLIC_ACCOUNT_PROVIDERS?: string;
  KAKAO_APP_ID?: string;
  KAKAO_REST_API_KEY?: string;
  KAKAO_CLIENT_SECRET?: string;
  KAKAO_ADMIN_KEY?: string;
  // 아래는 공개 API(server/public) 값. 표는 docs/12_SHARE_AND_COUNTS.md 1장.
  /** 자체 숫자 세기를 켜는 한국 날짜(YYYY-MM-DD). 화면과 같은 값을 서버도 다시 확인한다. */
  NEXT_PUBLIC_COUNT_FROM?: string;
  /** 짧은 링크 새로 만들기를 켜는 한국 날짜. 열기는 이 값과 상관없이 늘 된다. */
  NEXT_PUBLIC_SHORT_LINKS_FROM?: string;
  /** /api/stats 를 볼 수 있는 회원의 내부 계정 ID(users.id) 전체. */
  STATS_OWNER_ID?: string;
}

export type SecretName = Exclude<keyof AccountEnv, "DB">;

export interface AccountConfig {
  db: Db;
  appOrigin: string;
  login: AccountSwitch;
  env: AccountEnv;
}

export interface Deps {
  fetch(input: string, init?: RequestInit): Promise<Response>;
  now(): number;
  waitUntil(promise: Promise<unknown>): void;
}

/** 주소에 경로나 끝의 / 가 붙어 있으면 비교가 어긋나므로 출처 모양 그대로일 때만 받는다. */
function readOrigin(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.origin === value ? value : null;
  } catch {
    return null;
  }
}

/** DB 나 APP_ORIGIN 이 없으면 null. 이때 /api/* 는 전부 404 다(공개 API도 같다). */
export function readConfig(env: AccountEnv): AccountConfig | null {
  const appOrigin = readOrigin(env.APP_ORIGIN);
  if (!env.DB || !appOrigin) return null;
  return {
    db: env.DB,
    appOrigin,
    login: parseAccountProviders(env.NEXT_PUBLIC_ACCOUNT_PROVIDERS),
    env,
  };
}
