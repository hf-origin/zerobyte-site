ALTER TABLE works ADD COLUMN review_status TEXT NOT NULL DEFAULT 'approved';
ALTER TABLE works ADD COLUMN uses_bridge INTEGER NOT NULL DEFAULT 0;
ALTER TABLE works ADD COLUMN bridge_purpose TEXT NOT NULL DEFAULT '';
ALTER TABLE works ADD COLUMN bridge_usage_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE works ADD COLUMN review_note TEXT NOT NULL DEFAULT '';
ALTER TABLE works ADD COLUMN reviewed_by TEXT;
ALTER TABLE works ADD COLUMN reviewed_at TEXT;

CREATE TABLE IF NOT EXISTS work_point_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  work_id TEXT NOT NULL,
  delta INTEGER NOT NULL,
  reason TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_work_point_logs_user_created
  ON work_point_logs(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_work_point_logs_work_user_day
  ON work_point_logs(work_id, user_id, created_at);
