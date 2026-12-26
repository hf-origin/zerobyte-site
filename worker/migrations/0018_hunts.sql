CREATE TABLE IF NOT EXISTS hunt_activities (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  reward_type TEXT NOT NULL,
  reward_points INTEGER NOT NULL DEFAULT 0,
  reward_theme_id TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  ends_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_hunt_activities_created
  ON hunt_activities(created_at);

CREATE TABLE IF NOT EXISTS hunt_targets (
  id TEXT PRIMARY KEY,
  activity_id TEXT NOT NULL,
  content_type TEXT NOT NULL,
  content TEXT NOT NULL,
  placement TEXT NOT NULL DEFAULT 'random',
  created_at TEXT NOT NULL,
  FOREIGN KEY (activity_id) REFERENCES hunt_activities(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_hunt_targets_activity
  ON hunt_targets(activity_id);

CREATE TABLE IF NOT EXISTS hunt_finds (
  user_id TEXT NOT NULL,
  activity_id TEXT NOT NULL,
  target_id TEXT NOT NULL,
  found_at TEXT NOT NULL,
  PRIMARY KEY (user_id, activity_id, target_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (activity_id) REFERENCES hunt_activities(id) ON DELETE CASCADE,
  FOREIGN KEY (target_id) REFERENCES hunt_targets(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS hunt_completions (
  user_id TEXT NOT NULL,
  activity_id TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  reward_type TEXT NOT NULL,
  reward_points INTEGER NOT NULL DEFAULT 0,
  reward_theme_id TEXT NOT NULL DEFAULT '',
  completed_at TEXT NOT NULL,
  PRIMARY KEY (user_id, activity_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_hunt_completions_user
  ON hunt_completions(user_id, completed_at);
