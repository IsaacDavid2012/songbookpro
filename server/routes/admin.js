// server/routes/admin.js — Admin endpoints for account management
const express = require('express');
const db = require('../db');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// GET /api/admin/users — list all registered accounts and their stats
router.get('/users', requireAuth, requireAdmin, (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT 
        u.id, 
        u.username, 
        u.is_admin as isAdmin, 
        u.created_at as createdAt,
        (SELECT COUNT(*) FROM songs s WHERE s.user_id = u.id) as songCount,
        (SELECT COUNT(*) FROM setlists sl WHERE sl.user_id = u.id) as setlistCount
      FROM users u
      ORDER BY u.username COLLATE NOCASE
    `).all();
    res.json(rows);
  } catch (err) {
    console.error('[Admin] GET users error:', err);
    res.status(500).json({ error: 'Failed to fetch accounts list' });
  }
});

// DELETE /api/admin/users/:id — delete a user and all their library data (songs, setlists)
router.delete('/users/:id', requireAuth, requireAdmin, (req, res) => {
  try {
    const targetUserId = req.params.id;

    // Do not allow deleting own account
    if (targetUserId === req.user.userId) {
      return res.status(400).json({ error: 'Cannot delete your own admin account.' });
    }

    // Verify target exists
    const targetUser = db.prepare('SELECT username FROM users WHERE id = ?').get(targetUserId);
    if (!targetUser) {
      return res.status(404).json({ error: 'User not found.' });
    }

    // Delete transaction
    const deleteTransaction = db.transaction(() => {
      db.prepare('DELETE FROM songs WHERE user_id = ?').run(targetUserId);
      db.prepare('DELETE FROM setlists WHERE user_id = ?').run(targetUserId);
      db.prepare('DELETE FROM users WHERE id = ?').run(targetUserId);
    });

    deleteTransaction();
    console.log(`[Admin] Deleted user: ${targetUser.username} (${targetUserId})`);
    res.json({ ok: true });
  } catch (err) {
    console.error('[Admin] DELETE user error:', err);
    res.status(500).json({ error: 'Failed to delete user account' });
  }
});

module.exports = router;
