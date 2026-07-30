// server/middleware/auth.js — JWT authentication middleware
const jwt = require('jsonwebtoken');

const SECRET = process.env.JWT_SECRET || 'sbpro-jarvis-secret-change-me';

function requireAuth(req, res, next) {
  // Accept token from Authorization header OR ?token= query param (for download links)
  let token = null;
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7);
  } else if (req.query.token) {
    token = req.query.token;
  }
  if (!token) {
    return res.status(401).json({ error: 'Unauthorized — no token provided' });
  }
  try {
    req.user = jwt.verify(token, SECRET);
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token — please log in again' });
  }
}

function requireAdmin(req, res, next) {
  if (!req.user || !req.user.isAdmin) {
    return res.status(403).json({ error: 'Forbidden — Admin access required' });
  }
  next();
}

module.exports = { requireAuth, requireAdmin, SECRET };
