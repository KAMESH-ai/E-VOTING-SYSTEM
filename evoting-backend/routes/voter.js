const express = require('express');
const pool = require('../config/db');
const authenticateToken = require('../middleware/auth');
const allowRoles = require('../middleware/role');
const { hashVoterIdentity } = require('../utils/crypto');

const router = express.Router();

// POST /api/voter/register — register a voter and link to an election
router.post('/register', authenticateToken, async (req, res) => {
  const { identity, election_id } = req.body;
  if (!identity || !election_id) {
    return res.status(400).json({ error: 'identity and election_id are required' });
  }

  const voterHash = hashVoterIdentity(identity);

  try {
    // Check if election exists
    const [elections] = await pool.execute(
      'SELECT election_id FROM ELECTION WHERE election_id = ?',
      [election_id]
    );
    if (elections.length === 0) {
      return res.status(404).json({ error: 'Election not found' });
    }

    // Upsert VOTER record (same identity hash means same voter)
    let voterId;
    const [existingVoters] = await pool.execute(
      'SELECT voter_id FROM VOTER WHERE voter_hash = ?',
      [voterHash]
    );

    if (existingVoters.length > 0) {
      voterId = existingVoters[0].voter_id;
    } else {
      const [voterResult] = await pool.execute(
        'INSERT INTO VOTER (voter_hash, user_id) VALUES (?, ?)',
        [voterHash, req.user.user_id]
      );
      voterId = voterResult.insertId;
    }

    // Check if already registered for this election
    const [existingReg] = await pool.execute(
      'SELECT registration_id FROM REGISTRATION WHERE voter_id = ? AND election_id = ?',
      [voterId, election_id]
    );
    if (existingReg.length > 0) {
      return res.status(400).json({ error: 'Voter already registered for this election' });
    }

    // Insert REGISTRATION with status PENDING
    const [regResult] = await pool.execute(
      "INSERT INTO REGISTRATION (voter_id, election_id, status) VALUES (?, ?, 'PENDING')",
      [voterId, election_id]
    );

    return res.status(201).json({
      message: 'Voter registered successfully. Awaiting approval.',
      registration_id: regResult.insertId,
      voter_hash: voterHash,
    });
  } catch (err) {
    console.error('Voter register error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/voter/pending/:election_id — list pending registrations for election (admin only)
router.get('/pending/:election_id', authenticateToken, allowRoles('admin'), async (req, res) => {
  const electionId = parseInt(req.params.election_id, 10);
  if (!electionId) {
    return res.status(400).json({ error: 'Valid election_id is required' });
  }

  try {
    const [rows] = await pool.execute(
      `SELECT r.registration_id, r.voter_id, r.election_id, r.status,
              r.registered_at, v.voter_hash
       FROM REGISTRATION r
       JOIN VOTER v ON v.voter_id = r.voter_id
       WHERE r.election_id = ? AND r.status = 'PENDING'
       ORDER BY r.registered_at ASC`,
      [electionId]
    );

    return res.status(200).json(rows);
  } catch (err) {
    console.error('List pending registrations error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// PATCH /api/voter/:voter_id/approve — approve/reject registration for an election (admin only)
router.patch('/:voter_id/approve', authenticateToken, allowRoles('admin'), async (req, res) => {
  const voterId = parseInt(req.params.voter_id, 10);
  const { election_id, status } = req.body;

  if (!voterId || !election_id || !status) {
    return res.status(400).json({ error: 'voter_id, election_id, and status are required' });
  }

  const normalizedStatus = String(status).toUpperCase();
  if (!['APPROVED', 'REJECTED'].includes(normalizedStatus)) {
    return res.status(400).json({ error: 'status must be APPROVED or REJECTED' });
  }

  try {
    const [updateResult] = await pool.execute(
      'UPDATE REGISTRATION SET status = ? WHERE voter_id = ? AND election_id = ?',
      [normalizedStatus, voterId, election_id]
    );

    if (updateResult.affectedRows === 0) {
      return res.status(404).json({ error: 'Registration not found for voter and election' });
    }

    const [rows] = await pool.execute(
      `SELECT r.registration_id, r.voter_id, r.election_id, r.status,
              r.registered_at, v.voter_hash
       FROM REGISTRATION r
       JOIN VOTER v ON v.voter_id = r.voter_id
       WHERE r.voter_id = ? AND r.election_id = ?`,
      [voterId, election_id]
    );

    const actionType = normalizedStatus === 'APPROVED' ? 'VOTER_APPROVED' : 'VOTER_REJECTED';
    const ipAddress = req.ip || req.connection.remoteAddress || null;

    await pool.execute(
      `INSERT INTO AUDIT_LOG (user_id, action_type, table_name, record_id, old_values, new_values, user_role, ip_address)
       VALUES (?, ?, 'REGISTRATION', ?, NULL, ?, 'admin', ?)`,
      [
        req.user.user_id,
        actionType,
        voterId,
        JSON.stringify({ election_id, status: normalizedStatus }),
        ipAddress,
      ]
    );

    return res.status(200).json({
      message: `Registration ${normalizedStatus.toLowerCase()} successfully`,
      registration: rows[0],
    });
  } catch (err) {
    console.error('Approve/reject registration error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/voter/status/:voter_hash — check voting status for a given election
router.get('/status/:voter_hash', authenticateToken, async (req, res) => {
  const { voter_hash } = req.params;
  const { election_id } = req.query;

  if (!election_id) {
    return res.status(400).json({ error: 'election_id query parameter is required' });
  }

  try {
    const [rows] = await pool.execute(
      `SELECT r.status AS registration_status, r.registered_at,
              v.voter_id,
              (SELECT COUNT(*) FROM VOTES vt WHERE vt.voter_id = v.voter_id AND vt.election_id = ?) AS has_voted
       FROM VOTER v
       JOIN REGISTRATION r ON r.voter_id = v.voter_id
       WHERE v.voter_hash = ? AND r.election_id = ?`,
      [election_id, voter_hash, election_id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Voter not found for this election' });
    }

    const row = rows[0];
    return res.status(200).json({
      voter_id: row.voter_id,
      registration_status: row.registration_status,
      registered_at: row.registered_at,
      has_voted: row.has_voted > 0,
    });
  } catch (err) {
    console.error('Voter status error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
