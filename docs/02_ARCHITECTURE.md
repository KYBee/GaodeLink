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

## 4. 확장 가능성
- Workers로 /go 리다이렉트 추가 가능
- AMap API 연동으로 브랜드 sync 가능

## 5. 라우팅 규칙
- /{region}
- /{region}/{category}
- /{region}/place/{slug}
- / → 기본 지역으로 리다이렉트
