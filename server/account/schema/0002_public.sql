-- 로그인 없이 쓰는 공개 API의 표 두 개. 설명은 docs/12_SHARE_AND_COUNTS.md 4장.
-- 배포해도 저절로 만들어지지 않는다. 운영자가 확인한 뒤 D1 Console에서 한 번 실행한다.
-- 표가 없어도 사이트는 그대로 되고, 숫자만 안 쌓이며 짧은 링크 만들기는 503이다.

-- 하루 합계. 누가 왔는지(번호, 쿠키, IP)는 적지 않는다. day 는 한국 날짜(YYYY-MM-DD).
CREATE TABLE IF NOT EXISTS daily_counts (
  day            TEXT NOT NULL,
  kind           TEXT NOT NULL,
  source         TEXT NOT NULL,
  total          INTEGER NOT NULL DEFAULT 0,
  day_browsers   INTEGER NOT NULL DEFAULT 0,
  month_browsers INTEGER NOT NULL DEFAULT 0,
  all_browsers   INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, kind, source)
) WITHOUT ROWID;

-- 짧은 공유 링크(/s/{id}). 누가 만들었는지는 적지 않는다.
CREATE TABLE IF NOT EXISTS shares (
  id             TEXT PRIMARY KEY,
  name           TEXT NOT NULL DEFAULT '' CHECK (length(name) <= 30),
  place_keys     TEXT NOT NULL,
  created_at     INTEGER NOT NULL,
  last_opened_at INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS shares_last_opened ON shares (last_opened_at);
