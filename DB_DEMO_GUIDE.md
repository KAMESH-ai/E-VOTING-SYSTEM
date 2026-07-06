# E-Voting DB Demo Guide (Normalization + ACID + Concurrency)

Use this guide in your project demo/viva.

## 1) Normalization (Dependencies and Anomalies)

### 1.1 Functional Dependencies (main tables)
- `USER`: `user_id -> username, email, password_hash, role, is_active, created_at`
- `ELECTION`: `election_id -> title, description, start_date, end_date, status, created_by, created_at`
- `CANDIDATE`: `candidate_id -> election_id, full_name, party_affiliation, bio, photo_url`
- `VOTER`: `voter_id -> voter_hash, user_id, registered_at`
- `REGISTRATION`: `registration_id -> voter_id, election_id, status, registered_at`
- `VOTES`: `vote_id -> election_id, voter_id, candidate_id, vote_token, prev_hash, current_hash, vote_time`
- `VOTE_VERIFICATION`: `verification_id -> vote_id, vote_token, verification_status, verified_at, created_at`
- `ELECTION_RESULT`: `(election_id, candidate_id) -> vote_count, percentage, updated_at`

### 1.2 Why schema is normalized
- 1NF: all attributes are atomic; no repeating groups.
- 2NF: non-key attributes depend on full key.
- 3NF/BCNF: transitive dependencies are separated into dedicated tables (`REGISTRATION`, `VOTE_VERIFICATION`, `SESSION`, `AUDIT_LOG`).
- M:N voter-election relationship is decomposed correctly via `REGISTRATION`.

### 1.3 Anomalies removed
- Insert anomaly removed: can create `USER`, `ELECTION`, `CANDIDATE` independently.
- Update anomaly reduced: role/status stored once in owning table.
- Delete anomaly reduced: vote verification/audit separated from vote row.

### 1.4 Evidence in schema
- PK/UK/FK constraints in [evoting_system.sql](/Users/kamesh/E-Voting%20System/evoting_system.sql:32)
- One-vote-per-election rule: `UNIQUE (voter_id, election_id)` in [evoting_system.sql](/Users/kamesh/E-Voting%20System/evoting_system.sql:131)

## 2) Transaction Management (ACID)

### 2.1 Where implemented
- Full vote-cast flow is transactional in [vote.js](/Users/kamesh/E-Voting%20System/evoting-backend/routes/vote.js:13)
- `BEGIN`: [vote.js](/Users/kamesh/E-Voting%20System/evoting-backend/routes/vote.js:25)
- `COMMIT`: [vote.js](/Users/kamesh/E-Voting%20System/evoting-backend/routes/vote.js:136)
- `ROLLBACK` on failure: [vote.js](/Users/kamesh/E-Voting%20System/evoting-backend/routes/vote.js:144)

### 2.2 ACID mapping
- Atomicity: vote insert + verification insert + audit insert happen together or none.
- Consistency: FK, CHECK, UNIQUE constraints enforce valid state.
- Isolation: row locks (`FOR UPDATE`) used while validating voter/registration/existing vote.
- Durability: committed rows persist in InnoDB.

## 3) Concurrency Control (Locking)

### 3.1 Row-level locking in app code
- `SELECT ... FOR UPDATE` in vote flow:
  - voter row: [vote.js](/Users/kamesh/E-Voting%20System/evoting-backend/routes/vote.js:29)
  - registration row: [vote.js](/Users/kamesh/E-Voting%20System/evoting-backend/routes/vote.js:40)
  - existing vote check: [vote.js](/Users/kamesh/E-Voting%20System/evoting-backend/routes/vote.js:57)

### 3.2 Live demo (2 terminal windows)

#### A) Shared and exclusive row locks

Terminal A:
```sql
mysql --protocol=tcp -h 127.0.0.1 -u root evoting_system
SET autocommit=0;
START TRANSACTION;
SELECT * FROM ELECTION WHERE election_id = 8 FOR SHARE;
```

Terminal B:
```sql
mysql --protocol=tcp -h 127.0.0.1 -u root evoting_system
SET autocommit=0;
START TRANSACTION;
UPDATE ELECTION SET title = CONCAT(title, ' - test') WHERE election_id = 8;
-- this waits until Terminal A commits/rollbacks
```

Then in Terminal A:
```sql
COMMIT;
```

#### B) Exclusive row lock (`FOR UPDATE`)

Terminal A:
```sql
SET autocommit=0;
START TRANSACTION;
SELECT * FROM REGISTRATION WHERE election_id = 8 LIMIT 1 FOR UPDATE;
```

Terminal B:
```sql
SET autocommit=0;
START TRANSACTION;
UPDATE REGISTRATION SET status='APPROVED' WHERE election_id = 8 LIMIT 1;
-- waits due to exclusive lock held by Terminal A
```

Then in Terminal A:
```sql
COMMIT;
```

#### C) Table-level lock demo

Terminal A:
```sql
LOCK TABLES REGISTRATION WRITE;
SELECT COUNT(*) FROM REGISTRATION;
```

Terminal B:
```sql
SELECT COUNT(*) FROM REGISTRATION;
-- blocked while WRITE lock is active
```

Terminal A:
```sql
UNLOCK TABLES;
```

## 4) Viva One-Liners

- "Schema is in 3NF/near-BCNF with PK/UK/FK constraints and bridge tables for many-to-many."
- "Vote casting is a single ACID transaction with rollback on any failure."
- "Concurrency is handled using row-level locks (`FOR UPDATE`) plus unique constraints to prevent double voting."
- "I can demonstrate shared lock, exclusive lock, and table write lock live using two SQL terminals."
