import { describe, expect, it } from "vitest";
import { getAllCardNews } from "./cardnews";
import { ALL_PHRASES, PHRASE_GROUPS, bigHanziSize, findPhrase, phraseHanziSize, phrasePath } from "./phrases";

describe("phrases", () => {
  it("has unique ids and every phrase is filled in", () => {
    const ids = ALL_PHRASES.map((phrase) => phrase.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const phrase of ALL_PHRASES) {
      expect(phrase.id, phrase.id).toMatch(/^[a-z0-9-]+$/);
      expect(phrase.ko.trim(), phrase.id).not.toBe("");
      expect(phrase.zh, phrase.id).toMatch(/\p{Script=Han}/u);
      expect(phrase.pinyin.trim(), phrase.id).not.toBe("");
      expect(phrase.read, phrase.id).toMatch(/[가-힣]/);
    }
  });

  it("covers the situations travellers need", () => {
    expect(PHRASE_GROUPS.map((group) => group.label)).toEqual(["기본", "택시", "식당", "쇼핑", "길 찾기", "결제", "숙소", "화장실", "긴급"]);
    for (const group of PHRASE_GROUPS) {
      expect(group.phrases.length, group.id).toBeGreaterThanOrEqual(3);
      expect(group.showTo, group.id).toMatch(/보여 주기$/);
    }
    expect(findPhrase("across-street")?.showTo).toBe("기사님께 보여 주기");
  });

  it("uses the same words as the coriander and spicy card news", () => {
    expect(findPhrase("no-coriander")?.zh).toBe("不要香菜");
    expect(findPhrase("no-coriander")?.read).toBe("부야오 샹차이");
    expect(findPhrase("no-coriander-eat")?.zh).toBe("我不吃香菜");
    expect(findPhrase("not-spicy")?.zh).toBe("不要辣");
    expect(findPhrase("mild-spicy")?.zh).toBe("微辣");
    expect(findPhrase("mild-spicy")?.read).toBe("웨이라");
  });

  it("card news links point at a real phrase", () => {
    for (const item of getAllCardNews()) {
      if (!item.link?.href.startsWith("/phrases")) continue;
      const id = new URL(item.link.href, "https://x.test").searchParams.get("p");
      expect(findPhrase(id), item.slug).toBeDefined();
    }
  });

  it("builds paths and sizes", () => {
    expect(phrasePath()).toBe("/phrases");
    expect(phrasePath("no-coriander")).toBe("/phrases?p=no-coriander");
    expect(findPhrase(null)).toBeUndefined();
    expect(findPhrase("nope")).toBeUndefined();
    expect(bigHanziSize("你好")).toContain("42vw");
    expect(bigHanziSize("不要香菜")).toContain("22vw");
    expect(bigHanziSize("请在马路对面停车")).toContain("9vw");
    expect(phraseHanziSize("请在马路对面停车")).toContain("14vw");
  });
});
