// server/routes/auth.js — Login, Registration, & token verification
const express = require('express');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const db = require('../db');
const { hashPassword, verifyPassword } = require('../utils/auth');
const { requireAuth, SECRET } = require('../middleware/auth');

const router = express.Router();

// POST /api/auth/register — sign up a new user
router.post('/register', (req, res) => {
  try {
    const { username, password } = req.body || {};
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }
    const cleanUsername = username.trim();
    if (cleanUsername.length < 2) {
      return res.status(400).json({ error: 'Username must be at least 2 characters long' });
    }
    if (password.length < 4) {
      return res.status(400).json({ error: 'Password must be at least 4 characters long' });
    }

    // Check if user already exists
    const existing = db.prepare('SELECT id FROM users WHERE LOWER(username) = LOWER(?)').get(cleanUsername);
    if (existing) {
      return res.status(400).json({ error: 'Username is already taken' });
    }

    // Create user
    const userId = crypto.randomBytes(16).toString('hex');
    const pwdHash = hashPassword(password);
    db.prepare('INSERT INTO users (id, username, password, is_admin) VALUES (?, ?, ?, 0)').run(userId, cleanUsername, pwdHash);

    console.log(`[Auth] Registered new user: ${cleanUsername} (${userId})`);

    // Issue token
    const token = jwt.sign({ userId, username: cleanUsername, isAdmin: 0 }, SECRET, { expiresIn: '30d' });
    res.json({ token, username: cleanUsername, isAdmin: false });
  } catch (err) {
    console.error('[Auth] Registration error:', err);
    res.status(500).json({ error: 'Registration failed' });
  }
});

// POST /api/auth/login
router.post('/login', (req, res) => {
  try {
    const { username, password } = req.body || {};

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    const cleanUsername = username.trim();
    const user = db.prepare('SELECT * FROM users WHERE LOWER(username) = LOWER(?)').get(cleanUsername);

    if (user && verifyPassword(password, user.password)) {
      // Issue a 30-day token with userId and isAdmin flag
      const token = jwt.sign(
        { userId: user.id, username: user.username, isAdmin: !!user.is_admin },
        SECRET,
        { expiresIn: '30d' }
      );
      console.log(`[Auth] Login successful for: ${user.username}`);
      res.json({ token, username: user.username, isAdmin: !!user.is_admin });
    } else {
      console.warn(`[Auth] Failed login attempt for user: ${cleanUsername}`);
      res.status(401).json({ error: 'Invalid credentials' });
    }
  } catch (err) {
    console.error('[Auth] Login error:', err);
    res.status(500).json({ error: 'Login failed' });
  }
});

// GET /api/auth/verify — check if current token is still valid
router.get('/verify', requireAuth, (req, res) => {
  res.json({
    valid: true,
    user: req.user.username,
    userId: req.user.userId,
    isAdmin: !!req.user.isAdmin
  });
});

module.exports = router;
