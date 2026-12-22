# 로그인과 책갈피 저장 설계

> 상태: 설계만 있고 코드는 없다. 2026-12-22에 카카오, 구글, Cloudflare 공식 문서와 맞춰 보고 썼다.
> 코드를 쓰는 사람은 1~10장만 보면 된다. 11장은 처리방침 초안, 12~14장은 운영자가 직접 할 일과 정할 것이다.

## 1. 한눈에 보기

| 항목 | 정한 것 |
|---|---|
| 목적 | "내 리스트"가 폰을 바꿔도 안 없어지고 여러 기기에서 같게 보인다. 로그인하지 않아도 담기와 지도 열기는 그대로 된다. 리스트를 공유하는 링크를 만들 때만 로그인을 받는다(4.9) |
| 로그인 | 카카오, 구글. 둘 다 OpenID Connect 인가 코드 방식이고 서버에서 처리한다. SDK는 쓰지 않는다 |
| 서버 | 지금 쓰는 Cloudflare Pages에 `functions/`를 더한다. 사이트는 지금처럼 정적으로 내보낸다 |
| 저장소 | D1 표 세 개: 회원, 로그인 상태, 리스트 |
| 저장하는 것 | 제공사 회원번호, 리스트 이름, 담은 장소, 시각 몇 개. 이름·이메일·사진·카카오/구글 토큰은 저장하지 않는다 |
| 공개 전 | 환경 변수 하나가 비어 있으면 화면에 안 보이고 로그인도 시작되지 않는다 |
| 순서 | 카카오를 먼저 만들고 구글을 붙인다. 구글 공개에는 직접 가진 도메인이 필요하다 |

이번에 하지 않는 것: 리스트 여러 개, 저장되는 공유 링크, 카카오 계정과 구글 계정 합치기, 관리자 화면, 알림.

### 로드맵에 적힌 것과 달라진 점

- **카카오는 정보 없이도 된다.** 개인정보 동의항목 없이 `scope=openid`만 요청해도 회원번호가 오는 걸 카카오 담당자가 데브톡에서 확인해 줬다(2026-08-18). 비즈 앱 전환도 필요 없다.
- **구글 공개에는 도메인이 꼭 필요하다.** 로드맵은 이름과 로고 표시에만 필요하다고 봤다. 구글 정책은 공개 앱의 홈, 처리방침, 돌아올 주소가 모두 소유를 확인한 도메인이어야 하고, 공용 서비스 도메인이면 자기 도메인을 연결하라고 한다. `pages.dev`는 공용 도메인이다.
- **구글 문서는 `openid`만 요청하는 경우를 적지 않는다.** `profile`이나 `email`을 함께 넣으라고 한다. 4.4의 순서로 정한다.
- **지운 데이터가 7일 동안 복구될 수 있다.** D1의 복구 기능(Time Travel)은 항상 켜져 있고 무료 요금제에서 7일을 보관한다. 처리방침에 적어야 한다.
- **카카오 버튼 문구는 "카카오 로그인"이다.** 디자인 가이드에 적힌 문구는 "카카오 로그인"과 줄임형 "로그인"뿐이다.

## 2. 구조

```
브라우저 (정적 페이지, localStorage)
   │  /api/* 만
   ▼
functions/api/[[path]].ts      ← 얇은 입구 하나
   ▼
server/account/*.ts            ← 실제 코드와 시험
   ▼
D1 (바인딩 이름 DB)     카카오 / 구글 (서버끼리 HTTPS)
```

- `functions/`에는 입구 파일 하나만 둔다. 이 폴더의 파일은 그대로 주소가 되므로 시험 파일이나 도우미를 넣지 않는다.
- `server/account/`는 웹 표준(`Request`, `Response`, `fetch`, `crypto.subtle`)만 쓴다. D1은 아래처럼 필요한 만큼만 타입을 직접 적어 새 패키지를 넣지 않는다.
- 서버는 `src/lib/mylist.ts`의 `normalizeKeys`, `normalizeListName`을 상대 경로로 가져다 쓴다. 규칙이 한 벌이어야 기기와 서버가 어긋나지 않는다. 이 두 함수는 `window`를 쓰지 않는다.
- 정적 페이지는 함수를 거치지 않는다. `public/_routes.json`을 `{"version":1,"include":["/api/*"],"exclude":[]}`로 넣어 못 박는다. 하루 요청 한도를 다 써도 사이트는 그대로 열린다.
- `_headers`는 함수 응답에 적용되지 않는다. 응답 머리말은 코드에서 붙인다.

```ts
export interface Statement {
  bind(...values: unknown[]): Statement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results: T[] }>;
  run(): Promise<unknown>;
}
export interface Db {
  prepare(sql: string): Statement;
  batch(statements: Statement[]): Promise<unknown[]>;
}
```

### `wrangler` 설정 파일을 넣지 않는다

Pages에서 이 파일은 설정의 기준이 되어 같은 항목을 화면에서 고칠 수 없게 된다. 지금 빌드 설정은 모두 화면에 있어서, 파일을 넣는 순간 실서비스 설정까지 바뀔 위험이 있다. 비밀 값은 어차피 화면에서 넣는다. 대신 화면에 넣을 값을 3장 표에 전부 적어 둔다. 예약 실행처럼 화면에서 못 하는 것이 필요해지면 그때 다시 정한다.

### 무료 한도

함수 요청 하루 10만 건(Workers와 합산), D1 읽기 하루 500만 줄, 쓰기 하루 10만 줄, 데이터베이스 하나에 500MB. 매일 UTC 0시(한국 9시)에 다시 채워진다. D1 한도를 넘으면 그날은 저장만 안 되고 기기 리스트는 계속 된다.

## 3. 환경 변수와 바인딩

Cloudflare 화면의 Preview와 Production에 **따로** 넣는다. 바꾼 뒤에는 다시 배포해야 적용된다.

| 이름 | 종류 | Preview 값 | Production 값 |
|---|---|---|---|
| `DB` | D1 바인딩 | `gaodelink-account-preview` | `gaodelink-account` |
| `NEXT_PUBLIC_ACCOUNT_PROVIDERS` | 일반 | `kakao` → 나중에 `kakao,google` | 공개 전까지 **없음** |
| `NEXT_PUBLIC_SAVE_REQUIRES_LOGIN` | 일반 | **없음**. 시험할 때만 `1` | **없음**. 담기에도 로그인을 받을 때 `1`(4.9) |
| `APP_ORIGIN` | 일반 | `https://main.gaodelink.pages.dev` | 실서비스 주소 |
| `ACCOUNT_SECRET` | 비밀 | 무작위 32바이트 | 다른 무작위 32바이트 |
| `KAKAO_APP_ID` | 일반 | 시험 앱 | 실제 앱 |
| `KAKAO_REST_API_KEY` | 일반 | 시험 앱 | 실제 앱 |
| `KAKAO_CLIENT_SECRET` | 비밀 | 시험 앱 | 실제 앱 |
| `KAKAO_ADMIN_KEY` | 비밀 | 시험 앱 | 실제 앱 |
| `GOOGLE_CLIENT_ID` | 일반 | 시험 프로젝트 | 실제 프로젝트 |
| `GOOGLE_CLIENT_SECRET` | 비밀 | 시험 프로젝트 | 실제 프로젝트 |
| `NEXT_PUBLIC_OPERATOR_NAME` | 일반 | `시험` | 처리방침에 보일 운영자 이름 |
| `NEXT_PUBLIC_PRIVACY_CONTACT` | 일반 | `시험` | 처리방침에 보일 연락처 |

- `NEXT_PUBLIC_`으로 시작하는 값은 브라우저 코드에 그대로 박힌다. 비밀 값에 이 이름을 절대 붙이지 않는다.
- 저장소가 공개라서 운영자 이름과 연락처도 코드가 아니라 여기에 둔다. 사이트에는 공개되는 값이다.
- Preview 값은 `main`뿐 아니라 모든 PR 미리보기가 함께 쓴다. 미리보기 주소는 누구나 열 수 있으니 Preview에는 시험 데이터만 둔다.
- 카카오와 구글 콘솔의 허용 IP 칸은 비워 둔다. 함수가 나가는 IP가 일정하지 않다.

### 켜고 끄기

`NEXT_PUBLIC_ACCOUNT_PROVIDERS`를 쉼표로 나눠 `kakao`, `google`만 받는다. `paused` 한 단어는 따로 다룬다. 모르는 값은 버린다.

| 상태 | 화면 | 서버 |
|---|---|---|
| 비어 있음(공개 전) | 로그인 칸을 그리지 않고 계정 요청도 보내지 않는다. 공유는 로그인 없이 된다 | 로그인 시작과 가입은 404 |
| `kakao` | 카카오 버튼만 | 카카오만 시작됨 |
| `paused`(공개한 뒤 멈출 때) | 로그인 버튼 대신 "지금은 로그인을 쉬고 있어요". 이미 로그인한 사람은 저장, 로그아웃, 탈퇴가 그대로 됨. 공유는 누구나 로그인 없이 됨 | 로그인 시작과 가입만 404 |
| `DB`나 `APP_ORIGIN`이 없음 | | `/api/*` 전체가 404 |

공개한 뒤에는 값을 비우지 말고 `paused`로 바꾼다. 이미 가입한 사람이 탈퇴할 길을 막으면 안 된다. 카카오 연결 해제 알림은 어떤 값이어도 `DB`만 있으면 동작한다.

