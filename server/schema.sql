-- SongBook Pro Database Schema (SQLite3)
-- WAL mode enabled by default: PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS users (
  id          TEXT    PRIMARY KEY,
  username    TEXT    UNIQUE NOT NULL,
  password    TEXT    NOT NULL, -- PBKDF2 hash format: salt:hash
  is_admin    INTEGER DEFAULT 0,
  created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS songs (
  id          TEXT    PRIMARY KEY,
  user_id     TEXT    NOT NULL,
  title       TEXT    NOT NULL,
  artist      TEXT    DEFAULT '',
  key_val     TEXT    DEFAULT 'C',
  tempo       INTEGER DEFAULT 100,
  tags        TEXT    DEFAULT '[]',
  content     TEXT    DEFAULT '',
  created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS setlists (
  id          TEXT    PRIMARY KEY,
  user_id     TEXT    NOT NULL,
  name        TEXT    NOT NULL,
  song_ids    TEXT    DEFAULT '[]',
  created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Performance & Isolation Indexes
CREATE INDEX IF NOT EXISTS idx_songs_user ON songs(user_id);
CREATE INDEX IF NOT EXISTS idx_songs_user_title ON songs(user_id, title COLLATE NOCASE);
CREATE INDEX IF NOT EXISTS idx_setlists_user ON setlists(user_id);
