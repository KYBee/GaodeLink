import type { AccountConfig, Deps } from "./config";
import { sameSecret } from "./crypto";
import { fail, json, logCode, parseJsonObject, readText } from "./http";

const UNLINK_URL = "https://kapi.kakao.com/v1/user/unlink";
const TIMEOUT_MS = 5000;
/** 앱에 연결돼 있지 않은 회원. 이미 끊긴 것이라 성공으로 본다. */
const NOT_LINKED = -101;
/** 카카오 안쪽 오류와 시간 초과. 한 번만 더 해 본다. */
const RETRYABLE = new Set([-1, -603]);

/** 카카오 토큰을 저장하지 않으므로 어드민 키로 연결을 끊는다. */
export async function unlinkKakao(config: AccountConfig, deps: Deps, providerUserId: string): Promise<boolean> {
  let reason = "";
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await deps.fetch(UNLINK_URL, {
        method: "POST",
        headers: {
          Authorization: `KakaoAK ${config.env.KAKAO_ADMIN_KEY}`,
          "Content-Type": "application/x-www-form-urlencoded;charset=utf-8",
        },
        body: new URLSearchParams({ target_id_type: "user_id", target_id: providerUserId }).toString(),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (response.ok) return true;
      const code = Number(parseJsonObject(await response.text())?.code);
      if (code === NOT_LINKED) return true;
      reason = `http_${response.status} code_${Number.isInteger(code) ? code : "none"}`;
      if (response.status < 500 && !RETRYABLE.has(code)) break;
    } catch {
      reason = "no_answer";
    }
  }
  logCode("unlink_failed", "kakao", reason);
  return false;
}

/**
 * 카카오 계정 화면에서 연결을 끊으면 오는 알림. 3초 안에 200 으로 답해야 하고 다시 보내 주지 않는다.
 * 카카오 안내에 따라, 지울 회원이 없거나 처리하다 실패해도 200 으로 답한다.
 */
export async function handleKakaoUnlinkWebhook(request: Request, config: AccountConfig): Promise<Response> {
  const adminKey = config.env.KAKAO_ADMIN_KEY;
  const given = request.headers.get("Authorization") ?? "";
  if (!adminKey || !(await sameSecret(given, `KakaoAK ${adminKey}`))) return fail("signed_out");

  const form = new URLSearchParams((await readText(request, 4096)) ?? "");
  const userId = form.get("user_id") ?? "";
  if (!config.env.KAKAO_APP_ID || form.get("app_id") !== config.env.KAKAO_APP_ID) {
    logCode("webhook_ignored", "kakao", "app_id");
  } else if (!/^\d{1,20}$/.test(userId)) {
    logCode("webhook_ignored", "kakao", "user_id");
  } else {
    try {
      await config.db
        .prepare("DELETE FROM users WHERE provider = 'kakao' AND provider_user_id = ?")
        .bind(userId)
        .run();
    } catch {
      logCode("webhook_failed", "kakao", "db");
    }
  }
  return json({ ok: true });
}
