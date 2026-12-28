// 짧은 공유 주소 /s/{id} 를 Cloudflare Pages 가 넘겨주는 입구. 코드와 시험은 server/public/shares.ts 에 둔다.
// 짧은 링크 만들기 스위치(NEXT_PUBLIC_SHORT_LINKS_FROM)와 상관없이 늘 연다. 쿠키는 읽지 않는다.
import type { AccountEnv } from "../../server/account/config";
import { openShare } from "../../server/public/shares";

interface PagesContext {
  request: Request;
  env: AccountEnv;
  waitUntil(promise: Promise<unknown>): void;
}

export function onRequest(context: PagesContext): Promise<Response> {
  return openShare(context.request, context.env, {
    // Workers 의 fetch 는 떼어서 부르면 오류가 나므로 감싸서 넘긴다.
    fetch: (input, init) => fetch(input, init),
    now: () => Date.now(),
    waitUntil: (promise) => context.waitUntil(promise),
  });
}
