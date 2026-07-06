const express = require('express');
const crypto = require('crypto');
const pool = require('../config/db');
const authenticateToken = require('../middleware/auth');
const { computeVoteHash, hashVoterIdentity } = require('../utils/crypto');

const router = express.Router();

function toMysqlSecondUtc(date = new Date()) {
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

// POST /api/vote — cast a vote (full MySQL transaction)
router.post('/', authenticateToken, async (req, res) => {
  const { identity, election_id, candidate_id } = req.body;

  if (!identity || !election_id || !candidate_id) {
    return res.status(400).json({ error: 'identity, election_id, and candidate_id are required' });
  }

  const voterHash = hashVoterIdentity(identity);
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    // 1. Look up VOTER by hash
    const [voters] = await conn.execute(
      'SELECT voter_id FROM VOTER WHERE voter_hash = ? FOR UPDATE',
      [voterHash]
    );
    if (voters.length === 0) {
      await conn.rollback();
      return res.status(404).json({ error: 'Voter not found. Please register first.' });
    }
    const voterId = voters[0].voter_id;

    // 2. Check REGISTRATION — must be APPROVED for this election
    const [registrations] = await conn.execute(
      "SELECT registration_id, status FROM REGISTRATION WHERE voter_id = ? AND election_id = ? FOR UPDATE",
      [voterId, election_id]
    );
    if (registrations.length === 0) {
      await conn.rollback();
      return res.status(403).json({ error: 'Voter is not registered for this election' });
    }
    const registrationStatus = String(registrations[0].status || '').toUpperCase();
    if (registrationStatus !== 'APPROVED') {
      await conn.rollback();
      return res.status(403).json({
        error: `Voter registration is not approved (current status: ${registrations[0].status})`,
      });
    }

    // 3. Check VOTES — reject if already voted
    const [existingVotes] = await conn.execute(
      'SELECT vote_id FROM VOTES WHERE voter_id = ? AND election_id = ? FOR UPDATE',
      [voterId, election_id]
    );
    if (existingVotes.length > 0) {
      await conn.rollback();
      return res.status(409).json({ error: 'Voter has already cast a vote in this election' });
    }

    // 4. Verify election is ACTIVE and candidate belongs to it
    const [elections] = await conn.execute(
      "SELECT status FROM ELECTION WHERE election_id = ?",
      [election_id]
    );
    if (elections.length === 0) {
      await conn.rollback();
      return res.status(404).json({ error: 'Election not found' });
    }
    if (elections[0].status !== 'ACTIVE') {
      await conn.rollback();
      return res.status(400).json({ error: 'Election is not currently active' });
    }

    const [candidates] = await conn.execute(
      'SELECT candidate_id FROM CANDIDATE WHERE candidate_id = ? AND election_id = ?',
      [candidate_id, election_id]
    );
    if (candidates.length === 0) {
      await conn.rollback();
      return res.status(404).json({ error: 'Candidate not found for this election' });
    }

    // 5. Get previous vote's hash (for chain), or use 64 zeros
    const [lastVotes] = await conn.execute(
      'SELECT current_hash FROM VOTES WHERE election_id = ? ORDER BY vote_id DESC LIMIT 1',
      [election_id]
    );
    const prevHash = lastVotes.length > 0 ? lastVotes[0].current_hash : '0'.repeat(64);

    // 6. Generate vote token (receipt)
    const voteToken = crypto.randomBytes(32).toString('hex');

    // 7. Insert into VOTES (get the new vote_id)
    const voteTime = toMysqlSecondUtc();
    // We need the vote_id to compute the hash, so insert first with placeholder hash,
    // then update with the real hash.
    const [voteResult] = await conn.execute(
      'INSERT INTO VOTES (election_id, voter_id, candidate_id, vote_token, prev_hash, current_hash, vote_time) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [election_id, voterId, candidate_id, voteToken, prevHash, '0'.repeat(64), voteTime]
    );
    const voteId = voteResult.insertId;

    // 8. Compute actual hash now that we have vote_id
    const currentHash = computeVoteHash(voteId, election_id, candidate_id, voteToken, prevHash, voteTime);

    // 9. Update the vote row with the real hash
    await conn.execute(
      'UPDATE VOTES SET current_hash = ? WHERE vote_id = ?',
      [currentHash, voteId]
    );

    // 10. Insert into VOTE_VERIFICATION
    await conn.execute(
      "INSERT INTO VOTE_VERIFICATION (vote_id, vote_token, verification_status) VALUES (?, ?, 'PENDING')",
      [voteId, voteToken]
    );

    // 11. Log to AUDIT_LOG
    const ipAddress = req.ip || req.connection.remoteAddress || null;
    await conn.execute(
      `INSERT INTO AUDIT_LOG (user_id, action_type, table_name, record_id, new_values, user_role, ip_address)
       VALUES (?, 'INSERT', 'VOTES', ?, ?, 'voter', ?)`,
      [
        req.user.user_id,
        voteId,
        JSON.stringify({ election_id, voter_id: voterId }),
        ipAddress,
      ]
    );

    await conn.commit();

    return res.status(201).json({
      message: 'Vote cast successfully',
      vote_token: voteToken,
      receipt: 'Keep this token to verify your vote later.',
    });
  } catch (err) {
    await conn.rollback();
    console.error('Vote casting error:', err);
    return res.status(500).json({ error: 'Internal server error — vote was not recorded' });
  } finally {
    conn.release();
  }
});

module.exports = router;
