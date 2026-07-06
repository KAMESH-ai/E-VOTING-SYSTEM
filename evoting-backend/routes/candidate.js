const express = require('express');
const pool = require('../config/db');
const authenticateToken = require('../middleware/auth');
const allowRoles = require('../middleware/role');

const router = express.Router({ mergeParams: true });

// GET /api/elections/:id/candidates — list candidates for an election
router.get('/', authenticateToken, async (req, res) => {
  const electionId = parseInt(req.params.id, 10);
  try {
    const [rows] = await pool.execute(
      `SELECT c.candidate_id, c.full_name, c.party_affiliation, c.bio, c.photo_url, c.election_id
       FROM CANDIDATE c
       WHERE c.election_id = ?`,
      [electionId]
    );
    return res.status(200).json(rows);
  } catch (err) {
    console.error('List candidates error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/elections/:id/candidates — add candidate (admin only)
router.post('/', authenticateToken, allowRoles('admin'), async (req, res) => {
  const electionId = parseInt(req.params.id, 10);
  const { full_name, party_affiliation, bio, photo_url } = req.body;

  if (!full_name) {
    return res.status(400).json({ error: 'full_name is required' });
  }

  try {
    // Verify election exists
    const [elections] = await pool.execute(
      'SELECT election_id FROM ELECTION WHERE election_id = ?',
      [electionId]
    );
    if (elections.length === 0) {
      return res.status(404).json({ error: 'Election not found' });
    }

    const [result] = await pool.execute(
      'INSERT INTO CANDIDATE (election_id, full_name, party_affiliation, bio, photo_url) VALUES (?, ?, ?, ?, ?)',
      [electionId, full_name, party_affiliation || null, bio || null, photo_url || null]
    );
    return res.status(201).json({ message: 'Candidate added', candidate_id: result.insertId });
  } catch (err) {
    console.error('Add candidate error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
