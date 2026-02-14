# AMap URI Spec

## 1. POI 상세
https://uri.amap.com/poidetail
필수: poiid
옵션: callnative=1, src=gaodelink

예시:
https://uri.amap.com/poidetail?poiid=B0XXXX&callnative=1&src=gaodelink

## 2. 검색(브랜드 더보기)
https://uri.amap.com/search
필수: keyword
옵션: city=310000, view=list, callnative=1

예시:
https://uri.amap.com/search?keyword=小杨生煎&city=310000&view=list&callnative=1&src=gaodelink

(공식 URI 문서 기준)

POI 상세 문서: https://lbs.amap.com/api/uri-api/guide/mobile-web/information
검색 문서: https://lbs.amap.com/api/uri-api/guide/search/search