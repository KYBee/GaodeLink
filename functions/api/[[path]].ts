// Cloudflare Pages 가 /api/* 요청을 넘겨주는 입구. 이 폴더의 파일은 그대로 주소가 되므로
// 코드와 시험은 모두 server/account 에 둔다.
import { handleAccountRequest } from "../../server/account/router";
import type { AccountEnv } from "../../server/account/config";

interface PagesContext {
  request: Request;
  env: AccountEnv;
  waitUntil(promise: Promise<unknown>): void;
}

export function onRequest(context: PagesContext): Promise<Response> {
  return handleAccountRequest(context.request, context.env, {
    // Workers 의 fetch 는 떼어서 부르면 오류가 나므로 감싸서 넘긴다.
    fetch: (input, init) => fetch(input, init),
    now: () => Date.now(),
    waitUntil: (promise) => context.waitUntil(promise),
  });
}