## 4. 로그인

### 4.1 주소 목록

| 메서드와 주소 | 하는 일 | 성공 |
|---|---|---|
| `GET /api/auth/{kakao\|google}/start` | 로그인 시작. `?switch=1`이면 다른 계정 고르기 | 302 제공사로 |
| `GET /api/auth/{kakao\|google}/callback` | 제공사에서 돌아옴 | 302 `/list?login=ok` 또는 `new` |
| `POST /api/auth/signup` | 처음 온 사람 가입 `{"age14":true}` | 200 `{"ok":true}` |
| `POST /api/auth/signup/cancel` | 가입 안 함 | 200 `{"ok":true}` |
| `POST /api/auth/logout` | 이 기기의 로그인 상태 지움 | 200 `{"ok":true}` |
| `GET /api/me` | 나와 내 리스트 | 200, 아래 참고 |
| `PUT /api/list` | 리스트 저장 | 200 `{"version":4}` |
| `POST /api/account/delete` | 탈퇴 `{"confirm":"delete"}` | 200 `{"ok":true}` |
| `POST /api/webhooks/kakao/unlink` | 카카오가 보내는 연결 해제 알림 | 200 |

```jsonc
// GET /api/me  로그인 안 함
{ "user": null }
// 로그인함
{ "user": { "id": "무작위 UUID", "provider": "kakao" },
  "list": { "name": "대련 3박 4일", "keys": ["dalian/xi-ding"], "version": 3 } }
```

실패는 `{"error":"코드"}`로 답한다. 400 `bad_request`, 401 `signed_out`, 403 `bad_origin`, 404 `not_found`, 409 `conflict`(지금 `list`를 함께 보냄), 413 `too_large`, 429 `too_many_writes`, 502 `provider_failed`.

요청 주소의 출처가 `APP_ORIGIN`과 다르면 `start` 말고는 모두 404다. PR 미리보기나 배포마다 생기는 옛 주소에서 데이터를 만지지 못하게 한다.

모든 응답에 `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`를 붙인다.

### 4.2 시작

1. 요청 주소의 출처가 `APP_ORIGIN`과 다르면 `APP_ORIGIN/list`로 보낸다. 배포마다 생기는 다른 주소에서는 로그인하지 않는다.
2. `state`, `nonce`, PKCE `verifier`를 각각 무작위 32바이트(base64url 43자)로 만든다.
3. 쿠키 `__Host-gl_oauth`에 제공사, 세 값, 만료 시각을 담는다. 10분, `Secure; HttpOnly; SameSite=Lax; Path=/`. 제공사에서 돌아오는 요청에 실려야 해서 `Strict`는 안 된다.
4. 아래 주소로 302 보낸다.

| | 카카오 | 구글 |
|---|---|---|
| 인가 | `https://kauth.kakao.com/oauth/authorize` | `https://accounts.google.com/o/oauth2/v2/auth` |
| 토큰 | `https://kauth.kakao.com/oauth/token` | `https://oauth2.googleapis.com/token` |
| `scope` | `openid` | 4.4 |
| `iss` | `https://kauth.kakao.com` | `https://accounts.google.com` 또는 `accounts.google.com` |
| `aud` | REST API 키 | 클라이언트 ID |
| 다른 계정 | `prompt=login` | `prompt=select_account` |

공통 값: `response_type=code`, `client_id`, `redirect_uri=APP_ORIGIN/api/auth/{제공사}/callback`, `state`, `nonce`, `code_challenge`(verifier의 SHA-256), `code_challenge_method=S256`. 구글에 `access_type=offline`을 넣지 않는다. 오래 쓰는 토큰이 필요 없다.

PKCE는 두 회사 모두 공개 설정 문서(`openid-configuration`)에 S256 지원으로 나오지만, 안내 문서의 요청 표에는 없다. 클라이언트 시크릿과 `state`가 이미 있으니, 미리보기에서 PKCE 때문에 막히면 빼고 이 문서에 적는다.

### 4.3 돌아옴

1. 쿠키를 읽고 바로 지운다. 쿠키가 없거나 만료됐거나 제공사가 다르거나 `state`가 다르면 `/list?login=expired`.
2. `error=access_denied`면 `/list?login=cancel`. 다른 `error`면 `/list?login=error`.
3. `code`를 토큰 주소로 한 번만 보낸다. 본문은 `application/x-www-form-urlencoded`이고 `grant_type=authorization_code`, `client_id`, `client_secret`, `redirect_uri`, `code`, `code_verifier`를 넣는다. 5초 안에 답이 없거나 실패하면 `/list?login=error`. **같은 `code`로 다시 시도하지 않는다.** 한 번 쓰면 끝나는 값이다.
4. `id_token`의 가운데 조각을 읽어 `iss`, `aud`, `exp`(지금보다 뒤), `nonce`를 확인하고 `sub`를 꺼낸다. `sub`는 1~255자 글자여야 한다. 하나라도 틀리면 `/list?login=error`.
5. 받은 토큰은 여기서 모두 버린다. 저장하지도, 기록에 남기지도 않는다.
6. `(제공사, sub)`인 회원이 있으면 로그인 상태를 만들고 `/list?login=ok`. 없으면 **아직 아무것도 저장하지 않고** 가입 쿠키를 만들어 `/list?login=new`.

서명 검사를 따로 하지 않는 이유: `id_token`을 브라우저를 거치지 않고 토큰 주소에서 HTTPS와 시크릿으로 직접 받는다. 구글 문서도 이 경우 토큰이 구글에서 왔다고 믿어도 된다고 한다. 앞으로 브라우저가 보낸 `id_token`을 받게 된다면 반드시 서명까지 확인해야 한다.

화면은 `login` 값을 읽어 안내를 띄운 뒤 주소에서 지운다.

| 값 | 문구 |
|---|---|
| `ok` | 로그인했어요. |
| `new` | 가입 확인 칸을 연다(4.5) |
| `cancel` | 로그인을 취소했어요. |
| `expired` | 로그인 시간이 지났거나 다른 브라우저로 돌아왔어요. 다시 눌러 주세요. |
| `error` | 지금은 로그인이 안 돼요. 리스트는 이 기기에 그대로 있어요. |

로그인 전에 무엇을 하던 중이었는지는 서버로 넘기지 않고 기기에 적어 둔다(4.9). 서버가 돌려보내는 곳이 늘 `/list`라서 엉뚱한 곳으로 보내는 구멍이 생기지 않는다.

### 4.4 구글 `scope`

1. 미리보기에서 `openid`만 넣어 본다. 로그인이 되고 `sub`가 오면 그대로 쓴다.
2. 구글이 거절하면 `openid profile`로 바꾼다. 이때는 이름과 사진 주소가 `id_token`에 실려 오므로, `sub`만 꺼내고 나머지는 버린다. 처리방침 초안의 `[구글 profile을 쓸 때만]` 문장을 살린다.
3. 이메일은 어느 경우에도 요청하지 않는다(13장 1번에서 바꾸면 달라진다).

값은 `server/account/providers.ts`의 상수 하나로 둔다.

### 4.5 가입 확인

처음 온 사람은 저장하기 전에 한 번 확인한다.

- 가입 쿠키 `__Host-gl_signup` = `base64url(JSON{제공사, sub, 만료})` + `.` + `HMAC-SHA256(ACCOUNT_SECRET, "signup.v1." + 앞부분)`. 10분. 서명이 있어야 남의 `sub`를 지어내지 못한다.
- 화면: "처음 오셨네요. 리스트를 계정에 저장할까요?" 아래에 체크 칸 하나 **만 14세 이상이에요**, 처리방침 링크, `가입하고 저장하기`, `안 할래요`.
- 체크 칸은 비워 둔 채로 보여 준다. 체크해야 버튼이 눌린다. 서버도 `age14 === true`가 아니면 400으로 막는다.
- `가입하고 저장하기`: 쿠키 서명과 만료를 확인하고 회원, 빈 리스트, 로그인 상태를 `batch` 하나로 만든다. 두 번 눌러도 회원은 하나만 생긴다(5장 SQL).
- `안 할래요`: 쿠키를 지운다. 카카오라면 연결 끊기도 부른다. 실패해도 저장한 것이 없으니 화면은 그대로 닫는다.

### 4.6 로그인 상태

- 무작위 32바이트를 쿠키 `__Host-gl_session`에 둔다. `Secure; HttpOnly; SameSite=Lax; Path=/`, 90일. 스크립트가 읽을 수 없다.
- D1에는 그 값의 SHA-256만 둔다. 데이터베이스가 새어도 로그인에 쓸 수 없다.
- 남은 날이 60일보다 적을 때 쓰면 다시 90일로 늘리고 쿠키도 새로 보낸다.
- `last_seen_at`은 하루에 한 번만 고친다.
- 로그인할 때마다 새 값을 만든다. 로그아웃은 그 기기의 줄만 지운다.

### 4.7 앱 안의 브라우저

