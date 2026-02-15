# Operations Guide

## 새로운 장소 추가 방법

1. AMap에서 정확한 지점 선택
2. POI ID 확보
3. data/shanghai/places.json에 draft로 추가
4. 체인/지점 다수인 경우 `amap_search_keyword` + `amap_search_city(310000)` 추가
5. npm run validate
6. published로 변경 후 PR
7. 자동 배포 확인

## 브랜드 추가 방법
이번 MVP16에서는 사용하지 않음 (빈 배열 유지)
