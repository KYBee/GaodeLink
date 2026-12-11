# Roadmap Checklist

## Done
- [x] Next.js(App Router) + TypeScript + Tailwind 초기 세팅
- [x] 정적 export 설정 (`next.config.ts`)
- [x] Cloudflare Pages 빌드 설정 가이드 작성
- [x] 다지역 라우팅 구성 (`/[region]`, `/place`, `/go`)
- [x] 샘플/운영 데이터 구조 통합 (`place.json`, `region.json`)
- [x] 핵심 컴포넌트 구현 (PlaceCard, CategoryTabs, SearchBar, CopyButton)
- [x] AMap 링크 유틸 함수 구현
- [x] city 매핑 점검/동기화 스크립트 추가 (`sync_region_code`, `audit_city_mapping`, `fix_city_mapping`)
- [x] 기본 UI 적용 및 카테고리/상세 화면 구성
- [x] 체인 검색 링크(/go 분기) 반영
- [x] AMap 링크 정책 search-only 정리

- [x] CI 검증 단계 정리 (PR에서 validate, 단위 테스트, 빌드 포함 e2e)
- [x] 검색 노출 기반 (페이지별 메타데이터, canonical, sitemap.xml, robots.txt, 구조화 데이터)
- [x] 장소 상세 화면 한 벌로 통합, 정식 주소 `/{region}/place/{slug}`
- [x] 홈 사용법 안내, 전체 도시 통합 검색, 공통 상단 이동
- [x] 잘린 `short_desc` 22건 재작성

## Next
- [ ] 구글 서치 콘솔·네이버 서치어드바이저 사이트 등록 (소유 확인은 직접)
- [ ] 자체 도메인 연결 후 `NEXT_PUBLIC_SITE_URL` 설정
- [ ] 블로그(`/blog`) 골격과 첫 글
- [ ] 코스 페이지 (장소 묶음)
- [ ] 장소 사진
- [ ] 추가 지역 확장 (region.json + place.json 동기화 포함)
- [ ] 데이터 품질 리포트 자동화 (정기 audit)