구글은 앱에 들어 있는 브라우저의 로그인을 `disallowed_useragent`로 막는다. User-Agent에 `Instagram`, `FBAN`, `FBAV`, `KAKAOTALK`, `NAVER(inapp`, `Line/`, `; wv)`가 있으면 구글 버튼 자리에 "구글 로그인은 크롬이나 사파리에서 열어야 돼요"와 주소 복사 버튼을 둔다. 복사하는 주소에는 담은 리스트를 넣는다(4.9). 그 밖에는 두 버튼을 같은 크기로 나란히 둔다. 구글 규정이 다른 로그인과 비슷한 크기를 요구한다.

카카오는 카카오톡 앱으로 넘어갔다가 다른 브라우저로 돌아올 수 있다. 그러면 쿠키가 없어 `expired`가 뜬다. 공개 전에 9.3의 폰 확인을 꼭 한다.

### 4.8 버튼 모양

- 카카오: 배경 `#FEE500`, 말풍선 심볼 `#000000`, 글자 `#000000` 85%, 모서리 12px, 문구 "카카오 로그인". 심볼은 콘솔의 [도구] > [리소스 다운로드]에서 받은 것을 쓴다.
- 구글: 밝은 화면 배경 `#FFFFFF`, 테두리 `#747775` 1px, 글자 `#1F1F1F`. 어두운 화면 배경 `#131314`, 테두리 `#8E918F`, 글자 `#E3E3E3`. 표준 색 G 로고, 문구 "Google로 로그인".

### 4.9 언제 로그인을 받나

운영자가 2026-12-22에 정한 규칙이다.

| 하는 일 | 로그인 |
|---|---|
| 장소 보기, 지도 열기, 리스트에서 빼기 | 필요 없음. 앞으로도 바꾸지 않는다 |
| 담기, 묶음 모두 담기, 받은 리스트 모두 담기 | 필요 없음. 설정 하나로 바꿀 수 있다 |
| 내 리스트를 링크로 공유하기, PC의 "폰으로 보내기" QR | **필요함** |
| 받은 링크 열어 보기 | 필요 없음. 앞으로도 바꾸지 않는다 |

QR도 같은 공유 주소를 담고 있어서 링크와 똑같이 다룬다. 로그인하면 폰에서도 같은 리스트가 보이므로 QR을 쓸 일 자체가 줄어든다.

**시작하는 때.** 이 규칙은 로그인이 공개된 환경에서만 켜진다. `NEXT_PUBLIC_ACCOUNT_PROVIDERS`가 비어 있거나 `paused`면 PR #64가 만든 공유가 그대로 된다. 로그인을 할 수 없는데 공유까지 막히는 일이 없어야 한다.

```ts
// src/lib/account.ts
export type GatedAction = "share" | "save";

export function needsLogin(
  action: GatedAction,
  state: { providers: string[]; saveRequiresLogin: boolean; hasAccount: boolean }
): boolean {
  if (state.providers.length === 0 || state.hasAccount) return false;
  return action === "share" || state.saveRequiresLogin;
}
```

- `paused`일 때 `providers`는 빈 배열이다. `saveRequiresLogin`은 `NEXT_PUBLIC_SAVE_REQUIRES_LOGIN === "1"`이다.
- `hasAccount`는 기기에 `gaodelink:account:v1`이 있는지로 본다. 서버에 묻지 않는다. 폰의 공유창은 버튼을 누른 바로 그때 열어야 하고, 신호가 약한 곳에서도 담기와 공유가 되어야 한다. 로그인이 만료됐어도 기록이 있으면 통과시키고, 다시 로그인하라는 안내는 6.4가 맡는다.
- 공유 확인은 `MyListClient`의 공유 버튼과 QR 버튼 앞 한 곳, 담기 확인은 `useMyList`의 `toggle`(담을 때만)과 `addMany` 한 곳에 둔다. 담기 버튼은 모두 이 함수를 지나므로 화면마다 따로 넣지 않는다.
- 공유 주소는 장소 이름을 이어 붙인 것이라 손으로도 만들 수 있다. 이 규칙은 가입을 권하는 장치이지 보안 장치가 아니다. 서버에서 따로 막지 않는다.

**누르면 보이는 것.** 로그인하지 않은 사람이 공유를 누르면 그 자리에서 안내를 연다.

> **링크를 만들려면 로그인해 주세요**
> 담아 둔 5곳은 그대로 있고, 로그인하면 계정에도 저장돼요. 링크를 받은 사람은 로그인 없이 볼 수 있어요.
> [카카오 로그인] [Google로 로그인] 다음에 할게요

#### 공유하려던 리스트를 잃지 않게

담은 장소는 이미 기기에 있으므로 로그인하러 다녀와도 남는다. 무엇을 하려던 중이었는지만 따로 적어 둔다.

1. 로그인 버튼을 누르기 직전에 `localStorage`의 `gaodelink:login-return`에 `{"then":"share","keys":[…],"name":"…","at":시각}`을 쓴다. 새 탭으로 돌아와도 읽히도록 `sessionStorage`를 쓰지 않는다. 쓴 지 30분이 지났으면 무시하고 지운다.
2. 돌아온 `/list`가 가입 확인(처음이면)과 리스트 맞추기(6.4)를 마친 뒤 이 기록을 읽고 지운다.
3. "이제 링크를 보낼 수 있어요" 칸을 연다. 공유창은 사람이 눌러야 열리므로 저절로 열지 않는다.
   - 합친 리스트가 아까와 같으면 `링크로 공유` 하나만 둔다.
   - 계정에 있던 장소가 더해져 달라졌으면 `아까 고른 5곳 보내기`를 앞에, `지금 리스트 23곳 보내기`를 뒤에 둔다. 예전에 담은 곳까지 모르고 보내는 일을 막는다. 앞의 것은 적어 둔 `keys`와 `name`으로 주소를 만든다.
4. 로그인을 취소하거나 `안 할래요`를 누르면 기록만 지운다. 리스트는 그대로다.
5. 리스트 맞추기가 실패해도 공유는 된다. 주소는 기기에 있는 값으로 만든다.

다른 경우도 같은 기록을 쓴다.

| `then` | 언제 | 돌아온 뒤 |
|---|---|---|
| `share` | 위와 같음 | 위와 같음 |
| `view` | 받은 리스트를 보다가 로그인 | 적어 둔 `keys`와 `name`으로 받은 리스트를 다시 보여 준다 |
| `save` | 담기에 로그인을 받기로 바꾼 뒤, 담으려다가 로그인 | `keys`를 담고 "담았어요"와 `보던 곳으로 돌아가기`를 보인다. 돌아갈 주소 `back`은 `/`로 시작하고 `//`나 `/\`로 시작하지 않을 때만 쓴다 |

읽은 `keys`와 `name`은 `normalizeKeys`, `normalizeListName`을 거친다.

**인스타그램 앱 안에서.** 인스타그램 화면은 크롬이나 사파리와 저장 공간이 다르다.

- 카카오 로그인이 인스타그램 화면 안에서 끝나면 위의 순서가 그대로 된다.
- 카카오톡 앱을 거쳐 크롬이나 사파리로 돌아오면 로그인 쿠키도 리스트도 거기에 없다. `expired` 안내에 "처음에 열었던 앱으로 돌아가면 담아 둔 리스트가 그대로 있어요"를 덧붙인다. 인스타그램 쪽의 리스트와 기록은 지우지 않는다.
- 그래도 로그인이 안 되는 사람을 위해 안내 아래에 `크롬이나 사파리에서 이어서 하기`를 둔다. 담은 장소와 이름이 든 `/list?p=…&n=…` 주소를 복사해 준다. 다른 브라우저에 붙이면 받은 리스트로 열리고, `모두 담기`를 누른 뒤 거기서 로그인하고 공유한다. 앱 안의 브라우저에서 리스트를 잃지 않게 하려는 단 하나의 예외다. 구글 안내의 주소 복사(4.7)도 이 주소를 쓴다.

**예전 링크.** 로그인이 생기기 전에 만든 `/list?p=…`와 `/list?p=…&n=…`는 형식이 그대로라 계속 열린다. 받은 사람에게 로그인을 묻지 않고, 언제 만든 링크인지 따지지 않는다. 새로 만드는 링크도 같은 형식이다.

#### 나중에 담기에도 로그인을 받으려면

`NEXT_PUBLIC_SAVE_REQUIRES_LOGIN`을 `1`로 넣고 다시 배포한다. 코드는 고치지 않는다. 되돌리려면 값을 지우고 다시 배포한다. 공개할 때는 **넣지 않는다.**

켰을 때 이미 담아 둔 사람은 아무것도 잃지 않는다.

- 기기에 있는 리스트는 지우지 않는다. 보기, 지도 열기, 빼기는 로그인 없이 계속 된다. 새로 담을 때만 로그인을 묻는다.
- `/list`에 "담아 둔 5곳은 그대로 있어요. 로그인하면 계정으로 옮겨져요"를 보인다.
- 로그인하면 6.3의 "처음 로그인"과 똑같이 계정 리스트에 더해진다. 100곳을 넘으면 6.5를 따른다.
- 받은 링크는 그대로 열린다. `모두 담기`를 누를 때 로그인을 묻는다.

켜기 전에 확인할 것: 인스타그램 앱 안에서 카카오 로그인이 끝까지 되는지(9.3). 안 되면 인스타그램에서 온 사람은 하나도 담지 못한다.

## 5. 데이터베이스

파일은 `server/account/schema/0001_account.sql`에 둔다. 아래 SQL은 SQLite(Node 22 내장)에서 만들기, 겹친 가입, 저장 충돌, 하루 제한, 탈퇴 시 함께 지워짐을 돌려 확인했다. D1에서는 아직 돌리지 않았다.

```sql
CREATE TABLE IF NOT EXISTS users (
  id               TEXT PRIMARY KEY,
  provider         TEXT NOT NULL CHECK (provider IN ('kakao', 'google')),
  provider_user_id TEXT NOT NULL CHECK (length(provider_user_id) BETWEEN 1 AND 255),
  created_at       INTEGER NOT NULL,
  last_seen_at     INTEGER NOT NULL,
  age14_at         INTEGER NOT NULL,
  policy_version   TEXT NOT NULL,
  UNIQUE (provider, provider_user_id)
);
CREATE INDEX IF NOT EXISTS users_last_seen ON users (last_seen_at);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions (user_id);
CREATE INDEX IF NOT EXISTS sessions_expires ON sessions (expires_at);

