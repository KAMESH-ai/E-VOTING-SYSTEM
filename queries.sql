-- =============================================================================
-- E-Voting System - SELECT Statements for All Tables
-- =============================================================================

USE evoting_system;

-- View all users
SELECT * FROM `USER`;

-- View all elections
SELECT * FROM `ELECTION`;

-- View all candidates
SELECT * FROM `CANDIDATE`;

-- View all voters
SELECT * FROM `VOTER`;

-- View all voter registrations
SELECT * FROM `REGISTRATION`;

-- View all votes cast
SELECT * FROM `VOTES`;

-- View all vote verifications
SELECT * FROM `VOTE_VERIFICATION`;

-- View all audit logs
SELECT * FROM `AUDIT_LOG`;

-- View all sessions
SELECT * FROM `SESSION`;

-- View all election results
SELECT * FROM `ELECTION_RESULT`;

-- View all candidate media
SELECT * FROM `CANDIDATE_MEDIA`;

-- View all notifications
SELECT * FROM `NOTIFICATION`;

-- View system configuration
SELECT * FROM `SYSTEM_CONFIG`;

-- =============================================================================
-- USEFUL AGGREGATED QUERIES
-- =============================================================================

-- Users by role
SELECT role, COUNT(*) as total FROM `USER` GROUP BY role;

-- Elections by status
SELECT status, COUNT(*) as total FROM `ELECTION` GROUP BY status;

-- Votes per election
SELECT e.election_id, e.title, COUNT(v.vote_id) as vote_count
FROM `ELECTION` e
LEFT JOIN `VOTES` v ON e.election_id = v.election_id
GROUP BY e.election_id, e.title;

-- Candidates with vote counts
SELECT c.candidate_id, c.full_name, c.party_affiliation, COUNT(v.vote_id) as votes
FROM `CANDIDATE` c
LEFT JOIN `VOTES` v ON c.candidate_id = v.candidate_id
GROUP BY c.candidate_id, c.full_name, c.party_affiliation;

-- Voter registration status
SELECT r.election_id, r.status, COUNT(*) as count
FROM `REGISTRATION` r
GROUP BY r.election_id, r.status;

-- Vote verification status
SELECT verification_status, COUNT(*) as count FROM `VOTE_VERIFICATION`
GROUP BY verification_status;

-- Recent audit activity
SELECT * FROM `AUDIT_LOG`
ORDER BY created_at DESC LIMIT 20;

-- Active sessions
SELECT s.session_id, u.username, u.email, s.created_at, s.expires_at
FROM `SESSION` s
JOIN `USER` u ON s.user_id = u.user_id
WHERE s.expires_at > NOW()
ORDER BY s.created_at DESC;
