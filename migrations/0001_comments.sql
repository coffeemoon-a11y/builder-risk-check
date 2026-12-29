CREATE TABLE comments (
  id TEXT PRIMARY KEY,
  created TEXT NOT NULL,               -- the day only
  kind TEXT NOT NULL,
  body TEXT NOT NULL,
  level TEXT,                          -- the risk level shown, if the person chose to send it
  signs TEXT NOT NULL DEFAULT '[]',
  flags TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'public', 'hidden')),
  token_hash TEXT NOT NULL
);
CREATE INDEX comments_status ON comments (status, created);
