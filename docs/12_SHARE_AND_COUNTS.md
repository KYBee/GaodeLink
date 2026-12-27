# 로그인 없는 공유와 방문·공유 숫자

> 상태: 코드는 다 들어갔고 스위치는 꺼져 있다(2026-12-28). 켜는 순서는 9장. 화면 쪽: 로그인 없는 공유와 PC QR(`ShareList.tsx`, `src/lib/account.ts`), 사파리·크롬으로 옮기기(`CarryToBrowser.tsx`, `src/lib/carry.ts`), 숫자 연결(`src/lib/measure.ts`, `Measurement.tsx`), 운영자 화면(`/stats`), 짧은 링크로 보내기(`src/lib/shortLink.ts`), 애널리틱스(`src/lib/ga.ts`, `AnalyticsConsent.tsx`), 처리방침 개정(`PrivacyBody.tsx`).
> 로그인과 계정 리스트는 `docs/11_ACCOUNT_DESIGN.md`. 이 문서의 기능은 로그인 스위치(`NEXT_PUBLIC_ACCOUNT_PROVIDERS`)와 상관없이 켜고 끈다.

## 1. 설정값

Cloudflare Pages의 Preview와 Production에 **따로** 넣는다. 바꾼 뒤에는 다시 배포해야 적용된다. 날짜는 모두 한국 날짜(`YYYY-MM-DD`)이고, 그날 한국 0시부터 켜진다. 비었거나 달력에 없는 날짜면 꺼져 있다.

| 이름 | 값 | 읽는 곳 | 없을 때 |
|---|---|---|---|
| `NEXT_PUBLIC_SHARE_NO_LOGIN_FROM` | 로그인 없는 공유와 PC '폰으로 보내기'를 켜는 날 | 화면 | 지금처럼 공유에 로그인을 받는다 |
| `NEXT_PUBLIC_COUNT_FROM` | 자체 숫자 세기를 켜는 날 | 화면, 서버 | 세지 않는다. 서버도 204만 주고 적지 않는다 |
| `NEXT_PUBLIC_SHORT_LINKS_FROM` | 짧은 링크 새로 만들기를 켜는 날 | 화면, 서버(PR8) | 긴 링크로 공유한다. 이미 만든 짧은 링크 열기는 늘 된다 |
| `NEXT_PUBLIC_GA_ID` | `G-`로 시작하는 측정 ID | 화면 | 구글을 불러오지 않는다 |
| `NEXT_PUBLIC_GA_FROM` | 애널리틱스를 켜는 날(동의한 브라우저만). `NEXT_PUBLIC_PRIVACY_V2_FROM`과 같은 날이나 그 뒤로 둔다(동의 안내의 '처리방침' 링크가 새 방침의 분석 설정 칸으로 가서) | 화면 | 구글을 불러오지 않는다 |
| `NEXT_PUBLIC_PRIVACY_V2_FROM` | 새 처리방침 시행일. 그날 전이면 '바뀌는 내용' 예고를 보인다. 이 값을 넣으면 `NEXT_PUBLIC_OPERATOR_NAME`, `NEXT_PUBLIC_PRIVACY_CONTACT`도 있어야 빌드된다(새 방침이 짧은 링크 삭제 요청을 연락처로 받아서) | 화면 | 지금 처리방침 그대로 |
| `STATS_OWNER_ID` | `/stats`를 볼 운영자의 내부 계정 ID **전체**(6장) | 서버 | `/api/stats`는 누구에게나 403 |

- `NEXT_PUBLIC_`으로 시작하는 값은 빌드할 때 브라우저 코드에 박힌다. 날짜 스위치는 서버도 같은 이름으로 `env`에서 다시 읽어 확인하므로 시계가 틀린 기기나 직접 부른 요청은 서버가 거른다.
- 처리방침이 바뀌는 기능(로그인 없는 공유, 숫자 세기)은 배포한 날에서 7일 뒤로 잡는다. 처리방침에 "바뀌면 시행 7일 전에 알린다"고 적었다.
- 공개 API도 `DB`와 `APP_ORIGIN`(`docs/11_ACCOUNT_DESIGN.md` 3장)이 있어야 동작한다. 하나라도 없으면 `/api/*` 전체가 404다.