CREATE TABLE IF NOT EXISTS lists (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL UNIQUE REFERENCES users (id) ON DELETE CASCADE,
  name        TEXT NOT NULL DEFAULT '' CHECK (length(name) <= 30),
  place_keys  TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(place_keys) AND length(place_keys) <= 20000),
  version     INTEGER NOT NULL DEFAULT 0,
  updated_at  INTEGER NOT NULL,
  write_day   TEXT NOT NULL DEFAULT '',
  write_count INTEGER NOT NULL DEFAULT 0
);
```

- 시각은 모두 밀리초 정수(UTC)다. `users.id`와 `lists.id`는 `crypto.randomUUID()`다.
- 담은 장소를 한 줄에 하나씩 두지 않고 순서가 있는 JSON 하나로 둔다. 100곳을 저장해도 쓰기가 한 줄이고, 순서와 `version`이 함께 바뀐다. 누가 무엇을 담았는지 통계로 쓰지 않으니 줄로 나눌 이유가 없다.
- `user_id`의 `UNIQUE`가 "한 사람에 리스트 하나"를 지킨다. 나중에 여러 개를 두려면 새 표로 옮겨야 한다.
- 표를 고칠 때는 `0002_….sql`처럼 새 파일을 더하고, 예전 코드가 계속 돌 수 있게 칸을 더하기만 한다. 배포를 되돌려도 데이터베이스는 되돌아가지 않는다.

가입(한 `batch`, 이미 있으면 그 회원을 쓴다):

```sql
INSERT INTO users (id, provider, provider_user_id, created_at, last_seen_at, age14_at, policy_version)
VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (provider, provider_user_id) DO NOTHING;

INSERT INTO lists (id, user_id, updated_at)
SELECT ?, id, ? FROM users WHERE provider = ? AND provider_user_id = ?
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO sessions (token_hash, user_id, created_at, expires_at)
SELECT ?, id, ?, ? FROM users WHERE provider = ? AND provider_user_id = ?;
```

리스트 저장(한 줄도 안 바뀌면 다시 읽어 `version`이 다르면 409, 같으면 429):

```sql
UPDATE lists
SET name = ?1, place_keys = ?2, version = version + 1, updated_at = ?3,
    write_count = CASE WHEN write_day = ?4 THEN write_count + 1 ELSE 1 END,
    write_day = ?4
WHERE user_id = ?5 AND version = ?6
  AND NOT (write_day = ?4 AND write_count >= ?7)
RETURNING version;
```

`?4`는 UTC 날짜(`2026-12-22`), `?7`은 300이다. 한 사람이 하루 쓰기 한도를 다 써 버리지 못하게 한다.

## 6. 기기 리스트와 계정 리스트 맞추기

### 6.1 원칙

- 화면은 지금처럼 항상 기기의 리스트를 읽고 쓴다. 신호가 없어도 담기와 빼기가 된다.
- 서버는 뒤에서 맞춘다. 맞추기에 실패해도 기기 리스트는 건드리지 않는다.
- 로그인한 적 없는 방문자의 브라우저는 `/api`를 부르지 않는다.

### 6.2 기기에 두는 것

| 저장 이름 | 내용 |
|---|---|
| `gaodelink:mylist:v1` | 담은 장소. 지금 그대로 |
| `gaodelink:mylist:name:v1` | 리스트 이름. PR #64에서 생김 |
| `gaodelink:login-return` | 새로 만듦. 로그인하러 가기 전에 하던 일. 30분(4.9) |
| `gaodelink:account:v1` | 새로 만듦. `{"owner":"회원 id","provider":"kakao","version":3,"base":{"name":"","keys":[]}}` |

`base`는 마지막으로 서버와 같았던 모습이다. 이것이 있어야 "이 기기에서 뺀 것"과 "다른 기기에서 새로 담은 것"을 구분한다.

### 6.3 합치는 규칙

```ts
/** base: 마지막으로 같았던 목록, local: 이 기기, remote: 서버 */
export function mergeKeys(base: string[], local: string[], remote: string[]): string[] {
  const inBase = new Set(base);
  const inLocal = new Set(local);
  const inRemote = new Set(remote);
  const kept = remote.filter((key) => !(inBase.has(key) && !inLocal.has(key)));
  const added = local.filter((key) => !inBase.has(key) && !inRemote.has(key));
  return [...kept, ...added];
}

/** base 가 null 이면 이 기기에서 처음 맞추는 것이다. 계정에 이미 있는 이름을 덮지 않는다. */
export function mergeName(base: string | null, local: string, remote: string): string {
  if (base === null) return remote || local;
  return local !== base ? local : remote;
}
```

| 상황 | 결과 |
|---|---|
| 처음 로그인(`base` 없음) | 둘을 더한다. 서버 순서가 먼저, 이 기기에만 있던 것이 뒤 |
| 이 기기에서 뺌 | 서버에서도 빠진다 |
| 다른 기기에서 뺌 | 이 기기에서도 빠진다 |
| 양쪽에서 다르게 담음 | 둘 다 남는다 |
| 한쪽은 빼고 한쪽은 같은 곳을 담음 | 나중에 맞춘 쪽을 따른다 |
| 이름을 이 기기에서 바꿈 | 이 기기 이름 |
| 이름을 양쪽에서 바꿈 | 나중에 맞춘 쪽 |
| 처음 로그인 | 서버 이름. 서버에 이름이 없으면 이 기기 이름 |

`mergeKeys`는 두 기기가 멋대로 담고 빼고 끊기는 상황 2만 가지를 만들어, 끝에 두 기기가 같아지고 아무도 빼지 않은 새 장소가 사라지지 않는 것을 확인했다.

### 6.4 맞추는 순서

1. `GET /api/me`. `user`가 없으면 멈춘다. `gaodelink:account:v1`이 있었다면 "다시 로그인하면 이어서 저장돼요"를 `/list`에만 보인다. 기기 리스트와 `base`는 그대로 둔다.
2. `owner`가 지금 회원과 다르면 6.6으로 간다.
3. 이 기기 값을 읽어 `sent`로 기억하고, `base`와 서버 값으로 합친다.
4. 합친 곳이 100곳을 넘으면 6.5로 간다.
5. 합친 것이 서버와 다르면 `PUT /api/list {"name","keys","version"}`. 409면 답에 온 최신 리스트로 3번부터 다시 한다. 세 번 안에 안 되면 다음 기회로 미룬다.
6. 답을 기다리는 사이 이 기기에서 바뀐 것을 살린다. `mergeKeys(sent, 지금 기기 값, 저장된 값)`을 기기에 쓴다. 이름도 같다.
7. `base`와 `version`을 **저장된 값**으로 바꾼다. 기기 값이 그 사이 달라졌다면 다시 3번으로 간다.

- 언제: 페이지를 열 때, 화면으로 돌아올 때, 리스트가 바뀌고 2초 뒤. 이름은 글자마다 저장되므로 2초를 기다려 묶는다.
- 탭이 여러 개면 `navigator.locks`로 하나만 돌린다. 없는 브라우저에서는 그냥 돌린다. 겹쳐도 409로 다시 합쳐진다.
- 실패하면 바로 되풀이하지 않는다. 다음에 페이지를 열거나 돌아올 때 다시 한다.
- 서버는 받은 `keys`를 `normalizeKeys`에 넣은 결과와 똑같을 때만 받는다. 이름은 `normalizeListName`을 거쳐 저장한다. 본문은 20KB까지다. 장소가 실제로 있는지는 보지 않는다. 화면이 모르는 장소를 이미 걸러 준다.
- 둘째 묶음의 "겹친 장소 합치기"가 옛 장소 이름을 새 이름으로 바꾸는 표를 `normalizeKeys`에 넣으면 서버와 `base`에도 저절로 적용된다. 그 작업은 이 함수 밖에서 하지 않는다.

처음 합쳐졌을 때 "이 기기에 있던 3곳을 계정에 더했어요"를 한 번 보인다. 더한 것이 없으면 보이지 않는다.

### 6.5 100곳을 넘을 때

아무것도 버리지 않고 멈춘다. 양쪽 리스트를 그대로 두고 `/list`에 "합치면 112곳이에요. 100곳까지 저장할 수 있어서 아직 계정에 못 올렸어요"를 보인다. 이 기기에서 몇 곳을 빼면 저절로 다시 맞춘다. `계정 리스트만 쓰기`도 함께 두고, 누르면 이 기기에만 있던 곳이 사라진다고 한 번 묻는다.

### 6.6 다른 계정으로 로그인했을 때

기기 리스트가 비어 있으면 묻지 않고 지금 계정 것을 받는다. 비어 있지 않으면 저절로 합치지 않고 "이 기기에 다른 계정에서 쓰던 리스트가 있어요"라고 묻는다.

- `지금 계정에 더하기`: `base`를 버리고 처음 로그인처럼 합친다.
- `계정 리스트만 보기`: 기기 리스트를 계정 것으로 바꾼다.

### 6.7 로그아웃

1. 먼저 6.4를 한 번 돌린다.
2. 저장이 안 된 변경이 남으면 "아직 저장 안 된 변경이 있어요. 그래도 로그아웃할까요?"라고 묻는다.
3. 로그아웃하면 기기의 리스트, 이름, `gaodelink:account:v1`, `gaodelink:login-return`을 비운다. 다시 로그인하면 돌아온다.

기기를 비우는 이유: PC방이나 가족 컴퓨터에 리스트가 남지 않고, 다음 사람의 계정에 섞이지 않는다. 버튼 옆에 "이 기기에서는 리스트가 비워져요"라고 적는다.

## 7. 탈퇴와 삭제

### 7.1 탈퇴

`/list`의 계정 칸에 `탈퇴하기`를 둔다. 누르면 "계정에 저장된 리스트가 지워지고 되돌릴 수 없어요. 이 기기에 있는 리스트는 남아요"를 보이고 한 번 더 묻는다.

1. 카카오 회원이면 먼저 연결을 끊는다. `POST https://kapi.kakao.com/v1/user/unlink`, 머리말 `Authorization: KakaoAK {KAKAO_ADMIN_KEY}`, 본문 `target_id_type=user_id&target_id={회원번호}`. 카카오는 탈퇴 과정에 연결 끊기를 반드시 넣으라고 한다.
2. 성공이거나 오류 코드가 `-101`(이미 연결 없음)이면 다음으로 간다. 시간 초과, `-1`, `-603`, 5xx면 한 번만 더 해 본다. 그래도 안 되면 502로 답하고 **아무것도 지우지 않는다**. 화면은 "카카오가 답하지 않아 아직 탈퇴되지 않았어요. 잠시 뒤 다시 눌러 주세요"라고 알린다.
3. `DELETE FROM users WHERE id = ?`. 로그인 상태와 리스트가 함께 지워진다.
4. 쿠키를 지운다. 기기에서는 `gaodelink:account:v1`만 지우고 리스트는 남긴다.

