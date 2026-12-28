import { afterEach, describe, expect, it, vi } from "vitest";
import { ANALYTICS_CONSENT_KEY, parseConsent } from "./analyticsConsent";

function fakeWindow({ blocked = false } = {}) {
  const values = new Map<string, string>();
  const listeners: ((event: { key: string | null }) => void)[] = [];
  const localStorage = {
    getItem: (key: string) => {
      if (blocked) throw new DOMException("막힘", "SecurityError");
      return values.get(key) ?? null;
    },
    setItem: (key: string, value: string) => {
      if (blocked) throw new DOMException("막힘", "QuotaExceededError");
      values.set(key, value);
    },
  };
  vi.stubGlobal("window", {
    localStorage,
    addEventListener: (_type: string, listener: (event: { key: string | null }) => void) => listeners.push(listener),
    removeEventListener: (_type: string, listener: (event: { key: string | null }) => void) =>
      listeners.splice(listeners.indexOf(listener), 1),
  });
  return { values, listeners };
}

async function load() {
  vi.resetModules();
  return import("./analyticsConsent");
}

afterEach(() => vi.unstubAllGlobals());

describe("parseConsent", () => {
  it("granted·denied 만 알아보고 나머지는 고르지 않은 것", () => {
    expect(parseConsent(JSON.stringify({ choice: "granted", date: "2027-01-05" }))).toBe("granted");
    expect(parseConsent(JSON.stringify({ choice: "denied", date: "2027-01-05" }))).toBe("denied");
    expect(parseConsent(null)).toBe("unknown");
    expect(parseConsent("")).toBe("unknown");
    expect(parseConsent("granted")).toBe("unknown");
    expect(parseConsent(JSON.stringify({ choice: "yes" }))).toBe("unknown");
    expect(parseConsent("null")).toBe("unknown");
  });
});

describe("readConsent / writeConsent", () => {
  it("고른 값과 한국 날짜를 적고 다시 읽는다", async () => {
    const { values } = fakeWindow();
    const { readConsent, writeConsent } = await load();
    expect(readConsent()).toBe("unknown");
    // 한국 1월 6일 0시 30분(UTC 5일 15시 30분)
    writeConsent("granted", Date.parse("2027-01-05T15:30:00Z"));
    expect(JSON.parse(values.get(ANALYTICS_CONSENT_KEY)!)).toEqual({ choice: "granted", date: "2027-01-06" });
    expect(readConsent()).toBe("granted");
    writeConsent("denied");
    expect(readConsent()).toBe("denied");
  });

  it("저장소가 막혀도 이 화면 안에서는 고른 값을 따른다", async () => {
    fakeWindow({ blocked: true });
    const { readConsent, writeConsent } = await load();
    expect(readConsent()).toBe("unknown");
    expect(() => writeConsent("denied")).not.toThrow();
    expect(readConsent()).toBe("denied");
  });

  it("서버(window 없음)에서는 고르지 않은 것", async () => {
    const { readConsent } = await load();
    expect(readConsent()).toBe("unknown");
  });

  it("바꾸면 구독한 곳과 다른 탭의 storage 알림을 따른다", async () => {
    const { values, listeners } = fakeWindow();
    const { subscribeConsent, writeConsent, readConsent } = await load();
    const onChange = vi.fn();
    const stop = subscribeConsent(onChange);
    writeConsent("granted");
    expect(onChange).toHaveBeenCalledTimes(1);
    // 다른 탭이 거절로 바꿈
    values.set(ANALYTICS_CONSENT_KEY, JSON.stringify({ choice: "denied", date: "2027-01-05" }));
    listeners.forEach((listener) => listener({ key: ANALYTICS_CONSENT_KEY }));
    listeners.forEach((listener) => listener({ key: "gaodelink:theme" }));
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(readConsent()).toBe("denied");
    stop();
    expect(listeners).toHaveLength(0);
    writeConsent("granted");
    expect(onChange).toHaveBeenCalledTimes(2);
  });
});
