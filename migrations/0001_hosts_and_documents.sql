-- Who's hosting: a person or place running games. Each has its own games, players and settings.
CREATE TABLE hosts (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  -- A reminder question for a forgotten password. Anyone can read it.
  hint TEXT NOT NULL,
  salt TEXT NOT NULL,
  -- The scrambled password, which devices send to prove they know it.
  key TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE UNIQUE INDEX hosts_by_name ON hosts (name COLLATE NOCASE);

-- Everything a host has saved (games, players, prepared bags, settings), as JSON text the server
-- doesn't look inside. The latest change to each one wins.
CREATE TABLE documents (
  host_id TEXT NOT NULL REFERENCES hosts (id),
  kind TEXT NOT NULL,
  id TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  -- Deleted things keep their data, so they can be brought back if needed.
  deleted INTEGER NOT NULL DEFAULT 0,
  data TEXT NOT NULL,
  -- The device that made the latest change: it doesn't need to be sent it back.
  device TEXT NOT NULL,
  -- Goes up with every change in this host, so a device can ask "what's new since 42?".
  seq INTEGER NOT NULL,
  PRIMARY KEY (host_id, kind, id)
);

CREATE INDEX documents_by_seq ON documents (host_id, seq);
