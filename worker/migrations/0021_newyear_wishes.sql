CREATE TABLE IF NOT EXISTS newyear_wishes (
  user_id TEXT PRIMARY KEY,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_newyear_wishes_updated
  ON newyear_wishes(updated_at);
