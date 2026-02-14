# 고덕링크(GaodeLink)

고덕지도(AMap) POI 상세 원클릭 웹 서비스. 상하이 POI를 고덕지도로 빠르게 열 수 있습니다.

## 로컬 실행

```bash
npm install
npm run dev
```

## 데이터 구조

- `data/shanghai/places.json`
- `data/shanghai/brands.json` (현재는 빈 배열 사용)

### 대표지점 추가 방법

1. AMap에서 정확한 지점 선택
2. POI ID 확보
3. `data/shanghai/places.json`에 `draft`로 추가
4. `npm run validate`
5. `published`로 변경 후 PR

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

- `/` (홈)
- `/shanghai`
- `/shanghai/[category]`
- `/place/[slug]`
- `/go/[slug]` (모바일/데스크탑 분기 리다이렉트)
