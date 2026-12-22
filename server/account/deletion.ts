import type { AccountProvider } from "../../src/lib/account";
import type { AccountConfig, Deps } from "./config";
import { clearCookie, SESSION_COOKIE, SIGNUP_COOKIE } from "./cookies";
import type { Db } from "./db";
import { fail, json, logCode } from "./http";
import { PROVIDERS } from "./providers";
import { DAY_MS, type User } from "./sessions";

const UNUSED_MS = 2 * 365 * DAY_MS;
const CLEAN_UP_USERS = 5;

export async function findUserId(db: Db, provider: AccountProvider, providerUserId: string): Promise<string | null> {
  const row = await db
    .prepare("SELECT id FROM users WHERE provider = ? AND provider_user_id = ?")
    .bind(provider, providerUserId)
    .first<{ id: string }>();
  return row?.id ?? null;
}

/**
 * 제공사 연결을 먼저 끊고 회원을 지운다. 로그인 상태와 리스트는 함께 지워진다.
 * 연결을 끊지 못하면 아무것도 지우지 않는다. 다시 누르면 이미 끊긴 연결은 성공으로 지나간다.
 */
async function deleteUser(config: AccountConfig, deps: Deps, user: User): Promise<boolean> {
  if (!(await PROVIDERS[user.provider].unlink(config, deps, user.providerUserId))) return false;
  await config.db.prepare("DELETE FROM users WHERE id = ?").bind(user.id).run();
  return true;
}

export async function deleteAccount(
  config: AccountConfig,
  deps: Deps,
  user: User,
  body: Record<string, unknown>
): Promise<Response> {
  if (body.confirm !== "delete") return fail("bad_request");
  if (!(await deleteUser(config, deps, user))) return fail("provider_failed");
  return json({ ok: true }, [clearCookie(SESSION_COOKIE), clearCookie(SIGNUP_COOKIE)]);
}

/** Pages 에는 예약 실행이 없어서, 로그인에 성공할 때마다 응답을 보낸 뒤에 돌린다. */
export async function cleanUpOldAccounts(config: AccountConfig, deps: Deps): Promise<void> {
  try {
    const now = deps.now();
    await config.db.prepare("DELETE FROM sessions WHERE expires_at <= ?").bind(now).run();
    const { results } = await config.db
      .prepare(
        "SELECT id, provider, provider_user_id FROM users WHERE last_seen_at < ? ORDER BY last_seen_at LIMIT ?"
      )
      .bind(now - UNUSED_MS, CLEAN_UP_USERS)
      .all<{ id: string; provider: AccountProvider; provider_user_id: string }>();
    for (const row of results) {
      await deleteUser(config, deps, { id: row.id, provider: row.provider, providerUserId: row.provider_user_id });
    }
  } catch {
    logCode("clean_up_failed");
  }
}
