const express = require('express');
const pool = require('../config/db');
const authenticateToken = require('../middleware/auth');
const allowRoles = require('../middleware/role');

const router = express.Router();

// GET /api/verify/:token — read vote verification details by token
// Returns only vote_time and election_name — never candidate_id
router.get('/:token', async (req, res) => {
  const { token } = req.params;
  if (!token) {
    return res.status(400).json({ error: 'token is required' });
  }

  try {
    const [rows] = await pool.execute(
      `SELECT v.vote_time, e.title AS election_name, vv.verification_status
       FROM VOTES v
       JOIN ELECTION e ON e.election_id = v.election_id
       JOIN VOTE_VERIFICATION vv ON vv.vote_id = v.vote_id
       WHERE v.vote_token = ?`,
      [token]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Vote not found for this token' });
    }

    const voteRecord = rows[0];

    return res.status(200).json({
      message: 'Vote record found',
      vote_time: voteRecord.vote_time,
      election_name: voteRecord.election_name,
      verification_status: voteRecord.verification_status,
    });
  } catch (err) {
    console.error('Verify vote error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// PATCH /api/verify/:token/status — update verification status (admin only)
router.patch('/:token/status', authenticateToken, allowRoles('admin'), async (req, res) => {
  const { token } = req.params;
  const { status } = req.body;

  if (!token || !status) {
    return res.status(400).json({ error: 'token and status are required' });
  }

  const normalizedStatus = String(status).toUpperCase();
  if (!['VERIFIED', 'INVALID'].includes(normalizedStatus)) {
    return res.status(400).json({ error: 'status must be VERIFIED or INVALID' });
  }

  try {
    const [result] = await pool.execute(
      `UPDATE VOTE_VERIFICATION
       SET verification_status = ?, verified_at = NOW()
       WHERE vote_token = ?`,
      [normalizedStatus, token]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Vote token not found' });
    }

    return res.status(200).json({ message: 'Verification status updated', verification_status: normalizedStatus });
  } catch (err) {
    console.error('Update verify status error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