## 2. 주소

`functions/api/[[path]].ts`가 앞부분을 보고 나눈다.

| 주소 | 하는 일 | 쿠키 | 만든 작업 |
|---|---|---|---|
| `POST /api/public/count` | 숫자 하나를 더한다 | 읽지 않음 | PR2 |
| `GET /api/stats?from=…&to=…` | 운영자에게 하루 합계를 준다 | 계정 세션을 읽음 | PR2 |
| `POST /api/public/share` | 짧은 링크를 만든다 | 읽지 않음 | PR8 |
| `GET /s/{id}` | 짧은 링크를 연다(미리보기 HTML 뒤 `/list?p=…&n=…`) | 읽지 않음 | PR8 |
| 그 밖의 `/api/*` | 로그인, 계정 리스트(`docs/11_ACCOUNT_DESIGN.md` 4.1) | 계정 세션 | 그대로 |

- 공개 API(`/api/public/*`)는 `server/public/router.ts`가 받는다. 쿠키를 읽지도 심지도 않고, 로그인 스위치가 꺼져 있어도 된다. 새 주소는 `server/public/routes.ts`에 한 줄 더한다.
- `/s/*`를 함수로 보내려면 `public/_routes.json`에 더해야 한다(PR8).

### `POST /api/public/count`

본문 `{"kind","source","first"}`. 같은 출처(`Origin`이 `APP_ORIGIN`)에서, `Content-Type: application/json`으로, 1KB 이하만 받는다.

| 값 | 받는 것 |
|---|---|
| `kind` | `visit`(탭 하나에 한 번), `share`(공유창에 넘김 또는 복사), `open`(받은 링크 열기) |
| `source` | `instagram`, `kakao`, `search`, `link`, `other` |
| `first` | `ever`(이 브라우저 처음), `month`(이번 달 처음), `day`(오늘 처음), `no`(오늘 또) |

| 응답 | 언제 |
|---|---|
| `204` | 셌을 때. 켜는 날 전, 한도에 닿음, 표가 없음, D1 오류일 때도 조용히 204 |
| `400` | JSON 객체가 아니거나 정해 둔 값이 아님 |
| `403` | 다른 출처 |
| `413` | 1KB 넘는 본문 |
| `404` | 다른 주소나 방법, `DB`·`APP_ORIGIN` 없음 |

브라우저는 네트워크 오류와 5xx일 때만 적어 둔 날짜를 되돌린다. 그래서 서버는 실패해도 5xx를 주지 않는다.

### `GET /api/stats`

`from`, `to`는 한국 날짜이고 둘 다 넣어 최대 92일이다. 응답은 늘 `Cache-Control: no-store`.

```json
{
  "days": [{ "day": "2027-01-05", "kind": "visit", "source": "instagram", "total": 12, "day_browsers": 9, "month_browsers": 4, "all_browsers": 3 }],
  "stoppedDays": ["2027-01-06"]
}
```

| 응답 | 언제 |
|---|---|
| `200` | 로그인한 사람의 내부 계정 ID 전체가 `STATS_OWNER_ID`와 같음 |
| `401` | 로그인하지 않음 |
| `403` | 다른 회원, 또는 `STATS_OWNER_ID`가 비어 있음 |
| `400` | 기간이 없거나, 날짜가 아니거나, 거꾸로거나, 92일을 넘음 |
| `503` | 표 `0002`를 아직 만들지 않음 |

`stoppedDays`는 한도(5장) 때문에 숫자가 덜 쌓였을 수 있는 날이다. 멈춘 날은 빠지지 않지만, 멈추지 않은 날이 들어갈 수는 있다.

## 3. 숫자 세는 법

