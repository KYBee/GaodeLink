# AMap URI Spec

## 1. POI 상세 (모바일)
https://uri.amap.com/poidetail
필수: poiid
옵션: callnative=1, src=gaodelink

예시:
https://uri.amap.com/poidetail?poiid=B0XXXX&callnative=1&src=gaodelink

## 2. POI 상세 (데스크탑)
https://ditu.amap.com/place/{POIID}

## 3. 체인 검색 (전체 지점)
https://uri.amap.com/search?keyword={KEYWORD}&city={CITY}&view=list&callnative=1&src=gaodelink

(공식 URI 문서 기준)

POI 상세 문서: https://lbs.amap.com/api/uri-api/guide/mobile-web/information
