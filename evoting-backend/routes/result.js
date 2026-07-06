const express = require('express');
const pool = require('../config/db');
const authenticateToken = require('../middleware/auth');
const allowRoles = require('../middleware/role');

const router = express.Router();

// GET /api/results/:election_id — compute and store election results (admin only)
router.get('/:election_id', authenticateToken, allowRoles('admin'), async (req, res) => {
  const electionId = parseInt(req.params.election_id, 10);
  if (!Number.isInteger(electionId) || electionId <= 0) {
    return res.status(400).json({ error: 'Valid election_id is required' });
  }

  try {
    // Verify election exists
    const [elections] = await pool.execute(
      'SELECT election_id, title, status FROM ELECTION WHERE election_id = ?',
      [electionId]
    );
    if (elections.length === 0) {
      return res.status(404).json({ error: 'Election not found' });
    }
    if (elections[0].status !== 'ENDED') {
      return res.status(409).json({ error: 'Election results are available only after election status is ENDED' });
    }

    // Count total votes for this election
    const [totalRows] = await pool.execute(
      'SELECT COUNT(*) AS total FROM VOTES WHERE election_id = ?',
      [electionId]
    );
    const totalVotes = totalRows[0].total;

    // Group votes by candidate
    const [results] = await pool.execute(
      `SELECT c.candidate_id, c.full_name, c.party_affiliation,
              COUNT(v.vote_id) AS vote_count
       FROM CANDIDATE c
       LEFT JOIN VOTES v ON v.candidate_id = c.candidate_id AND v.election_id = ?
       WHERE c.election_id = ?
       GROUP BY c.candidate_id, c.full_name, c.party_affiliation
       ORDER BY vote_count DESC`,
      [electionId, electionId]
    );

    // Upsert results into ELECTION_RESULT
    for (const row of results) {
      const percentage = totalVotes > 0
        ? parseFloat(((row.vote_count / totalVotes) * 100).toFixed(2))
        : 0;

      await pool.execute(
        `INSERT INTO ELECTION_RESULT (election_id, candidate_id, vote_count, percentage)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE vote_count = VALUES(vote_count), percentage = VALUES(percentage)`,
        [electionId, row.candidate_id, row.vote_count, percentage]
      );

      row.percentage = percentage;
    }

    return res.status(200).json({
      election_id: electionId,
      election_title: elections[0].title,
      total_votes: totalVotes,
      results,
    });
  } catch (err) {
    console.error('Results error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
