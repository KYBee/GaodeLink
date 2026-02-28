# AMap Link Spec

## 1) 링크 생성 원칙
- 링크 유틸 진입점: `buildAmapLink(place, device)`
- `device`: `web` | `mobile`
- `travel` + `amap_poiid`가 있으면 POI 직행, 그 외는 검색
- city 파라미터 우선순위:
  1. `place.region_code`
  2. `place.amap_search_city` (legacy)
  3. region 매핑 fallback (`shanghai/beijing/qingdao/yantai/dalian/xian/nanjing/harbin`)
  4. 그래도 없으면 city 생략 + 경고 로그

## 2) 검색 텍스트 생성 규칙
- `base = place.amap_search_keyword ?? place.name_zh ?? place.name_ko`
- `place.amap_search_hint`가 있으면 `base + " " + hint`
- 도시명(예: `青岛`, `大连`)을 keyword/query에 자동으로 덧붙이지 않는다.

## 3) URL 포맷
- Travel + POIID
  - Mobile: `https://uri.amap.com/poidetail?poiid=<POIID>&callnative=1&src=gaodelink`
  - Web: `https://ditu.amap.com/detail/<POIID>`

- Travel(no POIID) / Food / Mart / Shopping(legacy)
- Web (PC):
  - `https://ditu.amap.com/search?query=<ENCODED>&city=<CITY>#search`
  - `callnative`, `innersrc`, `view` 파라미터를 넣지 않는다.

- Mobile:
  - `https://uri.amap.com/search?keyword=<ENCODED>&city=<CITY>&view=list&callnative=1&src=gaodelink`

## 4) 예시
- Web 검색:
  - `https://ditu.amap.com/search?query=%E5%90%8D%E5%88%9B%E4%BC%98%E5%93%81&city=210200#search`
- Mobile 검색:
  - `https://uri.amap.com/search?keyword=%E5%90%8D%E5%88%9B%E4%BC%98%E5%93%81&city=210200&view=list&callnative=1&src=gaodelink`
- Web POI 직행:
  - `https://ditu.amap.com/detail/B0FFTEST01`
- Mobile POI 직행:
  - `https://uri.amap.com/poidetail?poiid=B0FFTEST01&callnative=1&src=gaodelink`
