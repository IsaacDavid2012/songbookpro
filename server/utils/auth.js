// server/utils/auth.js — Password hashing and verification utilities
const crypto = require('crypto');

/**
 * Hashes a plaintext password using PBKDF2 with 100,000 iterations and a random salt.
 * @param {string} password
 * @returns {string} salt:hash format
 */
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512').toString('hex');
  return `${salt}:${hash}`;
}

/**
 * Verifies a plaintext password against a stored hash (handles both 100,000 and legacy 1,000 iterations).
 * @param {string} password
 * @param {string} storedPassword salt:hash format
 * @returns {boolean} true if match
 */
function verifyPassword(password, storedPassword) {
  if (!storedPassword || !storedPassword.includes(':')) return false;
  const [salt, originalHash] = storedPassword.split(':');
  
  // Try 100,000 iterations first
  const hash100k = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512').toString('hex');
  if (hash100k === originalHash) return true;

  // Fallback to legacy 1,000 iterations for existing databases
  const hash1k = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
  return hash1k === originalHash;
}

module.exports = {
  hashPassword,
  verifyPassword
};
