# 고덕링크(GaodeLink)

고덕지도(AMap) 검색 원클릭 웹 서비스. 중국 지역별 대표 장소를 AMap `/search` 결과로 빠르게 열 수 있습니다.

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

1. 대상 지역의 `data/{region}/place.json`에 `draft` 상태로 추가
2. `region`, `region_code`, `category`, `name_ko`, `name_zh`, `tags`, `amap_search_keyword` 확인
3. 지역 코드 동기화가 필요하면 `npm run sync:region-code -- --dry-run`으로 점검 후 `npm run sync:region-code -- --write` 실행
4. 검색 필드 정규화가 필요하면 `npm run migrate:places -- --dry-run`으로 점검 후 `npm run migrate:places -- --write` 실행
5. `npm run validate`
6. `npm run test:unit`
7. 검증 후 `published`로 변경하고 PR 생성

### AMap 링크 정책

- AMap 링크는 `buildAmapLink()`가 런타임에 생성합니다.
- 보안 체크 회피를 위해 `poidetail` 직행은 사용하지 않고 `https://uri.amap.com/search`만 생성합니다.
- `amap_poiid`는 보존 메타데이터이며 런타임 링크 생성에는 사용하지 않습니다.
- 검색어 우선순위는 `amap_search_keyword` -> `name_zh` -> `name_ko`입니다.
- city 우선순위는 `region_code` -> `amap_search_city` -> 내부 region 매핑입니다.
- 저장된 `amap_uri`는 런타임 검색어가 없을 때만 fallback으로 사용하며, `https://uri.amap.com/search`이고 `keyword`가 있는 경우만 허용합니다.
- 저장된 `amap_uri` fallback도 device별 `callnative`, `view=list`, `src=gaodelink`를 다시 맞추고, 현재 place의 city 정보가 있으면 저장 URI의 city보다 우선합니다.

### 현재 한계

- AMap POI 상세 페이지가 아니라 검색 결과를 엽니다. 따라서 체인 매장이나 동명이점은 사용자가 검색 결과에서 지점을 선택해야 합니다.
- AMap 서버가 `/search` 요청을 `ditu.amap.com/search`로 리다이렉트할 수 있습니다. 애플리케이션은 `ditu.amap.com` 직접 링크를 만들지 않습니다.
- PC 또는 일부 브라우저에서는 AMap 보안 페이지가 노출될 수 있어, 상세 화면의 중국어명/링크 복사 fallback을 함께 제공합니다.

## 검증 / 빌드

```bash
npm run validate
npm run test:unit
npx playwright install chromium
npm run test:e2e
```

Playwright는 정적 운영 빌드에서 PC와 모바일의 상세 버튼, 공유 페이지 수동 버튼, 링크 복사를 확인합니다. 고덕지도에 보내기 직전의 요청 주소를 검사합니다.

선택 점검:

```bash
npm run sync:region-code -- --dry-run
npm run migrate:places -- --dry-run
npm run normalize:places -- --dry-run
npm run audit:city-mapping -- --json /tmp/gaodelink-city-audit.json
npm run patch:amap-links -- --verify-only
```

## Cloudflare Pages 배포

- Build command: `npx next build`
- Output directory: `out`
- Node.js version: `.node-version`의 `22.16.0`

- `main`에 반영한 변경은 Cloudflare Pages 미리보기에서 확인합니다.
- 운영 배포는 `main`에서 `release`로 여는 PR을 병합하면 시작됩니다.

## 배포 후 체크리스트

- `/` : 홈 정상
- `/shanghai` : 진입 정상
- `/shanghai/travel` : 리스트 정상
- `/place/sh-0001` 또는 `/place/shanghai-the-bund` : 상세 정상
- `/go/sh-0001` 또는 `/go/shanghai-the-bund` : 환경 판단 후 검색 링크 이동 정상
- 운영에서 와이탄 상세와 공유 페이지의 지도 버튼을 눌러 첫 요청이 `https://uri.amap.com/search`인지 확인
- `/asdf` : 커스텀 404 노출

## 검색 노출
- 페이지 제목·설명은 `src/lib/seo.ts`, 사이트 주소는 `src/lib/site.ts`에서 관리합니다.
- 빌드하면 `out/sitemap.xml`, `out/robots.txt`가 생성됩니다.
- 자체 도메인을 붙이면 Cloudflare Pages 환경 변수 `NEXT_PUBLIC_SITE_URL`에 그 주소를 넣습니다.

## 주요 라우트

- `/` (홈)
- `/shanghai`
- `/shanghai/[category]`
- `/[region]/place/[slug]` (장소 상세 정식 주소)
- `/place/[slug]` (이전 공유 링크 호환)
- `/sitemap.xml`, `/robots.txt`
- `/go/[slug]` (모바일/데스크탑 분기 리다이렉트)
