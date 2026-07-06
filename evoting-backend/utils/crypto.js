const crypto = require('crypto');
require('dotenv').config();

/**
 * Compute SHA-256 vote hash for blockchain-style chaining.
 * All fields are concatenated before hashing.
 */
function computeVoteHash(voteId, electionId, candidateId, voteToken, prevHash, voteTime) {
  const raw = `${voteId}${electionId}${candidateId}${voteToken}${prevHash}${voteTime}`;
  return crypto.createHash('sha256').update(raw).digest('hex');
}

/**
 * Hash a voter identity string with VOTER_SALT for anonymisation.
 */
function hashVoterIdentity(identity) {
  const salt = process.env.VOTER_SALT || '';
  return crypto.createHash('sha256').update(identity + salt).digest('hex');
}

module.exports = { computeVoteHash, hashVoterIdentity };
