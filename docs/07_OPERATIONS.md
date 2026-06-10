# Operations Guide

## 새로운 장소 추가 방법

1. 대상 지역 디렉토리 확인: `data/{region}/`
2. `data/{region}/place.json`에 `draft` 항목 추가
3. `id`는 전역 유일값으로 작성 (권장: 지역 prefix 포함)
4. 필요 시 `amap_search_keyword`, `amap_search_hint` 입력
5. `node scripts/sync_region_code.mjs --write` 실행
6. `npm run validate` 실행
7. `npm run test:unit` 실행
8. `published`로 전환 후 PR 생성
9. 배포 빌드(`npx next build`) 확인

## AMap 링크 운영 정책
- 런타임 링크는 `buildAmapLink()`로 생성한다.
- 모든 장소는 `uri.amap.com/search` 링크로 연다.
- `poidetail`은 security check가 재현되어 사용하지 않는다.
- `amap_poiid`는 보존 메타데이터로 유지하되 링크 생성에는 사용하지 않는다.
- 표시용 이름은 원문을 유지하고, 검색어 안전화는 `amap_search_keyword`와 런타임 검색 텍스트 생성 단계에서 처리한다.

## 운영 스크립트
- region/city 동기화:
  - `node scripts/sync_region_code.mjs --dry-run`
  - `node scripts/sync_region_code.mjs --write`
- 링크/카테고리 마이그레이션:
  - `node scripts/migrate_places_links.mjs --dry-run`
  - `node scripts/migrate_places_links.mjs --write`
- city 매핑 전수 점검:
  - `node scripts/audit_city_mapping.mjs --json audit-report.json`
- city 필드 자동 교정:
  - `node scripts/fix_city_mapping.mjs --dry-run`
  - `node scripts/fix_city_mapping.mjs --write`
- 데이터 검증:
  - `npm run validate`
