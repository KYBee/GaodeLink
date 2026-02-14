# Roadmap Checklist

## Done
- [x] Next.js(App Router) + TypeScript + Tailwind 초기 세팅
- [x] 정적 export 설정 (`next.config.ts`)
- [x] Cloudflare Pages 빌드 설정 가이드 작성
- [x] 다지역 라우팅 구조 도입 (`/{region}`, `/{region}/{category}`, `/{region}/place/{slug}`)
- [x] 상하이 라우트 호환 유지 (`/shanghai/...`)
- [x] 샘플 데이터 추가 (places 12+, brands 3+, sources 5+)
- [x] 핵심 컴포넌트 구현 (PlaceCard, CategoryTabs, SearchBar, CopyButton)
- [x] AMap 링크 유틸 함수 구현
- [x] 데이터 검증 스크립트 추가 (`npm run validate`)
- [x] 기본 UI 적용 및 카테고리/상세 화면 구성

## Next
- [ ] 지역 추가 확장 (예: 베이징/광저우 등) + data/{region} 구조 확장
- [ ] 지역 선택 홈 개선 (다지역 확장 UX)
- [ ] places/brands/sources 데이터 품질 정리 및 실제 POI ID 교체
- [ ] 다국어 표시 정책 정리 (ko/zh 우선순위)
- [ ] SEO 메타/오픈그래프 정리
- [ ] 에러/빈 상태 UX 정리
- [ ] 배포 파이프라인 확정 (Cloudflare Pages + GitHub Actions)
- [ ] 콘텐츠 운영 정책 업데이트(검수/승인 플로우)
- [ ] 성능 체크 (Lighthouse, 번들 분석)
- [ ] 디자인 디테일 개선 (타이포/여백/카드 시스템)