- 번호, 쿠키, IP 없이 센다. 브라우저가 종류별로 마지막에 센 한국 날짜를 자기 저장 공간에만 적고, 서버에는 `first` 하나만 보낸다. 서버는 합계만 더한다.
- 그래서 사람 수가 아니라 **브라우저 수**다. 한 사람이 폰과 PC로 오거나, 인스타그램 안에서 보고 크롬으로 다시 열면 둘이다. 저장 공간을 지우거나 시크릿 창이면 또 하나다.
- `day_browsers`는 `first`가 `ever`·`month`·`day`, `month_browsers`는 `ever`·`month`, `all_browsers`는 `ever`일 때 하나씩 더한다. 오늘·이번 달·전체의 브라우저 수만 셀 수 있고, 임의 기간은 건수(`total`)만 맞다.
- 공유는 공유창에 넘긴 것까지 센다. 실제로 보냈는지는 알 수 없다.
- 주소를 직접 불러 숫자를 부풀리는 것까지는 막지 못한다. `Origin` 검사는 남의 사이트에서 부르는 것만 어렵게 한다.

## 4. 표

`server/account/schema/0002_public.sql`에 두 표가 있다. **배포해도 저절로 만들어지지 않는다.** 운영자가 확인한 뒤 숫자 세기나 짧은 링크를 켜기 전에 D1 Console에서 이 파일을 한 번 실행한다(Preview와 Production 데이터베이스 각각).

| 표 | 칸 | 쓰는 곳 |
|---|---|---|
| `daily_counts` | `day`(한국 날짜), `kind`, `source`, `total`, `day_browsers`, `month_browsers`, `all_browsers`. 열쇠는 `(day, kind, source)` | 숫자 |
| `shares` | `id`, `name`(30자 이하), `place_keys`, `created_at`, `last_opened_at`(색인 있음) | 짧은 링크(PR8) |

- 누가 왔는지, 누가 링크를 만들었는지는 어느 표에도 적지 않는다. 계정 표와 이어지지 않아 탈퇴와 상관없다.
- 표가 없어도 사이트는 그대로 된다. 숫자만 안 쌓이고, 짧은 링크 만들기는 503이라 화면이 긴 링크로 보낸다.
- 고칠 때는 이 파일을 바꾸지 않고 `0003_….sql`을 새로 더한다. 표는 지우지 않는다.

## 5. 무료 한도와 `pages.dev`의 한계

무료 한도: 함수 요청 하루 10만 건(Workers와 합산), D1 쓰기 하루 10만 줄, 읽기 하루 500만 줄. 매일 UTC 0시(한국 9시)에 다시 채워진다. D1 쓰기가 바닥나면 계정 리스트 저장까지 멈춘다.

| 지키는 것 | 값 | 코드 |
|---|---|---|
| 한 줄(한국 날짜·종류·온 곳)에 하루 더하는 수 | 5,000번 | `COUNTS_PER_ROW` |
| 숫자 쪽 쓰기(UTC 하루) | 2만 줄에서 멈춤 | `COUNT_WRITES_PER_DAY` |
| 숫자 본문 | 1KB | `COUNT_BODY_MAX_BYTES` |
| `/api/stats` 기간 | 92일 | `STATS_MAX_DAYS` |

- 숫자를 쓰기 전에 그날(UTC) 합계를 읽는다. 한 번 더할 때마다 한 줄을 쓰므로 `total`의 합이 곧 쓴 줄 수다. 한도를 따로 세는 표는 두지 않는다. 그것도 쓰기라서다.
- 표는 한국 날짜로 쌓이고 한도는 UTC 0시에 채워지므로, UTC 날 U에 걸친 한국 날짜 U와 U+1의 합을 본다. 한국 날짜 U의 0~9시(앞 UTC 날)까지 들어가 실제보다 크게 잡힌다. 넉넉하게 멈추는 쪽이다.
- 합계를 읽을 때 읽는 줄은 이틀 치, 많아야 30줄이다. 함수 요청 10만 건을 다 써도 300만 줄로 읽기 한도 안이다.
- 담기 숫자와 지도 열기는 함수 호출을 아끼려고 자체 숫자로 세지 않는다(애널리틱스로만).

