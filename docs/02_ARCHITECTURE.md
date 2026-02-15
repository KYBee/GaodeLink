# Architecture

## 1. 구조 개요

GitHub(JSON DB)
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
  - 체인(검색 키워드 있음): AMap 검색 링크로 이동
  - 비체인: 모바일/터치 = uri.amap.com, 데스크탑 = ditu.amap.com

## 5. 라우팅 규칙 (MVP16)
- / (홈)
- /shanghai
- /shanghai/{category}
- /place/{slug}
- /go/{slug}
