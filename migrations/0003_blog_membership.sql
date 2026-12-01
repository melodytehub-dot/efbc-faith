-- Blog articles written from the admin dashboard. Body is plain text; blank lines separate paragraphs.
CREATE TABLE IF NOT EXISTS blog_posts (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  excerpt TEXT,
  body TEXT NOT NULL,
  cover_key TEXT,
  published INTEGER NOT NULL DEFAULT 0,
  published_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS blog_posts_published ON blog_posts (published, published_at);

-- Membership applications from the website form. The full answers are kept as JSON.
CREATE TABLE IF NOT EXISTS membership_applications (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  email TEXT,
  answers TEXT NOT NULL,
  submitted_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS membership_submitted ON membership_applications (submitted_at);
