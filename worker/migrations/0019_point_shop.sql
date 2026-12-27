CREATE TABLE IF NOT EXISTS point_shop_purchases (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  item_key TEXT NOT NULL,
  cost INTEGER NOT NULL,
  context_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_point_shop_purchases_user
  ON point_shop_purchases(user_id, created_at);

CREATE TABLE IF NOT EXISTS point_item_uses (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  item_key TEXT NOT NULL,
  ref TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_point_item_uses_user
  ON point_item_uses(user_id, item_key);

CREATE TABLE IF NOT EXISTS hunt_hints (
  user_id TEXT NOT NULL,
  activity_id TEXT NOT NULL,
  target_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, target_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (target_id) REFERENCES hunt_targets(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_hunt_hints_user_activity
  ON hunt_hints(user_id, activity_id);

CREATE TABLE IF NOT EXISTS user_badges (
  user_id TEXT NOT NULL,
  badge_id TEXT NOT NULL,
  acquired_at TEXT NOT NULL,
  PRIMARY KEY (user_id, badge_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

ALTER TABLE tickets ADD COLUMN urgent INTEGER NOT NULL DEFAULT 0;
