CREATE TABLE IF NOT EXISTS prayer_requests (
  id TEXT PRIMARY KEY,
  topic TEXT NOT NULL,
  request TEXT NOT NULL,
  requester_name TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  submitted_at TEXT NOT NULL,
  reviewed_at TEXT
);

CREATE INDEX IF NOT EXISTS prayer_requests_status_idx ON prayer_requests (status, submitted_at);
