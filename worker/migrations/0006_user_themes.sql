CREATE TABLE IF NOT EXISTS user_themes (
  user_id TEXT NOT NULL,
  theme_id TEXT NOT NULL,
  price_paid INTEGER NOT NULL DEFAULT 0,
  unlocked_at TEXT NOT NULL,
  PRIMARY KEY (user_id, theme_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_user_themes_user ON user_themes(user_id);
