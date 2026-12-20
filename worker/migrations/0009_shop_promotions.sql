CREATE TABLE IF NOT EXISTS shop_promotions (
  id TEXT PRIMARY KEY,
  scope TEXT NOT NULL DEFAULT 'all',
  theme_ids_json TEXT NOT NULL DEFAULT '[]',
  discount_percent INTEGER NOT NULL,
  reason TEXT NOT NULL,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_shop_promotions_created ON shop_promotions(created_at);
