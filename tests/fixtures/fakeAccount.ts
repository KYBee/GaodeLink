import type { BrowserContext } from "@playwright/test";

export interface FakeList {
  name: string;
  keys: string[];
  version: number;
}

/** 시험용 서버는 /api 를 돌리지 않으므로 브라우저 경계에서 흉내 낸다. 여러 기기가 하나를 함께 쓸 수 있다. */
export function createFakeAccount(start: Partial<FakeAccount> = {}) {
  const account: FakeAccount = {
    userId: "11111111-2222-3333-4444-555555555555",
    signedIn: false,
    list: { name: "", keys: [], version: 0 },
    offline: false,
    failWith: {},
    calls: [],
    ...start,
  };

  const attach = (context: BrowserContext) =>
    context.route("**/api/**", async (route) => {
      const request = route.request();
      const call = `${request.method()} ${new URL(request.url()).pathname}`;
      account.calls.push(call);
      if (account.offline) return route.abort("internetdisconnected");
      const answer = (status: number, body: unknown) => route.fulfill({ status, json: body });
      const failure = account.failWith[call];
      if (failure) return answer(failure[0], { error: failure[1] });
      const body = request.postDataJSON?.() ?? {};
      const loginOnly = () => (account.signedIn ? null : answer(401, { error: "signed_out" }));

      switch (call) {
        case "GET /api/auth/kakao/start":
          return route.fulfill({ contentType: "text/html; charset=utf-8", body: "<title>카카오 로그인 화면</title>" });
        case "GET /api/me":
          return answer(
            200,
            account.signedIn ? { user: { id: account.userId, provider: "kakao" }, list: account.list } : { user: null }
          );
        case "POST /api/auth/signup":
          if (body.age14 !== true) return answer(400, { error: "bad_request" });
          account.signedIn = true;
          return answer(200, { ok: true });
        case "POST /api/auth/logout":
          account.signedIn = false;
          return answer(200, { ok: true });
        case "POST /api/auth/signup/cancel":
          return answer(200, { ok: true });
        case "PUT /api/list":
          if (loginOnly()) return;
          if (body.version !== account.list.version) return answer(409, { error: "conflict", list: account.list });
          account.list = { name: body.name, keys: body.keys, version: account.list.version + 1 };
          return answer(200, { version: account.list.version });
        case "POST /api/account/delete":
          if (loginOnly()) return;
          account.signedIn = false;
          account.list = { name: "", keys: [], version: 0 };
          return answer(200, { ok: true });
        default:
          return answer(404, { error: "not_found" });
      }
    });

  return Object.assign(account, { attach });
}

interface FakeAccount {
  userId: string;
  signedIn: boolean;
  list: FakeList;
  offline: boolean;
  /** "POST /api/account/delete": [502, "provider_failed"] 처럼 넣으면 그 요청만 실패한다. */
  failWith: Record<string, [number, string]>;
  calls: string[];
}
