const express = require('express');
const pool = require('../config/db');
const authenticateToken = require('../middleware/auth');
const allowRoles = require('../middleware/role');

const router = express.Router();

// GET /api/elections — all elections (admin + auditor)
router.get('/', authenticateToken, allowRoles('admin', 'auditor'), async (req, res) => {
  try {
    const [rows] = await pool.execute(
      'SELECT election_id, title, description, start_date, end_date, status, created_by, created_at FROM ELECTION'
    );
    return res.status(200).json(rows);
  } catch (err) {
    console.error('Get elections error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/elections/active — active elections (all authenticated roles)
router.get('/active', authenticateToken, async (req, res) => {
  try {
    const [rows] = await pool.execute(
      "SELECT election_id, title, description, start_date, end_date, status FROM ELECTION WHERE status = 'ACTIVE'"
    );
    return res.status(200).json(rows);
  } catch (err) {
    console.error('Get active elections error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/elections — create election (admin only)
router.post('/', authenticateToken, allowRoles('admin'), async (req, res) => {
  const { title, description, start_date, end_date } = req.body;
  if (!title || !start_date || !end_date) {
    return res.status(400).json({ error: 'title, start_date, and end_date are required' });
  }

  try {
    const [result] = await pool.execute(
      "INSERT INTO ELECTION (title, description, start_date, end_date, status, created_by) VALUES (?, ?, ?, ?, 'DRAFT', ?)",
      [title, description || null, start_date, end_date, req.user.user_id]
    );
    return res.status(201).json({ message: 'Election created', election_id: result.insertId });
  } catch (err) {
    console.error('Create election error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// PATCH /api/elections/:id/status — update status (admin only)
router.patch('/:id/status', authenticateToken, allowRoles('admin'), async (req, res) => {
  const electionId = parseInt(req.params.id, 10);
  const { status } = req.body;

  const allowedStatuses = ['ACTIVE', 'ENDED'];
  if (!status || !allowedStatuses.includes(status)) {
    return res.status(400).json({ error: `status must be one of: ${allowedStatuses.join(', ')}` });
  }

  try {
    const [rows] = await pool.execute(
      'SELECT election_id, status FROM ELECTION WHERE election_id = ?',
      [electionId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Election not found' });
    }

    const oldStatus = rows[0].status;

    const [result] = await pool.execute(
      'UPDATE ELECTION SET status = ? WHERE election_id = ?',
      [status, electionId]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Election not found' });
    }

    // Log to AUDIT_LOG
    const ipAddress = req.ip || req.connection.remoteAddress || null;
    await pool.execute(
      `INSERT INTO AUDIT_LOG (user_id, action_type, table_name, record_id, old_values, new_values, user_role, ip_address)
       VALUES (?, 'UPDATE', 'ELECTION', ?, ?, ?, ?, ?)`,
      [
        req.user.user_id,
        electionId,
        JSON.stringify({ status: oldStatus }),
        JSON.stringify({ status }),
        req.user.role,
        ipAddress,
      ]
    );

    return res.status(200).json({ message: `Election status updated to ${status}` });
  } catch (err) {
    console.error('Update election status error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
