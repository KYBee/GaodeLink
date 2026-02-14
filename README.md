# 고덕링크(GaodeLink)

고덕지도(AMap) POI 상세 원클릭 웹 서비스. 상하이 POI를 고덕지도로 빠르게 열 수 있습니다.

## 로컬 실행

```bash
npm install
npm run dev
```

## 로컬 프리뷰 (정적 export)

```bash
npm install
npm run build
npm run preview
```

브라우저에서 `http://localhost:3000` 또는 `serve`가 출력한 주소로 접속해 확인합니다.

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

## Cloudflare Pages 배포

- Build command: `npx next build`
- Output directory: `out`

배포 흐름:
- GitHub에 push
- Cloudflare Pages가 빌드 및 배포 자동 실행

## 배포 후 체크리스트

- `/` : 홈 정상
- `/shanghai` : 진입 정상
- `/shanghai/travel` : 리스트 정상
- `/place/the-bund` : 상세 정상
- `/go/the-bund` : 환경 판단 후 이동 시도 정상(PC는 ditu / 모바일은 uri)
- `/asdf` : 커스텀 404 노출

## 주요 라우트

- `/` (홈)
- `/shanghai`
- `/shanghai/[category]`
- `/place/[slug]`
- `/go/[slug]` (모바일/데스크탑 분기 리다이렉트)
