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
  - 모바일: `uri.amap.com` + `callnative=1`
  - 데스크탑: `uri.amap.com` + `callnative=0`
- 공식 URI API의 `/search`만 생성한다.
- `poidetail`은 AMap 서버의 `ditu.amap.com/detail` 리다이렉트 후 보안 체크가 재현되어 사용하지 않는다.
- AMap 서버가 `/search` 요청을 내부적으로 `ditu.amap.com/search`로 리다이렉트할 수 있지만, 애플리케이션은 `ditu.amap.com` 직접 링크를 생성하지 않는다.

## 5. 라우팅 규칙 (MVP16)
- / (홈)
- /[region]
- /[region]/[category]
- /[region]/place/[slug]
- /place/[slug] (id 또는 slug 입력 지원)
- /go/[slug] (id 또는 slug 입력 지원)
- /shanghai/* 는 하위 호환 alias 유지