**`pages.dev`에서는 Cloudflare 가장자리 캐시와 요청 제한(Rate Limiting 규칙)을 쓸 수 없다.** 자기 도메인을 붙여야 쓸 수 있는 기능이다. 누가 공개 API를 반복해서 부르면 D1보다 **함수 요청 하루 10만 건**이 먼저 바닥나고, 그날 UTC 0시까지 로그인, 계정 저장, 짧은 링크 열기, 숫자 세기가 함께 멈춘다. 이때도 정적 페이지, 이 기기에 담기, 지도 열기, 긴 링크 공유는 서버를 쓰지 않아 그대로 된다. 도메인을 옮길 때 요청 제한을 다시 정한다(`docs/11_ACCOUNT_DESIGN.md` 10.1).

## 6. 운영자 숫자 보기(`STATS_OWNER_ID`)

새 비밀번호를 만들지 않는다. 운영자의 카카오 계정으로 로그인했을 때만 서버가 숫자를 준다. 앞 몇 글자가 아니라 내부 계정 ID(`users.id`) **전체**가 같아야 한다.

1. 사이트 `/list`에서 운영자 카카오 계정으로 로그인하고, 내 계정 창의 **문의용 번호**(`users.id` 앞 8자)를 본다.
2. Cloudflare 화면 → D1 → 그 환경의 데이터베이스(`docs/11_ACCOUNT_DESIGN.md` 3장) → Console에서 실행한다.
   ```sql
   SELECT id, created_at FROM users WHERE id LIKE '문의용번호%';
   ```
3. 나온 `id` 전체(36자)를 Pages 설정값 `STATS_OWNER_ID`에 넣고 다시 배포한다. Preview와 Production은 데이터베이스가 달라 ID도 다르다.

- 공개 저장소라서 이 ID는 코드나 문서에 적지 않는다. 브라우저로 보내지 않는 값이라 `NEXT_PUBLIC_`을 붙이지 않는다.
- 탈퇴하고 다시 가입하면 ID가 바뀌니 값도 바꾼다.

## 7. 짧은 링크

`POST /api/public/share` 본문 `{"name","keys"}`. 같은 출처, JSON, 20KB 이하만 받는다. 화면은 공유 버튼을 누른 때만 부르고, 1.5초 안에 200이 오지 않으면 긴 링크로 보낸다. 같은 탭에서 같은 리스트를 다시 보내면 기억한 링크를 쓴다. 기다린 뒤 폰이 공유창을 막으면(사파리) "링크가 준비됐어요" 창에서 한 번 더 누른다.

| 응답 | 언제 |
|---|---|
| `200 {"id"}` | 만들었거나 같은 리스트가 이미 있음(한도가 차도 같은 리스트면 그 id) |
| `404` | 스위치 꺼짐(`NEXT_PUBLIC_SHORT_LINKS_FROM` 전) |
| `429` | 그날(UTC) 새 링크 500개를 다 씀, 또는 표가 5만 줄에 참 |
| `503` | 표가 없음, D1 오류 |
| `400`·`403`·`413` | 틀린 본문, 다른 출처, 20KB 초과 |

- ID는 정리한 `이름 + 장소 키`의 해시 10자다. 같은 리스트는 한 줄만 쓴다. 겹치면 내용을 비교해 다시 만든다.
- 공개 장소에 없는 키는 버린다(옛 키는 `placeAliases`로 바꾼 뒤 본다). 장소 키 목록은 `server/public/placeKeys.generated.ts`이고, `data/`를 바꾸면 `npm run gen:place-keys`로 다시 만든다. 어긋나면 단위 시험이 실패한다.
- 전체 줄 수는 그날 만든 수가 25의 배수일 때만 센다. 그래서 49,976줄부터 막힐 수 있다.
- 정리: 그날 첫 링크와 100개마다, 1년 넘게 안 연 링크를 50개까지 지운다. `last_opened_at`은 30일에 한 번만 고친다.
- `GET /s/{id}`는 스위치와 상관없이 열린다. 미리보기(`og:title` = `리스트 이름 · N곳`)를 주고 `/list?p=…&n=…`로 넘긴다. 없는 링크 404, 서버 문제 503("잠시 뒤 다시 열어 주세요"). `pages.dev`에서는 캐시하지 않는다.
- 짧은 링크를 지워 달라는 요청은 D1 Console에서 `DELETE FROM shares WHERE id = '…';`.

