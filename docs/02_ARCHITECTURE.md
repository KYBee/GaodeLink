# Architecture

## 1. 구조 개요

GitHub(JSON DB: data/{region}/region.json + place.json)
        ↓
Cloudflare Pages Build
        ↓
Static Next.js Export (out/)
        ↓
Cloudflare CDN

## 2. 기술 스택
- Next.js (Static Export)
- TypeScript
- TailwindCSS
- GitHub Actions (검증)
- Cloudflare Pages (호스팅)

## 3. 왜 DB가 없는가?
- 운영 비용 0원
- Git이 곧 데이터베이스
- 데이터 변경 = PR

## 4. 리다이렉트 전략
- /go/[slug]에서 환경 판단
  - 모바일/터치: `uri.amap.com/search`
  - 데스크탑: `ditu.amap.com/search`
- 모든 케이스는 검색 링크 기반(POI detail 링크 미사용)

## 5. 라우팅 규칙 (MVP16)
- / (홈)
- /[region]
- /[region]/[category]
- /[region]/place/[slug]
- /place/[slug] (id 또는 slug 입력 지원)
- /go/[slug] (id 또는 slug 입력 지원)
- /shanghai/* 는 하위 호환 alias 유지
