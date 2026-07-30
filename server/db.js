// server/db.js — SQLite database setup using better-sqlite3
const Database = require('better-sqlite3');
const path = require('path');
const crypto = require('crypto');
const { hashPassword } = require('./utils/auth');

const DB_PATH = path.join(__dirname, '..', 'songs.db');
const db = new Database(DB_PATH);

// Enable WAL mode for better concurrent read performance
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.pragma('busy_timeout = 5000');       // wait up to 5s if DB is locked
db.pragma('wal_autocheckpoint = 1000'); // checkpoint every 1000 pages (~4 MB)

// Initialize schema
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id          TEXT    PRIMARY KEY,
    username    TEXT    UNIQUE NOT NULL,
    password    TEXT    NOT NULL,
    is_admin    INTEGER DEFAULT 0,
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS songs (
    id          TEXT    PRIMARY KEY,
    title       TEXT    NOT NULL,
    artist      TEXT    DEFAULT '',
    key_val     TEXT    DEFAULT 'C',
    tempo       INTEGER DEFAULT 100,
    tags        TEXT    DEFAULT '[]',
    content     TEXT    DEFAULT '',
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS setlists (
    id          TEXT    PRIMARY KEY,
    name        TEXT    NOT NULL,
    song_ids    TEXT    DEFAULT '[]',
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

// --- Migrations: Add user_id to songs & setlists if missing ---
try {
  db.prepare('SELECT user_id FROM songs LIMIT 1').get();
} catch (err) {
  console.log('[Migration] Adding user_id column to songs table...');
  db.exec('ALTER TABLE songs ADD COLUMN user_id TEXT');
  db.exec('CREATE INDEX IF NOT EXISTS idx_songs_user ON songs(user_id)');
}

try {
  db.prepare('SELECT user_id FROM setlists LIMIT 1').get();
} catch (err) {
  console.log('[Migration] Adding user_id column to setlists table...');
  db.exec('ALTER TABLE setlists ADD COLUMN user_id TEXT');
  db.exec('CREATE INDEX IF NOT EXISTS idx_setlists_user ON setlists(user_id)');
}

// --- Seeding: Ensure default users exist ---
const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get().count;
if (userCount === 0) {
  console.log('[Seed] Seeding default users (Isaac and admin)...');
  const isaacId = crypto.randomBytes(16).toString('hex');
  const adminId = crypto.randomBytes(16).toString('hex');

  const insertUser = db.prepare('INSERT INTO users (id, username, password, is_admin) VALUES (?, ?, ?, ?)');
  insertUser.run(isaacId, 'Isaac', hashPassword('IDC-201Two'), 0);
  insertUser.run(adminId, 'admin', hashPassword('IDC-201Two'), 1);

  console.log(`[Seed] Created user Isaac (${isaacId}) and admin (${adminId})`);
}

// Ensure all existing orphaned songs/setlists (from when the app was single-user) are assigned to Isaac
const isaacUser = db.prepare("SELECT id FROM users WHERE username = 'Isaac'").get();
if (isaacUser) {
  const songsMigrated = db.prepare('UPDATE songs SET user_id = ? WHERE user_id IS NULL').run(isaacUser.id).changes;
  const setlistsMigrated = db.prepare('UPDATE setlists SET user_id = ? WHERE user_id IS NULL').run(isaacUser.id).changes;
  if (songsMigrated > 0 || setlistsMigrated > 0) {
    console.log(`[Migration] Assigned ${songsMigrated} songs and ${setlistsMigrated} setlists to Isaac.`);
  }
}

console.log(`SQLite DB ready at: ${DB_PATH}`);
module.exports = db;
