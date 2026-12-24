CREATE TABLE IF NOT EXISTS invite_codes (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  created_by TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  used_at TEXT,
  used_by TEXT
);

CREATE INDEX IF NOT EXISTS idx_invite_codes_created ON invite_codes(created_at);
