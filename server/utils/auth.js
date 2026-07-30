// server/utils/auth.js — Password hashing and verification utilities
const crypto = require('crypto');

/**
 * Hashes a plaintext password using PBKDF2 with a random salt.
 * @param {string} password
 * @returns {string} salt:hash format
 */
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
  return `${salt}:${hash}`;
}

/**
 * Verifies a plaintext password against a stored hash.
 * @param {string} password
 * @param {string} storedPassword salt:hash format
 * @returns {boolean} true if match
 */
function verifyPassword(password, storedPassword) {
  if (!storedPassword || !storedPassword.includes(':')) return false;
  const [salt, originalHash] = storedPassword.split(':');
  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
  return hash === originalHash;
}

module.exports = {
  hashPassword,
  verifyPassword
};
