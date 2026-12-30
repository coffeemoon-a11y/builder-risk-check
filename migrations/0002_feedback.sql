-- The feedback board: groups of similar comments, replies, votes and reports.
CREATE TABLE topics (
  id TEXT PRIMARY KEY,
  created TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',        -- what people are saying, in the moderator's words
  solution TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'listening' CHECK (status IN ('listening', 'proposed', 'doing', 'done', 'no')),
  note TEXT NOT NULL DEFAULT '',        -- what was delivered, or why not
  votes INTEGER NOT NULL DEFAULT 0, yes INTEGER NOT NULL DEFAULT 0, no INTEGER NOT NULL DEFAULT 0
);
ALTER TABLE comments ADD COLUMN topic TEXT NOT NULL DEFAULT '';
ALTER TABLE comments ADD COLUMN parent TEXT NOT NULL DEFAULT '';
ALTER TABLE comments ADD COLUMN reason TEXT NOT NULL DEFAULT '';  -- the moderator's message to the person who wrote it
ALTER TABLE comments ADD COLUMN moved TEXT NOT NULL DEFAULT '';   -- the day it was last approved or hidden
ALTER TABLE comments ADD COLUMN votes INTEGER NOT NULL DEFAULT 0;
CREATE INDEX comments_topic ON comments (topic);
CREATE INDEX comments_parent ON comments (parent);
-- voter is a scrambled copy of a random number kept on the phone. It says nothing about the person.
CREATE TABLE votes (target TEXT NOT NULL, voter TEXT NOT NULL, v INTEGER NOT NULL, PRIMARY KEY (target, voter)) WITHOUT ROWID;
CREATE TABLE reports (id TEXT PRIMARY KEY, created TEXT NOT NULL, target TEXT NOT NULL, why TEXT NOT NULL, body TEXT NOT NULL DEFAULT '');