연결만 끊기고 3번이 실패해도 다시 누르면 `-101`을 지나 끝난다. 구글은 저장해 둔 토큰이 없어 서버에서 연결을 끊을 수 없다. 탈퇴를 마친 화면에 "구글 계정 설정의 연결된 앱에서 고덕링크를 지울 수 있어요"라고 적는다.

카카오 연결 끊기에 관리자 키를 쓰는 이유: 카카오 토큰을 저장하지 않으려면 이 방법뿐이고, 아래 알림을 확인하는 데도 같은 키가 필요하다. 콘솔에서 이 키로 부를 수 있는 기능을 연결 끊기 하나로 줄여 둔다.

### 7.2 카카오 쪽에서 끊었을 때

카카오 계정 화면에서 연결을 끊으면 카카오가 알림을 보낸다. 3초 안에 200으로 답해야 하고, 다시 보내 주지 않는다.

1. `Authorization`이 `KakaoAK {KAKAO_ADMIN_KEY}`인지 확인한다. 두 값의 SHA-256을 비교한다. 다르면 401.
2. `app_id`가 `KAKAO_APP_ID`인지, `user_id`가 숫자인지 확인한다. 아니면 아무것도 지우지 않고 200. 데브톡에 `user_id`가 빠져 왔다는 글이 있었고 카카오는 그런 일이 없다고 답했다. 빠졌다는 사실만 기록한다.
3. `DELETE FROM users WHERE provider = 'kakao' AND provider_user_id = ?`. 없는 회원이어도 200.

본문은 폼 형식으로 읽는다. 알림을 놓치면 데이터가 남고, 2년 동안 안 쓰면 7.3의 정리에서 지워진다.

### 7.3 오래된 것 정리

Pages에는 예약 실행이 없다. 로그인에 성공할 때마다 응답을 보낸 뒤(`waitUntil`) 정리한다.

- 만료된 로그인 상태를 지운다.
- 2년 동안 쓰지 않은 회원을 한 번에 5명까지 7.1과 같은 순서로 지운다.

로그인이 한 건도 없으면 정리도 돌지 않는다. 방문이 아주 적을 때는 운영자가 D1 화면에서 가끔 확인한다.

### 7.4 백업에 남는 기간

D1은 지난 7일(유료는 30일) 상태로 되돌리는 기능이 항상 켜져 있고 끄는 방법이 문서에 없다. 탈퇴한 정보도 그동안 복구될 수 있다. 데이터베이스를 되돌렸다면, 되돌린 시점 뒤에 탈퇴한 사람을 다시 지워야 한다. 되돌리기 전에 `users`의 `id` 목록을 뽑아 두고, 되돌린 뒤 그 목록에 없는 회원을 지운다. 끝나면 뽑은 목록도 지운다. 회원이 잘못 지워져서 되돌리는 경우에는 이 목록을 그대로 믿을 수 없으니 누구를 지울지 먼저 따진다.

## 8. 안전

| 걱정 | 막는 방법 |
|---|---|
| 남의 로그인에 끼워 넣기 | 요청마다 `state`, `nonce`, PKCE. 모두 `HttpOnly` 쿠키와 맞춰 본다 |
| 다른 사이트가 몰래 저장·탈퇴시키기 | `POST`, `PUT`은 `Origin`이 `APP_ORIGIN`과 글자까지 같고 `Content-Type`이 `application/json`일 때만 받는다. 카카오 알림만 예외이고 관리자 키로 확인한다 |
| 미리보기 주소가 실서비스 쿠키를 건드림 | 쿠키 이름을 `__Host-`로 시작해 다른 주소가 심을 수 없게 한다. `main.gaodelink.pages.dev`와 실서비스는 브라우저가 같은 사이트로 보기 때문에 `SameSite`만으로는 부족하다 |
| 데이터베이스 유출 | 로그인 값은 해시만 있다. 이름과 이메일이 없다. 카카오·구글 토큰도 없다 |
| 엉뚱한 주소로 보내기 | 로그인 뒤 가는 곳은 서버에 박힌 `/list`뿐이다 |
| 남의 리스트 보기 | 모든 조회와 저장은 로그인 상태에서 나온 `user_id`로만 한다. 요청 본문의 회원 id는 받지 않는다 |
| SQL 끼워 넣기 | 값은 모두 `bind`로 넣는다 |
| 기록에 남는 개인정보 | `sub`, 쿠키, `code`, 토큰, 리스트 내용을 기록하지 않는다. `login_failed kakao token_400` 같은 코드만 남긴다 |
| 저장소가 공개라 비밀이 샘 | 비밀은 Cloudflare 화면에만 둔다. 로컬 시험용 `.dev.vars`는 첫 PR에서 `.gitignore`에 넣는다(지금은 없다) |

비밀 바꾸기:

- 카카오 클라이언트 시크릿은 옛것과 새것이 함께 되는 기간이 없다. 콘솔에서 REST API 키를 하나 더 만들어 돌아올 주소까지 등록하고, 환경 변수를 새 키와 시크릿으로 바꿔 배포한 뒤 옛 키를 지운다. 카카오 담당자는 같은 앱 안에서 키가 바뀌어도 `sub`는 그대로라고 답했다.
- 구글은 시크릿 두 개를 함께 둘 수 있다. 새것을 더하고 배포한 뒤 옛것을 끈다.
- `ACCOUNT_SECRET`은 언제 바꿔도 가입 중이던 사람만 다시 시작한다.
- 모두 로그아웃시켜야 하면 `DELETE FROM sessions;`.

구글은 6개월 동안 쓰지 않은 클라이언트를 지운다. 30일 전에 메일이 오고, 지운 뒤 30일 안에는 되살릴 수 있다.

## 9. 시험

### 9.1 단위 시험 (vitest)

D1 대신 Node 22에 들어 있는 SQLite를 쓴다. 새 패키지가 필요 없다. `createRequire(import.meta.url)("node:sqlite")`로 불러 번들러가 이름을 바꾸지 않게 하고, 2장의 `Db` 모양으로 감싼다. `PRAGMA foreign_keys = ON`을 켠다(D1은 기본으로 켜져 있다). 카카오와 구글은 가짜 `fetch`로 답한다.

