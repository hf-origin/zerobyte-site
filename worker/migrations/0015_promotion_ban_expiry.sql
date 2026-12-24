ALTER TABLE shop_promotions ADD COLUMN ends_at TEXT;

ALTER TABLE users ADD COLUMN ban_expires_at TEXT;
ALTER TABLE users ADD COLUMN ban_previous_role TEXT NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_shop_promotions_ends_at
  ON shop_promotions(ends_at);

CREATE INDEX IF NOT EXISTS idx_users_ban_expires_at
  ON users(ban_expires_at);
