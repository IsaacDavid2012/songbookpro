// server/routes/setlists.js — Setlist CRUD API partitioned by user_id
const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

function rowToSetlist(row) {
  return {
    id:      row.id,
    name:    row.name,
    songIds: JSON.parse(row.song_ids || '[]')
  };
}

// GET /api/setlists — list all setlists of current user
router.get('/', requireAuth, (req, res) => {
  try {
    const rows = db.prepare('SELECT * FROM setlists WHERE user_id = ? ORDER BY name COLLATE NOCASE').all(req.user.userId);
    res.json(rows.map(rowToSetlist));
  } catch (err) {
    console.error('[Setlists] GET error:', err);
    res.status(500).json({ error: 'Failed to fetch setlists' });
  }
});

// POST /api/setlists — create or update (upsert by id)
router.post('/', requireAuth, (req, res) => {
  try {
    const sl = req.body;
    if (!sl || !sl.id || !sl.name) {
      return res.status(400).json({ error: 'Setlist must have id and name' });
    }
    db.prepare(`
      INSERT INTO setlists (id, user_id, name, song_ids)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name       = excluded.name,
        song_ids   = excluded.song_ids,
        updated_at = CURRENT_TIMESTAMP
      WHERE setlists.user_id = excluded.user_id
    `).run(sl.id, req.user.userId, sl.name, JSON.stringify(sl.songIds || []));
    res.json({ ok: true });
  } catch (err) {
    console.error('[Setlists] POST error:', err);
    res.status(500).json({ error: 'Failed to save setlist' });
  }
});

// DELETE /api/setlists/:id — remove a setlist belonging to current user
router.delete('/:id', requireAuth, (req, res) => {
  try {
    const result = db.prepare('DELETE FROM setlists WHERE id = ? AND user_id = ?').run(req.params.id, req.user.userId);
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Setlist not found or unauthorized' });
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('[Setlists] DELETE error:', err);
    res.status(500).json({ error: 'Failed to delete setlist' });
  }
});

// POST /api/setlists/bulk — bulk upsert
router.post('/bulk', requireAuth, (req, res) => {
  try {
    const { setlists = [], replace = false } = req.body;

    const upsert = db.prepare(`
      INSERT INTO setlists (id, user_id, name, song_ids)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name       = excluded.name,
        song_ids   = excluded.song_ids,
        updated_at = CURRENT_TIMESTAMP
      WHERE setlists.user_id = excluded.user_id
    `);

    const insertMany = db.transaction((list) => {
      if (replace) {
        db.prepare('DELETE FROM setlists WHERE user_id = ?').run(req.user.userId);
      }
      for (const sl of list) {
        if (!sl.id || !sl.name) continue;
        upsert.run(sl.id, req.user.userId, sl.name, JSON.stringify(sl.songIds || []));
      }
    });

    insertMany(setlists);
    res.json({ ok: true, count: setlists.length });
  } catch (err) {
    console.error('[Setlists] BULK error:', err);
    res.status(500).json({ error: 'Failed to bulk import setlists' });
  }
});

module.exports = router;