- 로그인: 정상, 쿠키 없음, `state` 다름, 제공사 바뀜, 만료, 취소, 토큰 실패, `iss`·`aud`·`exp`·`nonce` 각각 틀림. 틀리면 회원도 로그인 상태도 안 생긴다.
- 가입: 체크 안 함, 서명 틀림, 만료, 두 번 누름. 가입 전에는 표가 비어 있다.
- 로그인 상태: 만료, 연장, 로그아웃은 한 기기만, 해시만 저장됨.
- 저장: 정상, 409, 429, 틀린 장소 이름, 101곳, 20KB 초과, 다른 `Origin`, 로그인 안 함, 남의 회원 id를 넣어도 내 것만 바뀜.
- 탈퇴: 정상, 이미 끊김, 카카오 응답 없음이면 그대로 남음, 세 표가 모두 빔.
- 알림: 정상, 틀린 키, 다른 앱, 없는 회원, `user_id` 없음.
- 켜고 끄기: 값이 비거나 `paused`면 시작과 가입이 404, 탈퇴와 알림은 됨. 다른 주소로 온 요청은 404. `DB`가 없으면 모두 404.
- 기록: 가짜 `console`에 `sub`나 토큰이 찍히지 않음.
- 합치기: 6.3 표의 모든 줄과 무작위 시험.
- 로그인을 받는 때: `needsLogin`의 모든 조합. 제공사가 비었거나 `paused`면 공유와 담기 모두 열려 있음. `login-return`은 30분 지난 것, 깨진 값, 밖으로 나가는 `back`을 버림.

### 9.2 브라우저 시험 (Playwright)

시험용 서버(`scripts/serve-out.mjs`)는 함수를 돌리지 않는다. `page.route("**/api/**")`로 흉내 낸다.

- 빌드 명령에 `NEXT_PUBLIC_ACCOUNT_PROVIDERS=kakao,google`을 넣는다. 지금 있는 시험은 PR #64의 공유 시험만 빼고 그대로 통과해야 한다. 공유 시험은 로그인한 상태를 넣어 돌린다.
- 로그인 안 한 사람이 첫 화면, 도시, 장소, `/list`를 열 때 `/api` 요청이 0건이다.
- 처음 로그인하면 합쳐진다. 다른 기기에서 뺀 것이 빠진다. 끊겼다 이어지면 다시 저장된다. 100곳 초과, 다른 계정, 로그아웃, 탈퇴 화면.
- 공유: 로그인 안 한 사람이 링크와 QR을 누르면 안내가 뜨고 주소가 만들어지지 않는다. 로그인하고 돌아오면 `아까 고른 5곳`이 그대로 나간다. 취소해도 리스트가 남는다. 받은 링크와 이름 없는 예전 링크는 로그인 없이 열리고 `모두 담기`가 된다.
- 담기에 로그인을 받는 설정은 켠 빌드가 따로 필요하다. 브라우저 시험은 하지 않고 단위 시험과 미리보기(9.3)로 확인한다.
- 꺼진 상태는 CI에서 값 없이 한 번 더 빌드해 `out/`에 `/api/auth/`가 없는지 찾는 단계로 확인한다. 끈 코드가 빌드에서 빠지도록 조건은 `process.env.NEXT_PUBLIC_ACCOUNT_PROVIDERS`를 직접 읽는 상수로 둔다. 다른 코드가 남아 이 확인이 안 맞으면, 꺼진 빌드를 열어 로그인 칸이 없는지 보는 시험으로 바꾼다. 이 꺼진 빌드에서 PR #64의 공유 시험을 고치지 않은 채로 돌려, 공개 전에는 공유가 그대로인지 확인한다.

### 9.3 미리보기에서 손으로

`https://main.gaodelink.pages.dev/list`에서 한다. PR 미리보기는 주소가 달라 로그인이 되지 않는다.

1. PC 크롬: 가입, 로그아웃, 다시 로그인, 탈퇴, 탈퇴 뒤 다시 가입
2. 안드로이드 크롬과 아이폰 사파리: 카카오톡 앱이 있을 때와 없을 때
3. 인스타그램 앱 안(안드로이드와 아이폰): 몇 곳 담고 공유를 눌러 카카오 로그인까지 한 뒤, 같은 화면으로 돌아와 그 리스트가 나가는지. 안 돌아오면 `크롬이나 사파리에서 이어서 하기`로 리스트가 옮겨지는지. 구글 안내가 보이는지
4. 카카오톡 앱 안: 링크를 눌러 들어와 로그인
5. PC에서 담고 폰에서 보기, 폰을 비행기 모드로 두고 담은 뒤 다시 연결하기
6. 카카오 계정 화면에서 연결 끊기 → D1의 회원이 사라지는지
7. `NEXT_PUBLIC_SAVE_REQUIRES_LOGIN=1`로 배포해, 켜기 전에 담아 둔 리스트가 남아 있고 로그인하면 계정으로 옮겨지는지. 확인한 뒤 값을 지운다
8. D1 화면에서 표 세 개를 열어 이름, 이메일, 토큰이 없는지

## 10. PR 나누기

PR #64(리스트 이름)가 `main`에 합쳐진 뒤 시작한다. 모두 꺼진 채로 `main`에 들어간다.

| PR | 내용 | 파일 | 끝났다고 보는 기준 |
|---|---|---|---|
| 1. 서버와 카카오 | 2~5, 7장. 화면 없음 | `functions/api/[[path]].ts`, `server/account/*`, `public/_routes.json`, `.gitignore` | 9.1의 서버 시험 통과. PR 미리보기의 `/api/me`가 `{"error":"not_found"}`, 합친 뒤 `main` 미리보기에서 `{"user":null}` |
| 2. 계정 칸 | `/list`에 로그인, 가입 확인, 로그아웃, 탈퇴 | `src/components/AccountPanel.tsx`, `src/lib/account.ts`, `MyListClient.tsx`, `playwright.config.ts` | 미리보기에서 가입부터 탈퇴까지 됨 |
| 3. 리스트 맞추기 | 6장 | `src/lib/mylistMerge.ts`, `src/lib/mylistSync.ts`, `src/components/AccountSync.tsx`, `src/app/layout.tsx` | 두 기기에서 같게 보임. 9.2 통과 |
| 4. 공유할 때 로그인 | 4.9 | `src/lib/account.ts`, `src/lib/loginReturn.ts`, `useMyList.ts`, `MyListClient.tsx`, `AccountPanel.tsx`, `tests/mylist.e2e.ts` | 로그인하고 돌아와 아까 고른 리스트가 나감. 꺼진 빌드에서는 공유가 그대로 |
| 5. 구글 | 4.4, 4.7 | `server/account/providers.ts`, `AccountPanel.tsx` | 같은 칸에서 구글로도 됨 |
| 6. 처리방침 | 11장을 `/privacy`로 | `src/app/privacy/page.tsx`, `seo.ts`, `sitemap.ts`, 첫 화면 아래 링크 | 운영자가 글을 확인함 |

- 1번 안의 파일: `router.ts`(주소 나누기), `providers.ts`, `oauth.ts`, `cookies.ts`, `sessions.ts`, `lists.ts`, `deletion.ts`, `config.ts`(환경 변수 읽기), `schema/0001_account.sql`.
- 2번과 3번 사이에는 로그인해도 리스트가 저장되지 않는다. 공개 환경에는 켜지 않는다.
- 3번에서 `/list` 아래의 "이 기기에만 저장돼요" 문구를 로그인 상태에 맞게 바꾼다. 로그인했으면 "계정에 저장돼요. 다른 기기에서도 보여요."
- 6번은 첫 화면이 바뀌므로 전후 사진을 넣는다. 제공사 값이 있는데 `NEXT_PUBLIC_OPERATOR_NAME`이나 `NEXT_PUBLIC_PRIVACY_CONTACT`가 비어 있으면 빌드를 실패시킨다.
- 켜고 끄기, 새 폴더, D1 이야기는 `docs/02_ARCHITECTURE.md`와 `docs/06_DEPLOYMENT.md`에도 1번 PR에서 짧게 더한다.

계정 칸 문구:

> **다른 기기에서도 보기**
> 로그인하면 이 리스트가 계정에 저장돼요. 담기와 지도 열기는 로그인 없이도 돼요. 링크로 공유할 때는 로그인이 필요해요.
> [카카오 로그인] [Google로 로그인]
> 이름과 이메일은 저장하지 않아요. 카카오와 구글은 서로 다른 계정이 돼요. 개인정보 처리방침

지난번에 쓴 방법을 `gaodelink:login-provider`에 기억해 버튼 옆에 "지난번에 썼어요"를 붙인다. 다른 방법으로 들어와 리스트가 비어 보이는 일을 줄인다.

---

## 11. 개인정보 처리방침 초안

> **법률 검토를 받은 글이 아니다.** 공개 전에 개인정보 포털의 작성 도구나 전문가로 한 번 더 확인해야 한다.
> `[ ]`는 공개할 때 채우는 자리다. 운영자 이름과 연락처는 저장소에 적지 않고 환경 변수로 넣는다.
> 바탕으로 삼은 법: 개인정보 보호법 제30조(2026년 9월 11일 시행본), 시행령 제31조, 제28조의8, 제22조의2.

### 고덕링크 개인정보 처리방침

고덕링크는 로그인한 이용자의 리스트를 저장하는 데 필요한 정보만 처리합니다. 로그인하지 않으면 리스트는 이용자의 기기에만 저장됩니다. 리스트를 공유하는 링크를 만들려면 로그인해야 합니다. 공유 링크에는 리스트 이름과 담은 장소가 주소에 들어 있어서 링크를 가진 사람은 누구나 볼 수 있고, 링크를 열 때 그 주소가 사이트를 운영하는 서버로 전송됩니다.

**1. 처리하는 정보와 목적**

