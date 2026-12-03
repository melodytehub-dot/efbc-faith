-- Messages from the contact form. Email delivery is not connected yet; messages are read in the dashboard.
CREATE TABLE IF NOT EXISTS contact_messages (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  message TEXT NOT NULL,
  submitted_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS contact_messages_submitted ON contact_messages (submitted_at);

-- Bible quiz rounds. Only the name, score, and timing are kept.
CREATE TABLE IF NOT EXISTS quiz_results (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  score INTEGER NOT NULL,
  total INTEGER NOT NULL,
  seconds_used INTEGER NOT NULL,
  timed_out INTEGER NOT NULL DEFAULT 0,
  submitted_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS quiz_results_submitted ON quiz_results (submitted_at);

-- Gallery photos, grouped into albums on the public page.
CREATE TABLE IF NOT EXISTS gallery_items (
  id TEXT PRIMARY KEY,
  photo_key TEXT NOT NULL,
  album TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS gallery_items_album ON gallery_items (album, sort_order);

-- Staff accounts are administrators unless marked as teachers. Teachers only see quiz results.
ALTER TABLE staff_users ADD COLUMN role TEXT NOT NULL DEFAULT 'admin';

-- Questions written by teachers and staff. They are added to the bank in the Bible quiz.
CREATE TABLE IF NOT EXISTS quiz_custom_questions (
  id TEXT PRIMARY KEY,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  wrong_1 TEXT NOT NULL,
  wrong_2 TEXT NOT NULL,
  wrong_3 TEXT NOT NULL,
  author_name TEXT NOT NULL,
  created_at TEXT NOT NULL
);