## 8. 구글 애널리틱스

- `NEXT_PUBLIC_GA_ID`와 `NEXT_PUBLIC_GA_FROM`이 있고, 방문자가 아래 안내에서 '허용'을 누른 브라우저만 구글 태그를 불러온다. 고르기 전이나 '거절'이면 구글 요청, 쿠키, `dataLayer`가 없다. 고른 값은 `localStorage`의 `gaodelink:analytics-consent:v1`.
- 광고 저장·맞춤·구글 신호 데이터는 끈다. `_ga` 쿠키 만료는 60일.
- 보내는 화면 주소·제목·앞 화면은 허용 목록으로 다시 만든다. 검색어, 리스트 이름·장소, 짧은 링크 경로, 로그인 값, 정해 두지 않은 `utm` 값은 보내지 않는다. `/stats`, 받은 리스트, `/s`는 화면 조회를 보내지 않는다.
- 이벤트: `page_view`, `share`, `open_shared`, `shared_list_save`, `carry_copy`, `map_open`. 모두 `src/lib/measure.ts`의 `track()` 한 곳을 지난다.
- 처리방침의 '분석 설정'에서 끄면 `ga-disable-<ID>`를 켜고 `_ga*` 쿠키를 지운다.
- 자동 시험 브라우저(`navigator.webdriver`)에는 안내를 띄우지 않는다. `tests/ga.e2e.ts`만 `gaodelink:analytics-test`를 넣어 본다.

운영자가 할 일(약관 동의가 있어 대신 하지 않는다): analytics.google.com에서 속성을 만들고(시간대 대한민국), 웹 스트림의 **향상된 측정을 끄고**, 광고·구글 신호를 끄고, 데이터 보관을 2개월로 두고, `G-`로 시작하는 측정 ID를 `NEXT_PUBLIC_GA_ID`에 넣는다.

## 9. 켜는 순서

1. **배포한 날(D-0)**: 사파리·크롬으로 옮기기는 스위치 없이 바로 켜진다. `NEXT_PUBLIC_PRIVACY_V2_FROM`에 D+8을 넣어 처리방침 위에 '바뀌는 내용'을 띄운다.
2. **D+8**: `NEXT_PUBLIC_SHARE_NO_LOGIN_FROM`, `NEXT_PUBLIC_COUNT_FROM`을 같은 날로(배포할 때 미리 넣어 두면 그날 0시에 저절로 켜진다). 그 전에 표 `0002`와 `STATS_OWNER_ID`.
3. **그 뒤 하나씩**: 실제 폰과 카카오톡 미리보기를 본 뒤 `NEXT_PUBLIC_SHORT_LINKS_FROM`, 측정 ID를 받은 뒤 `NEXT_PUBLIC_GA_ID`·`NEXT_PUBLIC_GA_FROM`.

## 10. 켜기 전에 운영자가 할 일

1. D1 Console에서 `0002_public.sql` 실행(4장)
2. `STATS_OWNER_ID` 넣기(6장)
3. 켜는 날 넣고 다시 배포(1장, 9장). 되돌릴 때는 release를 되돌리지 말고 날짜를 지우고 다시 배포한다. 짧은 링크 열기는 끄지 않는다. 표는 지우지 않는다.
4. 실제 폰(아이폰 사파리·인스타그램, 안드로이드 크롬·인스타그램·카카오톡)에서 공유, 옮기기, 짧은 링크와 카카오톡 미리보기를 본다.
5. 인스타그램 프로필 링크에 `?utm_source=instagram`을 붙인다.
