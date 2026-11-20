# AMap Link Spec

## 1) 링크 생성 원칙
- 링크 유틸 진입점: `buildAmapLink(place, device)`
- `device`: `web` | `mobile`
- 모든 장소는 AMap URI API의 `/search` 링크로 연다.
- `amap_poiid`가 있어도 `/poidetail` 링크를 생성하지 않는다.
- `/poidetail`은 AMap 서버의 `ditu.amap.com/detail` 리다이렉트 후 보안 체크가 재현되어 사용하지 않는다.
- city 파라미터 우선순위:
  1. `place.region_code`
  2. `place.amap_search_city` (legacy)
  3. region 매핑 fallback (`shanghai/beijing/qingdao/yantai/dalian/xian/nanjing/harbin`)
  4. 그래도 없으면 city 생략 + 경고 로그

## 2) 검색 텍스트 생성 규칙
- `base = place.amap_search_keyword ?? place.name_zh ?? place.name_ko`
- `place.amap_search_hint`가 있으면 `base + " " + hint`
- ASCII ampersand(`&`)는 fullwidth ampersand(`＆`)로, ASCII apostrophe(`'`)는 typographic apostrophe(`’`)로 정규화한다.
- 표시용 이름은 가능한 원문을 유지하고, 정규화는 검색 텍스트에만 적용한다.
- 도시명(예: `青岛`, `大连`)을 keyword에 자동으로 덧붙이지 않는다.

## 3) URL 포맷
- Web (PC):
  - `https://uri.amap.com/search?keyword=<ENCODED>&city=<CITY>&view=list&callnative=0&src=gaodelink`
  - 비공식 `ditu.amap.com` 직접 링크를 생성하지 않는다.

- Mobile:
  - `https://uri.amap.com/search?keyword=<ENCODED>&city=<CITY>&view=list&callnative=1&src=gaodelink`

## 4) 예시
- Web 검색:
  - `https://uri.amap.com/search?keyword=%E5%90%8D%E5%88%9B%E4%BC%98%E5%93%81&city=210200&view=list&callnative=0&src=gaodelink`
- Mobile 검색:
  - `https://uri.amap.com/search?keyword=%E5%90%8D%E5%88%9B%E4%BC%98%E5%93%81&city=210200&view=list&callnative=1&src=gaodelink`

## 5) 외부 리다이렉트 주의
- AMap 서버는 `uri.amap.com/search` 요청을 `ditu.amap.com/search`로 302 리다이렉트할 수 있다.
- 애플리케이션은 이 리다이렉트 결과를 직접 만들지 않고, 공식 URI API 진입 URL만 생성한다.
- security check가 재현되는 `ditu.amap.com/detail` 경로를 피하기 위해 `/poidetail`은 사용하지 않는다.
