-- 회원, 로그인 상태, 리스트. 설명은 docs/11_ACCOUNT_DESIGN.md 5장.
-- 고칠 때는 이 파일을 바꾸지 않고 0002_….sql 을 새로 더한다.

CREATE TABLE IF NOT EXISTS users (
  id               TEXT PRIMARY KEY,
  provider         TEXT NOT NULL CHECK (provider IN ('kakao', 'google')),
  provider_user_id TEXT NOT NULL CHECK (length(provider_user_id) BETWEEN 1 AND 255),
  created_at       INTEGER NOT NULL,
  last_seen_at     INTEGER NOT NULL,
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
