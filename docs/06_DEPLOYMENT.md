# Deployment Guide

1. Cloudflare Pages 생성
2. GitHub repo 연결
3. Framework: Next.js (Static Export)
4. Build command: npx next build
5. Output directory: out
6. Node.js version: `.node-version`의 `22.16.0`

## next.config.ts
export default {
  output: 'export'
}

## 로그인 서버 (`/api/*`)
- Pages가 배포할 때 `functions/`를 함께 올린다. 빌드 명령과 출력 폴더는 바꾸지 않는다.
- `wrangler` 설정 파일을 넣지 않는다. 넣으면 화면에서 정한 빌드 설정까지 그 파일이 기준이 된다.
- D1 연결과 환경 변수는 Cloudflare 화면에서 Preview와 Production에 따로 넣고, 넣은 뒤 다시 배포한다. 목록은 `docs/11_ACCOUNT_DESIGN.md` 3장, 순서는 12장.
- 표는 D1 화면의 Console에서 `server/account/schema/`의 SQL을 번호 순서대로 실행해 만든다. 배포해도 저절로 실행되지 않는다.
- 켜고 끄기: `NEXT_PUBLIC_ACCOUNT_PROVIDERS`가 없으면 꺼짐, `kakao`면 켜짐, `paused`면 새 로그인만 멈춤. 공개한 뒤에는 지우지 말고 `paused`로 바꾼다.
- 로그인 없는 공유, 방문·공유 숫자, 짧은 링크, 구글 애널리틱스, 새 처리방침은 날짜 스위치로 따로 켠다. 설정값, 표 `0002`, 켜는 순서는 `docs/12_SHARE_AND_COUNTS.md`.
- 비밀 값은 저장소, PR, 채팅에 적지 않는다.
