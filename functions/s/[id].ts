// 짧은 공유 주소. 코드와 시험은 server/share 에 둔다.
import type { AccountEnv } from "../../server/account/config";
import { openShare } from "../../server/share/shares";

interface PagesContext {
  request: Request;
  env: AccountEnv;
  waitUntil(promise: Promise<unknown>): void;
}

export function onRequest(context: PagesContext): Promise<Response> {
  return openShare(context.request, context.env, {
    fetch: (input, init) => fetch(input, init),
    now: () => Date.now(),
    waitUntil: (promise) => context.waitUntil(promise),
  });
}
