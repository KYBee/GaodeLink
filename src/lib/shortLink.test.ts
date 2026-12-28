import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const ORIGIN = "https://gaodelink.pages.dev";
const LIST = { name: " 대련  여행 ", keys: ["dalian/xi-ding", "shanghai/shanghai-the-bund", "dalian/xi-ding"] };
const ID = "7k3m9q2xw4";

/** 새 탭 하나. 모듈을 새로 불러 이 탭에서 만든 링크 기억을 비운다. */
async function openTab(fetch: ReturnType<typeof vi.fn>, switchOn = "2000-01-01") {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_SHORT_LINKS_FROM", switchOn);
  vi.stubGlobal("fetch", fetch);
  return import("./shortLink");
}

const answer = (status: number, body: unknown = {}) =>
  vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));

beforeEach(() => {
  vi.useRealTimers();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("짧은 링크 만들기", () => {
  it("200 { id } 이면 /s/{id} 주소를 돌려주고, 다듬은 이름·장소를 쿠키 없이 보낸다", async () => {
    const fetch = answer(200, { id: ID });
    const { makeShortLink } = await openTab(fetch);
    expect(await makeShortLink(LIST, ORIGIN)).toBe(`${ORIGIN}/s/${ID}`);
    expect(fetch).toHaveBeenCalledTimes(1);
    const [path, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(path).toBe("/api/public/share");
    expect(init.method).toBe("POST");
    expect(init.credentials).toBe("omit");
    expect(JSON.parse(String(init.body))).toEqual({
      name: "대련 여행",
      keys: ["dalian/xi-ding", "shanghai/shanghai-the-bund"],
    });
  });

  it.each([404, 429, 503, 400, 500])("%i 이면 null(긴 링크로)", async (status) => {
    const { makeShortLink } = await openTab(answer(status, { error: "x" }));
    expect(await makeShortLink(LIST, ORIGIN)).toBeNull();
  });

  it("200 이어도 ID 모양이 틀리면 쓰지 않는다", async () => {
    for (const id of ["../list", "ABCDEFGHJK", 12345, ""]) {
      const { makeShortLink } = await openTab(answer(200, { id }));
      expect(await makeShortLink(LIST, ORIGIN)).toBeNull();
    }
  });

  it("네트워크 오류면 null", async () => {
    const { makeShortLink } = await openTab(vi.fn(async () => Promise.reject(new TypeError("offline"))));
    expect(await makeShortLink(LIST, ORIGIN)).toBeNull();
  });

  it("1.5초 안에 답이 없으면 끊고 null", async () => {
    vi.useFakeTimers();
    let aborted = false;
    const fetch = vi.fn(
      (_path: string, init: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener("abort", () => {
            aborted = true;
            reject(new DOMException("늦음", "AbortError"));
          });
        })
    );
    const { makeShortLink, SHORT_LINK_WAIT_MS } = await openTab(fetch);
    expect(SHORT_LINK_WAIT_MS).toBe(1500);
    const result = makeShortLink(LIST, ORIGIN);
    await vi.advanceTimersByTimeAsync(1499);
    expect(aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(await result).toBeNull();
    expect(aborted).toBe(true);
  });

  it("같은 탭, 같은 리스트는 기억한 ID를 기다리지 않고 쓴다", async () => {
    const fetch = answer(200, { id: ID });
    const { makeShortLink, knownShortLink } = await openTab(fetch);
    expect(knownShortLink(LIST, ORIGIN)).toBeNull();
    await makeShortLink(LIST, ORIGIN);
    // 이름의 빈칸·같은 장소 두 번은 다듬으면 같은 리스트다.
    const same = { name: "대련 여행", keys: ["dalian/xi-ding", "shanghai/shanghai-the-bund"] };
    expect(knownShortLink(same, ORIGIN)).toBe(`${ORIGIN}/s/${ID}`);
    expect(await makeShortLink(same, ORIGIN)).toBe(`${ORIGIN}/s/${ID}`);
    expect(fetch).toHaveBeenCalledTimes(1);

    // 이름이나 장소가 다르면 새로 부탁한다.
    await makeShortLink({ ...same, name: "상해" }, ORIGIN);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("기다리는 사이 다시 눌러도 요청은 하나다", async () => {
    const fetch = answer(200, { id: ID });
    const { makeShortLink } = await openTab(fetch);
    const [a, b] = await Promise.all([makeShortLink(LIST, ORIGIN), makeShortLink(LIST, ORIGIN)]);
    expect(a).toBe(b);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("실패는 기억하지 않아 다음에 누르면 다시 부탁한다", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response("{}", { status: 503 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: ID }), { status: 200 }));
    const { makeShortLink } = await openTab(fetch);
    expect(await makeShortLink(LIST, ORIGIN)).toBeNull();
    expect(await makeShortLink(LIST, ORIGIN)).toBe(`${ORIGIN}/s/${ID}`);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it.each(["", "2099-01-01", "잘못된 값"])("스위치가 꺼져 있으면(%s) 요청을 보내지 않는다", async (value) => {
    const fetch = answer(200, { id: ID });
    const { makeShortLink, canMakeShortLink } = await openTab(fetch, value);
    expect(canMakeShortLink(LIST)).toBe(false);
    expect(await makeShortLink(LIST, ORIGIN)).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("보낼 장소가 없으면 요청을 보내지 않는다", async () => {
    const fetch = answer(200, { id: ID });
    const { makeShortLink } = await openTab(fetch);
    expect(await makeShortLink({ name: "빈 리스트", keys: ["잘못된 키"] }, ORIGIN)).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });
});
