# 03.DATA_MODEL

## 1) 파일 구조
- 지역 메타: `data/{region}/region.json`
- 대표 지점 데이터: `data/{region}/place.json`
- 각 `place.json`은 `place` 객체 배열(JSON Array)이다.
- 기존 `places.json`은 마이그레이션 대상으로 보고 `place.json`으로 통일한다.

`region.json` 최소 스키마:
- `region`: string (예: `dalian`)
- `amap_citycode`: string (Amap city/adcode, 예: `210200`)

권장 필드:
- `name_ko`: string
- `name_zh`: string

## 2) Place Item 스키마

필수/핵심 필드:
- `id`: string
- `slug`: string
- `region`: string (예: `shanghai`, `beijing`)
- `region_code`: string (권장, `region.json.amap_citycode`를 동기화해 채움. city source of truth)
- `category`: `travel | food | mart`
- `name_ko`: string
- `name_zh`: string
- `tags`: string[]
- `status`: `draft | published`

Amap 관련 필드:
- `amap_poiid`: string (travel에서 권장, food/mart에서는 선택)
- `amap_search_keyword`: string (food/mart에서 권장, 사실상 필수)
- `region_code`: string (권장, 사실상 필수 / city 파라미터 source of truth)
- `amap_search_city`: string (레거시 fallback 필드)
- `amap_search_hint?`: string (선택 / 체인 매장 지점 힌트. 예: `南京西路818广场店`)
- `is_chain?`: boolean (선택 / 체인 여부)
- `amap_uri`: string (저장되어 있을 수 있으나 UI는 `buildAmapLink`로 생성한 URL을 사용)

예시:
```json
{
  "id": "sh-0001",
  "slug": "shanghai-the-bund",
  "region": "shanghai",
  "region_code": "310000",
  "category": "travel",
  "name_ko": "와이탄(번드)",
  "name_zh": "外滩",
  "tags": ["야경", "산책", "필수"],
  "status": "published",
  "amap_search_keyword": "外滩",
  "amap_search_city": "310000",
  "amap_poiid": "B00155FXB3",
  "amap_uri": "https://uri.amap.com/search?keyword=%E5%A4%96%E6%BB%A9&city=310000&view=list&callnative=1&src=gaodelink"
}
```

## 3) Amap 링크 정책
- 링크는 `buildAmapLink(place, device)`로 생성한다. (`device`: `web | mobile`)
- 정책은 POI 직행 + 검색 혼합 전략이다.
  - `travel` + `amap_poiid` 존재:
    - Mobile: `https://uri.amap.com/poidetail?poiid=<POIID>&callnative=1&src=gaodelink`
    - Web: `https://uri.amap.com/poidetail?poiid=<POIID>&callnative=0&src=gaodelink`
  - `travel` + `amap_poiid` 없음: 검색 fallback
  - `food` / `mart` / 레거시 `shopping`: 검색 링크
- city 우선순위:
  1. `place.region_code`
  2. `place.amap_search_city` (legacy)
  3. region 매핑 fallback (`shanghai/beijing/qingdao/yantai/dalian/xian/nanjing/harbin`)
  4. 없으면 city 생략 + 경고 로그
- base keyword 우선순위:
  1. `amap_search_keyword`
  2. `name_zh`
  3. `name_ko`
- `amap_search_hint`가 있으면 최종 텍스트는 `<base> <hint>`로 결합한다.
- ASCII ampersand(`&`)는 fullwidth ampersand(`＆`)로, ASCII apostrophe(`'`)는 typographic apostrophe(`’`)로 정규화한다.
- 도시명(예: `青岛`, `大连`)을 keyword에 자동 덧붙이는 로직은 금지한다.
- UI에서는 저장된 `amap_uri`를 직접 신뢰하지 않고, fallback으로 사용할 때도 `https://uri.amap.com/search|poidetail`만 허용한다.
- Web(PC):
  - 검색 fallback/food/mart: `https://uri.amap.com/search?keyword=<ENCODED>&city=<CITY>&view=list&callnative=0&src=gaodelink`
  - 비공식 `ditu.amap.com` 직접 링크 금지
- Mobile:
  - 검색: `https://uri.amap.com/search?keyword=<ENCODED>&city=<CITY>&view=list&callnative=1&src=gaodelink`
  - POI 직행: `https://uri.amap.com/poidetail?poiid=<POIID>&callnative=1&src=gaodelink`

## 4) Category 표준
- 허용 enum: `travel | food | mart`
- 마이그레이션 규칙:
  - `shopping` -> `mart`로 변환
  - 그 외 알 수 없는 category는 자동으로 `status="draft"` 처리하고 로그에 남긴다.

## 5) 운영 원칙
- 데이터 추가/수정은 레포 소유자만 수행한다.
- 데이터 변경 후 region/city 동기화 스크립트를 실행한다.
  - 점검: `node scripts/sync_region_code.mjs --dry-run`
  - 반영: `node scripts/sync_region_code.mjs --write`
- 필요 시 링크 마이그레이션 스크립트를 실행한다.
  - 점검: `node scripts/migrate_places_links.mjs --dry-run`
  - 반영: `node scripts/migrate_places_links.mjs --write`
  - travel `amap_uri`를 poidetail로 재작성하려면: `--rewrite-amap-uri-for-travel`
- `sync_region_code`는 다음을 수행한다.
  - `data/*/region.json` 생성/갱신
  - `data/*/place.json`의 `region_code` 추가/동기화
  - `place.region`과 디렉토리 불일치 항목을 경고로 리포트(자동 수정 없음)
- 필요 시 CI에서 정규화/검증을 실행해 일관성을 유지한다.