| 항목 | 목적 |
|---|---|
| 카카오 또는 구글이 준 회원번호, 어느 쪽으로 로그인했는지 | 같은 이용자인지 확인 |
| 리스트 이름, 담은 장소 | 여러 기기에서 같은 리스트 보기 |
| 가입 시각, 마지막 이용 시각, 만 14세 이상 확인 시각, 확인한 처리방침 날짜 | 계정 관리, 오래 쓰지 않은 계정 삭제 |
| 로그인 상태를 확인하는 값 | 로그인 유지 |
| 리스트를 저장한 횟수 | 지나친 요청 막기 |

이름, 이메일, 프로필 사진, 전화번호는 저장하지 않습니다. `[구글 profile을 쓸 때만]` 구글은 로그인할 때 이름과 프로필 사진 주소를 함께 보냅니다. 고덕링크는 회원번호만 확인하고 나머지는 저장하지 않고 바로 버립니다.

이 정보는 이용자가 요청한 리스트 저장 서비스를 제공하는 데 필요해서 처리합니다. 리스트 이름에는 다른 사람의 이름이나 연락처를 적지 않는 것이 좋습니다.

**2. 보관 기간**

- 탈퇴하면 바로 지웁니다.
- 2년 동안 이용하지 않은 계정은 지웁니다.
- 로그인 상태는 마지막으로 연장된 날부터 90일이 지나면 끝납니다.
- 지운 정보는 데이터베이스 복구용 기록에 최대 `[7일]` 동안 남았다가 사라집니다. 이 기록은 장애 복구에만 씁니다.

**3. 지우는 방법**

내 리스트 화면의 "탈퇴하기"를 누르면 계정, 리스트, 로그인 상태가 데이터베이스에서 삭제됩니다. 카카오로 가입했다면 카카오와의 연결도 끊습니다. 카카오 계정 화면에서 연결을 끊어도 고덕링크의 정보가 삭제됩니다.

**4. 다른 곳에 주는지**

이용자의 정보를 팔거나 다른 회사에 제공하지 않습니다.

**5. 맡긴 일과 국외 이전**

| 구분 | 내용 |
|---|---|
| 맡은 회사 | Cloudflare, Inc. (연락처: `[공개 전에 Cloudflare 데이터 처리 부속서에서 확인해 넣기]`) |
| 맡긴 일 | 사이트 운영, 데이터베이스 보관 |
| 옮겨지는 항목 | 1번 표의 항목, 접속할 때 생기는 IP 주소와 브라우저 정보 |
| 옮겨지는 나라 | `[데이터베이스를 만든 뒤 표시되는 위치]`와 미국 등 Cloudflare가 서버를 운영하는 나라 |
| 시기와 방법 | 로그인하거나 리스트를 저장할 때 암호화된 통신으로 전송 |
| 보관 기간 | 2번과 같음 |
| 근거 | 개인정보 보호법 제28조의8 제1항 제3호(계약 이행에 필요한 처리위탁·보관) |
| 거부하는 방법 | 로그인하지 않거나 탈퇴하면 됩니다. 이 경우 리스트는 이용자의 기기에만 저장되고 다른 기기에서는 볼 수 없습니다 |

**6. 만 14세 미만**

만 14세 미만은 가입할 수 없습니다. 만 14세 미만이 가입한 것을 알게 되면 그 계정을 바로 지웁니다.

**7. 쿠키와 기기에 저장하는 것**

로그인 확인에 꼭 필요한 쿠키만 씁니다. 광고 쿠키는 쓰지 않습니다. 로그인하지 않으면 이 쿠키도 만들지 않습니다. 브라우저 설정에서 쿠키를 막을 수 있고, 막으면 로그인할 수 없습니다. 담은 장소, 화면 밝기 같은 설정은 이용자의 브라우저에 저장하며 브라우저 설정에서 지울 수 있습니다. `[방문 측정을 켰다면 그 내용]`

**8. 이용자의 권리**

내 정보는 내 리스트 화면에서 보고 고치고 지울 수 있습니다. 열람, 정정, 삭제, 처리 정지는 아래 연락처로도 요청할 수 있습니다. 법정대리인이나 위임받은 사람도 요청할 수 있습니다.

**9. 안전하게 지키는 방법**

통신을 암호화하고, 로그인 확인 값은 원래 값을 알 수 없게 바꿔 저장합니다. 카카오와 구글의 접속 토큰은 저장하지 않습니다. 데이터베이스에는 운영자만 접근합니다.

**10. 책임자와 연락처**

- 개인정보 보호책임자: `[운영자 이름]`
- 연락처: `[연락처]`

개인정보 침해에 대한 신고나 상담은 개인정보침해 신고센터(국번 없이 118), 개인정보 분쟁조정위원회(1833-6972)에 할 수 있습니다. `[공개 전에 번호 확인]`

**11. 바뀔 때**

내용이 바뀌면 시행 `[7일]` 전에 사이트에 알립니다. 이 방침은 `[날짜]`부터 적용합니다.

### 공개 전에 확인할 법률 질문

1. 혼자 운영하는 서비스에서 운영자 본인을 책임자로 적는 것으로 충분한지. 직원이 적은 사업자는 따로 지정하지 않으면 대표가 책임자가 된다고 안내되어 있다.
2. 체크 칸 하나로 만 14세 이상을 확인하는 것으로 충분한지. 카카오의 만 14세 설정은 카카오싱크를 쓰는 앱에서만 되고, 카카오도 완전한 차단은 아니라고 답했다.
3. 리스트 저장을 "계약 이행에 필요한 처리"로 보고 별도 동의 없이 처리해도 되는지.
4. 정보가 새었을 때 알리는 방법. 이메일을 받지 않으므로 한 사람씩 연락할 수 없다. 사이트 공지로 대신할 수 있는지와 기간. 2026년 9월부터는 새었을 가능성을 안 때에도 알려야 한다.

---

## 12. 직접 하실 일

약관 동의, 계정과 앱 만들기, 비밀 키 다루기는 운영자가 직접 한다. 비밀 키는 채팅, PR, 문서에 붙이지 말고 Cloudflare 화면에만 넣는다. 메뉴 이름은 콘솔이 바뀌면 조금 다를 수 있다.

시험용과 실제용을 따로 만든다. 시험하다가 탈퇴나 알림이 실제 회원을 건드리지 않게 하려는 것이다. 구글은 정책으로 따로 만들라고 한다. 카카오의 "테스트 앱"은 비즈 앱에서만 되므로 그냥 앱을 두 개 만든다.

### A. PR 1이 합쳐지기 전: 카카오 시험

**카카오디벨로퍼스 (developers.kakao.com)**

1. 로그인하고 앱을 만든다. 앱 이름 `고덕링크 시험`, 회사명과 카테고리를 넣는다. 약관이 나오면 읽고 직접 동의한다.
2. [앱] > [일반]에서 **앱 ID**를 적어 둔다.
3. [앱] > [플랫폼 키] > [REST API 키]를 연다.
   - 카카오 로그인 리다이렉트 URI에 `https://main.gaodelink.pages.dev/api/auth/kakao/callback`을 넣고 저장한다. 끝에 `/`를 붙이지 않는다.
   - **REST API 키**와 **클라이언트 시크릿**을 확인한다. 시크릿은 켜진 상태 그대로 둔다.
   - 호출 허용 IP는 비워 둔다.
4. [카카오 로그인] > [사용 설정]에서 상태를 **ON**으로 바꾼다.
5. [카카오 로그인] > [OpenID Connect]에서 상태를 **ON**으로 바꾼다.
6. [카카오 로그인] > [동의항목]은 아무것도 켜지 않는다.
7. [앱] > [어드민 키]에서 키를 확인한다. 허용 API를 고를 수 있으면 **연결 끊기**만 남긴다. IP는 비워 둔다.

**Cloudflare**

8. D1 SQL database 화면에서 [Create Database]. 이름 `gaodelink-account-preview`, Location은 **Asia-Pacific**. 나중에 위치를 바꿀 수 있는지는 문서에 없으니 처음에 고른다.
9. 만든 데이터베이스의 [Console]에 `server/account/schema/0001_account.sql` 내용을 붙이고 [Execute]. [Tables]에 `users`, `sessions`, `lists`가 보이면 된다. SQL은 5장 첫 상자와 같다.
10. [Workers & Pages] > gaodelink > [Settings] > [Bindings] > [Add] > [D1 database bindings]. **Preview** 환경에 이름 `DB`, 데이터베이스는 8번 것.
11. [Settings] > [Variables and Secrets]의 **Preview**에 3장 표의 카카오 값, `APP_ORIGIN`, `ACCOUNT_SECRET`, `NEXT_PUBLIC_ACCOUNT_PROVIDERS=kakao`, 운영자 이름과 연락처 자리의 `시험`을 넣는다. 표에서 "비밀"인 것은 [Encrypt]를 누른다. `ACCOUNT_SECRET`은 맥 터미널에서 `openssl rand -base64 32`로 만든다.
12. **Production에는 아무것도 넣지 않는다.**

**PR 1이 `main`에 합쳐진 뒤**

13. 카카오 [앱] > [웹훅] > [연결 해제 웹훅]에 `https://main.gaodelink.pages.dev/api/webhooks/kakao/unlink`를 **POST**로 등록한다.

### B. PR 5 전: 구글 시험

