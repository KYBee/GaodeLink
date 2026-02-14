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
- [ ] 실제 데이터 추가 및 화면 노출 확인
- [ ] 디자인 수정 (타이포, 여백, 카드/컬러)
- [ ] 배포 진행 (Cloudflare Pages)
- [ ] 지역 확장 (추가 도시 + data/{region})
