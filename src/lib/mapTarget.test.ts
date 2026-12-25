import { describe, expect, it, vi } from "vitest";
import { resolveAmapKeyword } from "./amap";
import { getMapTarget } from "./mapTarget";

vi.mock("server-only", () => ({}));

const { publishedPlaces } = await import("./data");

function placeById(id: string) {
  const place = publishedPlaces.find((item) => item.id === id);
  if (!place) throw new Error(`missing place ${id}`);
  return place;
}

function openedKeyword(id: string) {
  return resolveAmapKeyword(getMapTarget(placeById(id)).place);
}

describe("getMapTarget", () => {
  it("searches a brand card by the brand, without a branch", () => {
    expect(placeById("sh-0103").name_zh).toBe("喜茶");
    expect(openedKeyword("sh-0103")).toBe("喜茶");
    expect(openedKeyword("sh-0102")).toBe("霸王茶姬");
    expect(getMapTarget(placeById("sh-0102")).isChain).toBe(true);
  });

  it("opens a branch card at that branch and does not call it a chain", () => {
    expect(openedKeyword("sh-0101")).toBe("很久以前羊肉串 南京西路818广场店");
    expect(openedKeyword("hrb-0122")).toBe("东方饺子王 中央大街店");
    expect(openedKeyword("hrb-0128")).toBe("张亮麻辣烫 金爵万象店");
    expect(openedKeyword("qd-0101")).toBe("炉鱼 青岛万象城店");
    expect(openedKeyword("qd-0104")).toBe("外婆家 青岛万象城店");
    for (const id of ["sh-0101", "sh-0106", "sh-0108", "sh-0202", "hrb-0101", "hrb-0128", "qd-0101", "qd-0104", "dln-0028", "ctu-0018", "bj-0112"]) {
      expect(getMapTarget(placeById(id)), id).toMatchObject({ isChain: false, label: "지도 열기" });
    }
  });

  // 카드뉴스에 적은 검색어와 장소 카드가 같은 곳을 찾는다.
  it("uses the search words the card news shows", () => {
    expect(openedKeyword("dln-0028")).toBe("喜鼎 星海湾壹号店");
    expect(openedKeyword("hrb-0106")).toBe("张包铺 道外店");
    expect(openedKeyword("dln-0023")).toBe("长兴里小吃街");
    expect(openedKeyword("sh-0108")).toBe("味香斋 豫园店");
  });

  // 블로그 글에 적은 고덕지도 검색어와 장소 카드가 같은 곳을 찾는다.
  it("uses the search words the blog posts recommend", () => {
    expect(openedKeyword("sh-0104")).toBe("夜上海 新天地");
    expect(openedKeyword("sh-0106")).toBe("外婆家 静安大悦城店");
    expect(openedKeyword("sh-0114")).toBe("新Q烤吧 斜土路");
    expect(openedKeyword("dln-0038")).toBe("卢布里 星海广场");
    expect(openedKeyword("bj-0112")).toBe("方砖厂69号炸酱面 颐和园");
  });

  it("still labels chains and single places differently", () => {
    expect(getMapTarget(placeById("sh-0103"))).toMatchObject({ isChain: true, label: "지도에서 지점 선택" });
    expect(getMapTarget(placeById("dln-0037"))).toMatchObject({ isChain: true, label: "지도에서 지점 선택" });
    expect(getMapTarget(placeById("sh-0001"))).toMatchObject({ isChain: false, label: "지도 열기" });
  });

  it("falls back to the Chinese name when no keyword is stored", () => {
    const heytea = { ...placeById("dln-0039"), amap_search_keyword: undefined };
    expect(resolveAmapKeyword(getMapTarget(heytea).place)).toBe("喜茶");
  });
});

describe("stored search words", () => {
  it("have no Korean letters mixed into Chinese names or keywords", () => {
    const mixed = publishedPlaces.filter((place) =>
      /[가-힣ㄱ-ㅎㅏ-ㅣ]/.test(`${place.name_zh} ${place.amap_search_keyword ?? ""}`)
    );
    expect(mixed.map((place) => place.id)).toEqual([]);
  });

  // 검색어에 도시 이름을 띄어 붙이면 엉뚱한 결과가 나온다(amap.ts 의 2026-12-12 실기기 확인).
  it("do not add the city name to a chain in Qingdao", () => {
    const withCity = publishedPlaces.filter(
      (place) =>
        place.region === "qingdao" &&
        getMapTarget(place).isChain &&
        (place.amap_search_keyword ?? "").split(" ").includes("青岛")
    );
    expect(withCity.map((place) => place.id)).toEqual([]);
  });
});
