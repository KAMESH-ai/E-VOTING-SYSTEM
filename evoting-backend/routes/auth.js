const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const authenticateToken = require('../middleware/auth');
const allowRoles = require('../middleware/role');
require('dotenv').config();

const router = express.Router();

// POST /api/auth/register
router.post('/register', async (req, res) => {
  const { username, email, password, role } = req.body;
  if (!username || !email || !password) {
    return res.status(400).json({ error: 'username, email, and password are required' });
  }

  if (role && role !== 'voter') {
    return res.status(403).json({ error: 'Public registration is limited to voter accounts' });
  }

  try {
    const passwordHash = await bcrypt.hash(password, 12);
    const [result] = await pool.execute(
      'INSERT INTO USER (username, email, password_hash, role) VALUES (?, ?, ?, ?)',
      [username, email, passwordHash, 'voter']
    );
    return res.status(201).json({ message: 'User registered successfully', user_id: result.insertId });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ error: 'Username or email already exists' });
    }
    console.error('Register error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/auth/register/staff (admin only)
router.post('/register/staff', authenticateToken, allowRoles('admin'), async (req, res) => {
  const { username, email, password, role } = req.body;
  if (!username || !email || !password || !role) {
    return res.status(400).json({ error: 'username, email, password, and role are required' });
  }

  const allowedStaffRoles = ['admin', 'auditor'];
  if (!allowedStaffRoles.includes(role)) {
    return res.status(400).json({ error: `role must be one of: ${allowedStaffRoles.join(', ')}` });
  }

  try {
    const passwordHash = await bcrypt.hash(password, 12);
    const [result] = await pool.execute(
      'INSERT INTO USER (username, email, password_hash, role) VALUES (?, ?, ?, ?)',
      [username, email, passwordHash, role]
    );
    return res.status(201).json({ message: 'Staff user registered successfully', user_id: result.insertId });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ error: 'Username or email already exists' });
    }
    console.error('Staff register error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'email and password are required' });
  }

  try {
    const [rows] = await pool.execute(
      'SELECT user_id, username, email, password_hash, role, is_active FROM USER WHERE email = ?',
      [email]
    );
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const user = rows[0];
    if (!user.is_active) {
      return res.status(403).json({ error: 'Account is deactivated' });
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = jwt.sign(
      { user_id: user.user_id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );
    const sessionTokenHash = crypto.createHash('sha256').update(token).digest('hex');

    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const ipAddress = req.ip || req.connection.remoteAddress || null;

    await pool.execute(
      'INSERT INTO SESSION (user_id, token, ip_address, expires_at) VALUES (?, ?, ?, ?)',
      [user.user_id, sessionTokenHash, ipAddress, expiresAt]
    );

    return res.status(200).json({
      message: 'Login successful',
      token,
      user: { user_id: user.user_id, username: user.username, role: user.role },
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/auth/logout
router.post('/logout', authenticateToken, async (req, res) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ')
    ? authHeader.slice(7)
    : null;

  if (!token) {
    return res.status(400).json({ error: 'Token is required for logout' });
  }

  try {
    const sessionTokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const [result] = await pool.execute(
      'DELETE FROM SESSION WHERE token = ?',
      [sessionTokenHash]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Session not found or already logged out' });
    }
    return res.status(200).json({ message: 'Logged out successfully' });
  } catch (err) {
    console.error('Logout error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
