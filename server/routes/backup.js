// server/routes/backup.js — Partitioned database export
const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// GET /api/export/backup — download user-specific JSON backup
router.get('/export/backup', requireAuth, (req, res) => {
  try {
    const songs = db.prepare('SELECT * FROM songs WHERE user_id = ? ORDER BY title COLLATE NOCASE').all(req.user.userId).map(row => ({
      id:      row.id,
      title:   row.title,
      artist:  row.artist || '',
      key:     row.key_val || 'C',
      tempo:   row.tempo || 100,
      tags:    JSON.parse(row.tags || '[]'),
      content: row.content || ''
    }));

    const setlists = db.prepare('SELECT * FROM setlists WHERE user_id = ? ORDER BY name COLLATE NOCASE').all(req.user.userId).map(row => ({
      id:      row.id,
      name:    row.name,
      songIds: JSON.parse(row.song_ids || '[]')
    }));

    const backup = {
      version: '2.0',
      exportedAt: new Date().toISOString(),
      songs,
      setlists
    };

    const filename = `songbookpro_backup_${Date.now()}.json`;
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Type', 'application/json');
    res.json(backup);
  } catch (err) {
    console.error('[Backup] Export error:', err);
    res.status(500).json({ error: 'Failed to export backup' });
  }
});

// GET /api/stats — user database stats
router.get('/stats', requireAuth, (req, res) => {
  try {
    const songCount    = db.prepare('SELECT COUNT(*) as count FROM songs WHERE user_id = ?').get(req.user.userId).count;
    const setlistCount = db.prepare('SELECT COUNT(*) as count FROM setlists WHERE user_id = ?').get(req.user.userId).count;
    res.json({ songs: songCount, setlists: setlistCount });
  } catch (err) {
    res.status(500).json({ error: 'Failed to get stats' });
  }
});

module.exports = router;
