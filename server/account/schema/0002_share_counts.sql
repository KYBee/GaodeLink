-- 로그인 없이 만드는 짧은 공유 링크와 하루 합계. docs/12_SHARE_AND_COUNTS.md

CREATE TABLE IF NOT EXISTS shares (
  id             TEXT PRIMARY KEY CHECK (length(id) = 10),
  name           TEXT NOT NULL DEFAULT '' CHECK (length(name) <= 60),
  place_keys     TEXT NOT NULL CHECK (json_valid(place_keys) AND length(place_keys) <= 20000),
  last_opened_at INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS shares_last_opened ON shares (last_opened_at);

-- 누가 왔는지는 적지 않는다. 날짜마다 합계만 더한다. made 는 그날 새로 만든 링크 수로, 하루 한도를 지킬 때만 쓴다.
CREATE TABLE IF NOT EXISTS daily_counts (
  day            TEXT NOT NULL,
  kind           TEXT NOT NULL CHECK (kind IN ('visit', 'share', 'open', 'made')),
  source         TEXT NOT NULL,
  total          INTEGER NOT NULL DEFAULT 0,
  day_browsers   INTEGER NOT NULL DEFAULT 0,
  month_browsers INTEGER NOT NULL DEFAULT 0,
  all_browsers   INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, kind, source)
) WITHOUT ROWID;
