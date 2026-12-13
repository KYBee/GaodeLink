import { describe, expect, it } from "vitest";
import { isReviewHost, isReviewKey, isReviewStatus, parseReviewInput, questionAnchor, sha256Hex } from "./review";

describe("review", () => {
  it("미리보기와 로컬에서만 켜진다", () => {
    expect(isReviewHost("preview-blog-all.gaodelink.pages.dev")).toBe(true);
    expect(isReviewHost("localhost")).toBe(true);
    expect(isReviewHost("gaodelink.pages.dev")).toBe(false);
    expect(isReviewHost("gaodelink.com")).toBe(false);
    expect(isReviewHost("evil-gaodelink.pages.dev")).toBe(false);
  });

  it("키는 해시로만 비교한다", async () => {
    expect(await sha256Hex("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(await isReviewKey("wrong")).toBe(false);
    expect(await isReviewKey(null)).toBe(false);
  });

  it("입력을 검사한다", () => {
    expect(parseReviewInput({ slug: "shanghai-xinq-kaoba", anchor: "q5", quote: " 문단 ", body: " 좋아 " })).toEqual({
      slug: "shanghai-xinq-kaoba",
      anchor: "q5",
      quote: "문단",
      body: "좋아",
    });
    expect(parseReviewInput({ slug: "../x", anchor: "b1", body: "a" })).toBeTypeOf("string");
    expect(parseReviewInput({ slug: "a", anchor: "x1", body: "a" })).toBeTypeOf("string");
    expect(parseReviewInput({ slug: "a", anchor: "post", body: "  " })).toBeTypeOf("string");
    expect(parseReviewInput(null)).toBeTypeOf("string");
  });

  it("질문 박스 번호를 읽는다", () => {
    expect(questionAnchor("Q12. 제일 좋았던 메뉴는?")).toBe("q12");
    expect(questionAnchor("그냥 문단")).toBeNull();
    expect(isReviewStatus("done")).toBe(true);
    expect(isReviewStatus("x")).toBe(false);
  });
});