1. Google Cloud Console에서 새 프로젝트 `gaodelink-test`를 만든다.
2. Google Auth Platform에서 앱 이름 `고덕링크 시험`, 지원 이메일, 대상 **External**, 개발자 연락처를 넣는다. 약관은 직접 동의한다.
3. 게시 상태는 **Testing** 그대로 둔다. 시험할 구글 계정을 테스트 사용자에 넣는다.
4. [Clients] > [CREATE CLIENT] > **Web application**. Authorized redirect URIs에 `https://main.gaodelink.pages.dev/api/auth/google/callback`. JavaScript origins는 비워 둔다.
5. 만든 직후 **클라이언트 ID**와 **시크릿**을 받는다. 시크릿 전체는 이때 한 번만 보인다.
6. Cloudflare Preview 변수에 두 값을 넣고 `NEXT_PUBLIC_ACCOUNT_PROVIDERS`를 `kakao,google`로 바꾼다. 다음 배포부터 된다. 구글 쪽 적용에 몇 시간 걸릴 수도 있다.

### C. 실제 공개

1. 도메인을 사고 Pages 프로젝트에 연결한다. `NEXT_PUBLIC_SITE_URL`도 바꾼다.
2. 처리방침 초안의 빈자리를 정하고 `/privacy`를 확인한다.
3. 카카오 앱 `고덕링크`를 A의 1~7번대로 하나 더 만든다. 주소는 새 도메인, 앱 아이콘은 250KB보다 작게.
4. D1 `gaodelink-account`를 만들고 SQL을 넣은 뒤 **Production**에 `DB`로 연결한다.
5. Production에 3장 표의 실제 값을 넣는다. `ACCOUNT_SECRET`은 새로 만든다. `NEXT_PUBLIC_ACCOUNT_PROVIDERS`는 아직 넣지 않는다.
6. 배포한 뒤 카카오 연결 해제 웹훅에 새 도메인 주소를 등록한다.
7. `NEXT_PUBLIC_ACCOUNT_PROVIDERS=kakao`를 넣고 다시 배포한다. 가입, 다른 기기, 탈퇴를 한 번씩 해 본다. 문제가 있으면 이 값을 `paused`로 바꾸고 다시 배포한다.
8. 구글은 새 프로젝트를 만든다. 서치 콘솔에서 도메인 소유를 확인하고, 홈과 처리방침 주소를 넣고, 인증된 도메인을 더하고, 클라이언트를 만든다. [Publish app]과 [Verify Branding]을 누른다. 보통 몇 분, 사람이 보면 영업일로 2~3일이다. 통과하면 7일 안에 [Publish branding]을 누른다.
9. 구글 값을 넣고 `NEXT_PUBLIC_ACCOUNT_PROVIDERS=kakao,google`로 바꿔 다시 배포한다.

## 13. 정하실 것

| | 질문 | 추천 | 다르게 정하면 |
|---|---|---|---|
| 1 | 로그인할 때 이메일도 받을까요? | **안 받기.** 지금 기능에 쓸 데가 없다 | 카카오는 비즈 앱 전환과 추가 확인이 필요하고, 처리방침과 표에 이메일이 들어간다. 대신 정보가 새었을 때 한 사람씩 알릴 수 있다 |
| 2 | 로그인을 공개하기 전에 도메인부터 살까요? | **도메인 먼저.** 구글 공개에 꼭 필요하고, 나중에 옮기면 로그인 안 한 사람의 기기 리스트가 안 보인다 | 지금 주소로 카카오만 먼저 연다. 구글은 도메인을 산 뒤에 붙인다 |
| 3 | 만 14세 미만 가입을 막을까요? | **막기.** 받으려면 보호자 동의를 확인하는 절차가 필요하다 | 보호자 동의 화면과 본인 확인 수단을 따로 만들어야 한다 |

이미 정하신 것(2026-12-22): 담기는 로그인 없이, 공유 링크를 만들 때만 로그인. 담기에도 로그인을 받는 것은 나중에 설정 하나로 바꿀 수 있다(4.9).

말씀이 없으면 이렇게 간다: 로그아웃하면 그 기기의 리스트를 비운다. 로그인은 90일 유지한다. 2년 안 쓴 계정은 지운다. 카카오와 구글 계정은 서로 합치지 않는다.

저장소를 비공개로 돌리는 것은 로드맵에 이미 있는 질문이다. 이 설계는 공개 상태여도 안전하도록 썼다.

## 14. 확인하지 못한 것

공식 문서는 2026년 10월~12월에 저장된 사본으로 읽었다. 콘솔에는 로그인하지 않았다.

| 내용 | 언제 확인하나 |
|---|---|
| 구글이 `openid`만으로 로그인을 받아 주는지. 문서는 `profile`이나 `email`을 함께 넣으라고 한다 | PR 5 미리보기 |
| 두 회사의 PKCE. 공개 설정에는 있고 안내 문서의 요청 표에는 없다 | PR 1, PR 5 미리보기 |
| 구글 시험 프로젝트에 `main.gaodelink.pages.dev`를 돌아올 주소로 넣을 수 있는지. 공용 도메인을 어떻게 다루는지 문서에 분명하지 않다 | B의 4번 |
| 카카오 관리자 키의 허용 API 목록에 연결 끊기가 따로 있는지 | A의 7번 |
| 인스타그램과 카카오톡 앱 안에서 카카오 로그인이 같은 화면으로 돌아오는지, 그동안 담은 리스트가 그 앱 안에 남아 있는지 | 9.3의 폰 확인 |
| 우리가 연결 끊기를 불렀을 때도 카카오가 알림을 보내는지. 와도 문제없게 설계했다 | PR 1 미리보기 |
| 카카오 앱의 소유자가 바뀌면 회원번호가 그대로인지. 카카오가 답하지 않았다 | 앱을 넘길 일이 생기면 |
| D1이 한국에 저장되는지. 아시아·태평양을 고를 수 있지만 보장은 아니다 | 데이터베이스를 만든 뒤 화면에서 |
| 무료 요금제에도 Cloudflare 데이터 처리 부속서가 자동으로 적용되는지 | 공개 전 |
| 11장 끝의 법률 질문 네 가지, 과태료 금액(해설 사이트에서만 1,000만 원 이하로 확인) | 공개 전 |

## 15. 본 자료

- 카카오: [REST API](https://developers.kakao.com/docs/ko/kakaologin/rest-api), [활용하기](https://developers.kakao.com/docs/ko/kakaologin/utilize), [설정하기](https://developers.kakao.com/docs/ko/kakaologin/prerequisite), [앱](https://developers.kakao.com/docs/ko/app-setting/app), [웹훅](https://developers.kakao.com/docs/ko/kakaologin/callback), [보안 권장 사항](https://developers.kakao.com/docs/ko/getting-started/security-guideline), [디자인 가이드](https://developers.kakao.com/docs/ko/kakaologin/design-guide), [운영 정책](https://developers.kakao.com/terms/ko/site-policies), [에러 코드](https://developers.kakao.com/docs/latest/ko/rest-api/error-code)
- 카카오 데브톡 답변: [`openid`만 요청하기와 시크릿 바꾸기](https://devtalk.kakao.com/t/oidc-scope-sub-jwks-client-secret/151179), [만 14세 설정](https://devtalk.kakao.com/t/topic/150868), [알림에 `user_id`가 없다는 글](https://devtalk.kakao.com/t/unlink-from-apps-user-id/151968)
- 구글: [OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect), [참조](https://developers.google.com/identity/openid-connect/reference), [공개 앱 정책](https://developers.google.com/identity/verification/authentication-policy-compliance), [브랜드 확인](https://developers.google.com/identity/verification/authentication-verification), [대상 관리](https://support.google.com/cloud/answer/15549945?hl=en), [클라이언트 관리](https://support.google.com/cloud/answer/15549257?hl=en), [버튼 규정](https://developers.google.com/identity/branding-guidelines)
- Cloudflare: [함수 주소 규칙](https://developers.cloudflare.com/pages/platform/functions/routing), [바인딩](https://developers.cloudflare.com/pages/functions/bindings/), [설정 파일](https://developers.cloudflare.com/pages/functions/wrangler-configuration/), [미리보기](https://developers.cloudflare.com/pages/configuration/preview-deployments/), [머리말](https://developers.cloudflare.com/pages/configuration/headers/), [함수 요금](https://developers.cloudflare.com/pages/functions/pricing/), [D1 한도](https://developers.cloudflare.com/d1/platform/limits/), [D1 요금](https://developers.cloudflare.com/d1/platform/pricing/), [D1 위치](https://developers.cloudflare.com/d1/configuration/data-location/), [D1 복구](https://developers.cloudflare.com/d1/reference/time-travel/)
- 법: [개인정보 보호법 제30조](https://www.law.go.kr/LSW/lsLawLinkInfo.do?chrClsCd=010202&lsJoLnkSeq=900078922), [만 14세 미만 가입 안내](https://www.easylaw.go.kr/CSA/template/hwp/csm/659/2-1-1-11/parsed/content.view.html), [책임자 지정 안내](https://www.easylaw.go.kr/CSA/template/hwp/csm/1257/3-2-2-7/parsed/content.view.html), [처리방침 기재 항목 해설](https://datalaw.kr/posts/privacy-policy-checklist-2026/), [2026년 9월 개정 해설](https://www.lawtimes.co.kr/news/articleView.html?idxno=226177)
