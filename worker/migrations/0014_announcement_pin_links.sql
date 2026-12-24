ALTER TABLE announcements ADD COLUMN pinned INTEGER NOT NULL DEFAULT 0;
ALTER TABLE announcements ADD COLUMN link_url TEXT NOT NULL DEFAULT '';
ALTER TABLE announcements ADD COLUMN link_label_zh TEXT NOT NULL DEFAULT '';
ALTER TABLE announcements ADD COLUMN link_label_en TEXT NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_announcements_pinned_created
  ON announcements(pinned, created_at DESC);
