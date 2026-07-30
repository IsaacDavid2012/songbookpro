// server/routes/songs.js — Song CRUD API partitioned by user_id
const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// Helper: parse a DB row into the client-expected shape
function rowToSong(row) {
  return {
    id:     row.id,
    title:  row.title,
    artist: row.artist || '',
    key:    row.key_val || 'C',
    tempo:  row.tempo  || 100,
    tags:   JSON.parse(row.tags || '[]'),
    content: row.content || ''
  };
}

// GET /api/songs — list all songs of current user
router.get('/', requireAuth, (req, res) => {
  try {
    const rows = db.prepare('SELECT * FROM songs WHERE user_id = ? ORDER BY title COLLATE NOCASE').all(req.user.userId);
    res.json(rows.map(rowToSong));
  } catch (err) {
    console.error('[Songs] GET error:', err);
    res.status(500).json({ error: 'Failed to fetch songs' });
  }
});

// POST /api/songs — create or update a song (upsert by id)
router.post('/', requireAuth, (req, res) => {
  try {
    const s = req.body;
    if (!s || !s.id || !s.title) {
      return res.status(400).json({ error: 'Song must have id and title' });
    }
    db.prepare(`
      INSERT INTO songs (id, user_id, title, artist, key_val, tempo, tags, content)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        title      = excluded.title,
        artist     = excluded.artist,
        key_val    = excluded.key_val,
        tempo      = excluded.tempo,
        tags       = excluded.tags,
        content    = excluded.content,
        updated_at = CURRENT_TIMESTAMP
      WHERE songs.user_id = excluded.user_id
    `).run(
      s.id,
      req.user.userId,
      s.title,
      s.artist  || '',
      s.key     || 'C',
      s.tempo   || 100,
      JSON.stringify(s.tags || []),
      s.content || ''
    );
    res.json({ ok: true });
  } catch (err) {
    console.error('[Songs] POST error:', err);
    res.status(500).json({ error: 'Failed to save song' });
  }
});

// DELETE /api/songs/:id — remove a song belonging to current user
router.delete('/:id', requireAuth, (req, res) => {
  try {
    const result = db.prepare('DELETE FROM songs WHERE id = ? AND user_id = ?').run(req.params.id, req.user.userId);
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Song not found or unauthorized' });
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('[Songs] DELETE error:', err);
    res.status(500).json({ error: 'Failed to delete song' });
  }
});

// POST /api/songs/bulk — bulk upsert (used after .sbp import)
router.post('/bulk', requireAuth, (req, res) => {
  try {
    const { songs = [], replace = false } = req.body;

    const upsert = db.prepare(`
      INSERT INTO songs (id, user_id, title, artist, key_val, tempo, tags, content)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        title      = excluded.title,
        artist     = excluded.artist,
        key_val    = excluded.key_val,
        tempo      = excluded.tempo,
        tags       = excluded.tags,
        content    = excluded.content,
        updated_at = CURRENT_TIMESTAMP
      WHERE songs.user_id = excluded.user_id
    `);

    const insertMany = db.transaction((songList) => {
      if (replace) {
        db.prepare('DELETE FROM songs WHERE user_id = ?').run(req.user.userId);
      }
      for (const s of songList) {
        if (!s.id || !s.title) continue;
        upsert.run(
          s.id,
          req.user.userId,
          s.title,
          s.artist  || '',
          s.key     || 'C',
          s.tempo   || 100,
          JSON.stringify(s.tags || []),
          s.content || ''
        );
      }
    });

    insertMany(songs);
    res.json({ ok: true, count: songs.length });
  } catch (err) {
    console.error('[Songs] BULK error:', err);
    res.status(500).json({ error: 'Failed to bulk import songs' });
  }
});

module.exports = router;
