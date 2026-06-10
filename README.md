# 고덕링크(GaodeLink)

고덕지도(AMap) 검색 원클릭 웹 서비스. 중국 지역별 대표 장소를 고덕지도 검색 결과로 빠르게 열 수 있습니다.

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

- `data/{region}/region.json`
- `data/{region}/place.json`

### 대표지점 추가 방법

1. 대상 지역의 `data/{region}/place.json`에 `draft`로 추가
2. `amap_search_keyword`와 `region_code`를 확인
3. `npm run validate`
4. `npm run test:unit`
5. `published`로 변경 후 PR

AMap 링크는 `buildAmapLink()`가 런타임에 생성합니다. 보안 체크 회피를 위해 `poidetail` 직행은 사용하지 않고 `/search` URI만 사용합니다.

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
- `/place/sh-0001` 또는 `/place/shanghai-the-bund` : 상세 정상
- `/go/sh-0001` 또는 `/go/shanghai-the-bund` : 환경 판단 후 검색 링크 이동 정상
- `/asdf` : 커스텀 404 노출

## 주요 라우트

- `/` (홈)
- `/shanghai`
- `/shanghai/[category]`
- `/place/[slug]`
- `/go/[slug]` (모바일/데스크탑 분기 리다이렉트)
