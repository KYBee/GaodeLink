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

/** DB 나 APP_ORIGIN 이 없으면 null. 이때 /api/* 는 전부 404 다. */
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
