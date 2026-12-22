import type { AccountProvider } from "../../src/lib/account";
import type { AccountConfig } from "./config";
import { clearCookie, readCookie, SESSION_COOKIE, setCookie } from "./cookies";
import { randomToken, sha256 } from "./crypto";
import type { Db, Statement } from "./db";
import { logCode } from "./http";

export const DAY_MS = 24 * 60 * 60 * 1000;
export const SESSION_MS = 90 * DAY_MS;
const RENEW_BELOW_MS = 60 * DAY_MS;

export interface User {
  id: string;
  provider: AccountProvider;
  providerUserId: string;
}

export interface Session {
  user: User;
  /** 응답에 함께 보낼 쿠키. 기한을 늘렸을 때만 들어 있다. */
  cookies: string[];
}

/** 새 로그인 상태. 데이터베이스에는 해시만, 쿠키에는 원래 값을 둔다. */
export async function newSessionToken(): Promise<{ hash: string; cookie: string }> {
  const token = randomToken();
  return { hash: await sha256(token), cookie: setCookie(SESSION_COOKIE, token, SESSION_MS) };
}

async function currentHash(request: Request): Promise<string | null> {
  const token = readCookie(request, SESSION_COOKIE);
  return token && /^[A-Za-z0-9_-]{43}$/.test(token) ? sha256(token) : null;
}

/** 이 브라우저의 로그인 상태만 지운다. 다른 기기는 그대로다. */
export async function endSession(db: Db, request: Request): Promise<Statement[]> {
  const hash = await currentHash(request);
  return hash ? [db.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(hash)] : [];
}

/** 이미 가입한 사람의 로그인. 이 브라우저에 있던 예전 로그인 상태는 새것으로 바꾼다. */
export async function signIn(db: Db, request: Request, userId: string, now: number): Promise<string> {
  const session = await newSessionToken();
  await db.batch([
    ...(await endSession(db, request)),
    db.prepare("UPDATE users SET last_seen_at = ? WHERE id = ?").bind(now, userId),
    db
      .prepare("INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)")
      .bind(session.hash, userId, now, now + SESSION_MS),
  ]);
  return session.cookie;
}

export async function readSession(config: AccountConfig, request: Request, now: number): Promise<Session | null> {
  const hash = await currentHash(request);
  if (!hash) return null;
  const row = await config.db
    .prepare(
      `SELECT s.expires_at, u.id, u.provider, u.provider_user_id, u.last_seen_at
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`
    )
    .bind(hash, now)
    .first<{
      expires_at: number;
      id: string;
      provider: AccountProvider;
      provider_user_id: string;
      last_seen_at: number;
    }>();
  if (!row) return null;

  const updates: Statement[] = [];
  let cookies: string[] = [];
  if (row.expires_at - now < RENEW_BELOW_MS) {
    updates.push(
      config.db.prepare("UPDATE sessions SET expires_at = ? WHERE token_hash = ?").bind(now + SESSION_MS, hash)
    );
    cookies.push(setCookie(SESSION_COOKIE, readCookie(request, SESSION_COOKIE) ?? "", SESSION_MS));
  }
  if (now - row.last_seen_at >= DAY_MS) {
    updates.push(config.db.prepare("UPDATE users SET last_seen_at = ? WHERE id = ?").bind(now, row.id));
  }
  if (updates.length > 0) {
    try {
      await config.db.batch(updates);
    } catch {
      // 하루 쓰기 한도를 다 쓴 날에도 읽기는 되어야 한다. 기한은 다음에 늘린다.
      logCode("renew_failed");
      cookies = [];
    }
  }

  return {
    user: { id: row.id, provider: row.provider, providerUserId: row.provider_user_id },
    cookies,
  };
}

/** 쿠키는 있는데 로그인 상태가 없을 때(만료, 탈퇴) 쿠키를 치운다. */
export function staleSessionCookies(request: Request): string[] {
  return readCookie(request, SESSION_COOKIE) === null ? [] : [clearCookie(SESSION_COOKIE)];
}
