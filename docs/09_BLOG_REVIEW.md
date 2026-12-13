# 블로그 미리보기 리뷰 의견

KYBee가 미리보기 배포에서 블로그 글을 읽으면서 문단·사진·질문 박스마다 의견을 바로 남기는 기능이다.
의견은 Cloudflare D1에 저장되고, 글 쓰는 작업(Claude 스레드)은 API나 스크립트로 읽어서 반영한다.

## 어디서 켜지나

- 브랜치 미리보기(`https://<브랜치>.gaodelink.pages.dev`)와 로컬에서만. 운영 주소(`gaodelink.pages.dev`)에서는 화면도 API도 꺼져 있다.
- 리뷰 키가 맞아야 보인다. 글 주소 뒤에 `?review=<키>`를 붙여 한 번 열면 그 브라우저에 키가 저장되어 이후엔 키 없이 열어도 된다.
- 키는 저장소에 두지 않는다. `src/lib/review.ts`의 `REVIEW_KEY_SHA256`(키의 SHA-256)만 둔다. 키는 프로젝트 메모리에 있다.
  키를 바꾸려면 새 키의 SHA-256으로 이 값을 바꾼다: `node -e 'console.log(require("crypto").createHash("sha256").update(process.argv[1]).digest("hex"))' <새 키>`

## 화면

- 문단·제목·사진 아래 `💬 의견`, 노란 질문 박스(`Q5.`) 아래 `✏️ 답하기`.
- 글 맨 아래 `글 전체 의견`.
- 남긴 의견마다 `반영 완료`(done 표시)와 `지우기`.

## 위치(anchor)

| anchor | 뜻 |
| --- | --- |
| `post` | 글 전체 |
| `q5` | 질문 박스 Q5 |
| `b12` | 본문 12번째 덩어리(문단·제목·목록·사진 순서). 글이 고쳐지면 번호가 밀리니 `quote`(그 문단 앞부분)로 찾는다 |

## 읽기 (Claude 스레드용)

```bash
export GAODELINK_REVIEW_KEY=<키>
node scripts/review-comments.mjs                 # 모든 글의 남은 의견
node scripts/review-comments.mjs shanghai-xinq-kaoba
node scripts/review-comments.mjs --all --json    # 반영 완료 포함, JSON
node scripts/review-comments.mjs --done 3 5      # 반영한 의견 표시
```

다른 미리보기 주소를 쓰려면 `GAODELINK_REVIEW_URL=https://<브랜치>.gaodelink.pages.dev`.
의견은 D1 하나에 모이므로 어느 미리보기 주소로 읽어도 같다(같은 Preview 바인딩일 때).

API: `GET /api/review?slug=&status=open|done`, `POST {slug, anchor, quote, body}`, `PATCH {id, status}`, `DELETE ?id=`.
모두 `x-review-key` 헤더(또는 `?key=`)가 필요하다.

클라우드 컨테이너에서 `*.gaodelink.pages.dev`가 막혀 있으면 환경 네트워크 허용 목록에 `*.gaodelink.pages.dev`를 넣거나, Mac mini에서 실행한다.

## Cloudflare 설정 (한 번)

1. Storage & databases → D1 → Create database, 이름 `gaodelink`.
2. Workers & Pages → gaodelink → Settings → Bindings → Add → D1 database, 변수 이름 `DB`, 데이터베이스 `gaodelink`, 환경 Preview.
3. 표(`review_comments`)는 첫 요청 때 `CREATE TABLE IF NOT EXISTS`로 만들어진다.

나중에 카카오 로그인, 글·장소 추천수도 같은 D1에 표를 더해서 키운다. 그때 Production 바인딩도 추가한다.

## 로컬 확인

```bash
npm run build
npx wrangler pages dev out --d1 DB=gaodelink   # 또는 임시 wrangler.toml에 d1_databases 지정
# http://localhost:8788/blog/<slug>?review=<키>
```
