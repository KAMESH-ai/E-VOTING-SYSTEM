const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const pool = require('../config/db');
require('dotenv').config();

async function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ')
    ? authHeader.slice(7)
    : null;

  if (!token) {
    return res.status(401).json({ error: 'Access token missing' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const sessionTokenHash = crypto.createHash('sha256').update(token).digest('hex');

    const [sessions] = await pool.execute(
      'SELECT session_id FROM SESSION WHERE token = ? AND expires_at > NOW() LIMIT 1',
      [sessionTokenHash]
    );

    if (sessions.length === 0) {
      return res.status(401).json({ error: 'Session is invalid or expired' });
    }

    req.user = { user_id: decoded.user_id, role: decoded.role };
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

module.exports = authenticateToken;
