CREATE TABLE IF NOT EXISTS work_saves (
  work_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  data_json TEXT NOT NULL,
  size INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (work_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_work_saves_work_updated
  ON work_saves(work_id, updated_at);

CREATE TABLE IF NOT EXISTS work_leaderboard (
  work_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  score REAL NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (work_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_work_leaderboard_work_score
  ON work_leaderboard(work_id, score DESC, updated_at ASC);
