# 고덕링크(GaodeLink) MVP - 상하이

고덕지도(AMap) 원클릭 큐레이션 웹. 카테고리에서 대표 지점을 고르면 POI 상세로 바로 이동하고, 브랜드가 연결된 경우 상하이 전체 지점을 바로 확인할 수 있습니다.

## 로컬 실행

```bash
npm install
npm run dev
```

## 데이터 구조

- `data/shanghai/places.json`
- `data/shanghai/brands.json`
- `data/shanghai/sources.json`

### 대표지점 추가 방법

1. AMap에서 정확한 지점 선택
2. POI ID 확보
3. `data/shanghai/places.json`에 `draft`로 추가
4. `npm run validate`
5. `published`로 변경 후 PR

### 브랜드 추가 방법

1. `data/shanghai/brands.json`에 브랜드 추가
2. 대표지점에 `brand_id` 연결

## 검증 / 빌드

```bash
npm run validate
npm run build
```

## Cloudflare Pages 설정

- Framework: Next.js (Static Export)
- Build command: `npx next build`
- Output directory: `out`

## 주요 라우트

- `/` → 기본 지역으로 리다이렉트 (static `_redirects` 사용)
- `/{region}`
- `/{region}/{category}`
- `/{region}/place/[slug]`
