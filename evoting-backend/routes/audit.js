const express = require('express');
const pool = require('../config/db');
const authenticateToken = require('../middleware/auth');
const allowRoles = require('../middleware/role');
const { computeVoteHash } = require('../utils/crypto');

const router = express.Router();

// GET /api/audit/logs — return all AUDIT_LOG entries (auditor only)
router.get('/logs', authenticateToken, allowRoles('auditor', 'admin'), async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT al.log_id, al.user_id, u.username, al.action_type, al.table_name,
              al.record_id, al.old_values, al.new_values, al.user_role, al.ip_address, al.created_at
       FROM AUDIT_LOG al
       LEFT JOIN USER u ON u.user_id = al.user_id
       ORDER BY al.created_at DESC`
    );
    return res.status(200).json(rows);
  } catch (err) {
    console.error('Audit logs error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/audit/verify-chain/:election_id — verify vote hash chain integrity
router.get('/verify-chain/:election_id', authenticateToken, allowRoles('auditor', 'admin'), async (req, res) => {
  const electionId = parseInt(req.params.election_id, 10);

  try {
    const [votes] = await pool.execute(
      `SELECT vote_id, election_id, candidate_id, vote_token, prev_hash, current_hash,
              DATE_FORMAT(vote_time, '%Y-%m-%d %H:%i:%s') AS vote_time_canonical
       FROM VOTES
       WHERE election_id = ?
       ORDER BY vote_id ASC`,
      [electionId]
    );

    if (votes.length === 0) {
      return res.status(200).json({ valid: true, message: 'No votes found for this election', total_votes: 0 });
    }

    const brokenAt = [];
    let expectedPrevHash = '0'.repeat(64);

    for (const vote of votes) {
      // Verify prev_hash linkage
      if (vote.prev_hash !== expectedPrevHash) {
        brokenAt.push({ vote_id: vote.vote_id, reason: 'prev_hash mismatch' });
      }

      // Recompute the hash
      const recomputed = computeVoteHash(
        vote.vote_id,
        vote.election_id,
        vote.candidate_id,
        vote.vote_token,
        vote.prev_hash,
        vote.vote_time_canonical
      );

      if (recomputed !== vote.current_hash) {
        brokenAt.push({ vote_id: vote.vote_id, reason: 'current_hash mismatch' });
      }

      expectedPrevHash = vote.current_hash;
    }

    if (brokenAt.length > 0) {
      return res.status(200).json({ valid: false, broken_at: brokenAt, total_votes: votes.length });
    }

    return res.status(200).json({ valid: true, total_votes: votes.length, message: 'Vote chain integrity verified successfully' });
  } catch (err) {
    console.error('Verify chain error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
