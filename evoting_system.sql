-- =============================================================================
-- E-Voting System (Backend-Compatible MySQL Schema)
-- =============================================================================

CREATE DATABASE IF NOT EXISTS evoting_system
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE evoting_system;

SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS NOTIFICATION;
DROP TABLE IF EXISTS CANDIDATE_MEDIA;
DROP TABLE IF EXISTS SYSTEM_CONFIG;
DROP TABLE IF EXISTS ELECTION_RESULT;
DROP TABLE IF EXISTS AUDIT_LOG;
DROP TABLE IF EXISTS VOTE_VERIFICATION;
DROP TABLE IF EXISTS VOTES;
DROP TABLE IF EXISTS REGISTRATION;
DROP TABLE IF EXISTS VOTER;
DROP TABLE IF EXISTS CANDIDATE;
DROP TABLE IF EXISTS ELECTION;
DROP TABLE IF EXISTS SESSION;
DROP TABLE IF EXISTS USER;

SET FOREIGN_KEY_CHECKS = 1;

-- -----------------------------------------------------------------------------
-- USER
-- -----------------------------------------------------------------------------
CREATE TABLE USER (
  user_id INT NOT NULL AUTO_INCREMENT,
  username VARCHAR(100) NOT NULL,
  email VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('voter', 'admin', 'auditor') NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  UNIQUE KEY uq_user_username (username),
  UNIQUE KEY uq_user_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- ELECTION
-- -----------------------------------------------------------------------------
CREATE TABLE ELECTION (
  election_id INT NOT NULL AUTO_INCREMENT,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  start_date DATETIME NOT NULL,
  end_date DATETIME NOT NULL,
  status ENUM('DRAFT', 'ACTIVE', 'ENDED') NOT NULL DEFAULT 'DRAFT',
  created_by INT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (election_id),
  CONSTRAINT fk_election_created_by FOREIGN KEY (created_by)
    REFERENCES USER(user_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_election_dates CHECK (start_date < end_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- CANDIDATE
-- -----------------------------------------------------------------------------
CREATE TABLE CANDIDATE (
  candidate_id INT NOT NULL AUTO_INCREMENT,
  election_id INT NOT NULL,
  full_name VARCHAR(255) NOT NULL,
  party_affiliation VARCHAR(255),
  bio TEXT,
  photo_url VARCHAR(500),
  PRIMARY KEY (candidate_id),
  CONSTRAINT fk_candidate_election FOREIGN KEY (election_id)
    REFERENCES ELECTION(election_id)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- VOTER
-- -----------------------------------------------------------------------------
CREATE TABLE VOTER (
  voter_id INT NOT NULL AUTO_INCREMENT,
  voter_hash VARCHAR(64) NOT NULL,
  user_id INT,
  registered_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (voter_id),
  UNIQUE KEY uq_voter_hash (voter_hash),
  KEY idx_voter_user_id (user_id),
  CONSTRAINT fk_voter_user FOREIGN KEY (user_id)
    REFERENCES USER(user_id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- REGISTRATION
-- -----------------------------------------------------------------------------
CREATE TABLE REGISTRATION (
  registration_id INT NOT NULL AUTO_INCREMENT,
  voter_id INT NOT NULL,
  election_id INT NOT NULL,
  status ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
  registered_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (registration_id),
  UNIQUE KEY uq_registration_voter_election (voter_id, election_id),
  KEY idx_registration_election_id (election_id),
  KEY idx_registration_election_status_time (election_id, status, registered_at),
  CONSTRAINT fk_registration_voter FOREIGN KEY (voter_id)
    REFERENCES VOTER(voter_id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_registration_election FOREIGN KEY (election_id)
    REFERENCES ELECTION(election_id)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- VOTES
-- -----------------------------------------------------------------------------
CREATE TABLE VOTES (
  vote_id BIGINT NOT NULL AUTO_INCREMENT,
  election_id INT NOT NULL,
  voter_id INT NOT NULL,
  candidate_id INT NOT NULL,
  vote_token VARCHAR(64) NOT NULL,
  prev_hash VARCHAR(64) NOT NULL,
  current_hash VARCHAR(64) NOT NULL,
  vote_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (vote_id),
  UNIQUE KEY uq_vote_token (vote_token),
  UNIQUE KEY uq_vote_once_per_election (voter_id, election_id),
  KEY idx_votes_election_id (election_id),
  KEY idx_votes_candidate_id (candidate_id),
  CONSTRAINT fk_votes_election FOREIGN KEY (election_id)
    REFERENCES ELECTION(election_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_votes_voter FOREIGN KEY (voter_id)
    REFERENCES VOTER(voter_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_votes_candidate FOREIGN KEY (candidate_id)
    REFERENCES CANDIDATE(candidate_id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- VOTE_VERIFICATION
-- -----------------------------------------------------------------------------
CREATE TABLE VOTE_VERIFICATION (
  verification_id INT NOT NULL AUTO_INCREMENT,
  vote_id BIGINT NOT NULL,
  vote_token VARCHAR(64) NOT NULL,
  verification_status ENUM('PENDING', 'VERIFIED', 'INVALID') NOT NULL DEFAULT 'PENDING',
  verified_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (verification_id),
  UNIQUE KEY uq_vv_vote_id (vote_id),
  UNIQUE KEY uq_vv_vote_token (vote_token),
  KEY idx_vv_token_status (vote_token, verification_status),
  CONSTRAINT fk_vv_vote_id FOREIGN KEY (vote_id)
    REFERENCES VOTES(vote_id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_vv_vote_token FOREIGN KEY (vote_token)
    REFERENCES VOTES(vote_token)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- AUDIT_LOG
-- -----------------------------------------------------------------------------
CREATE TABLE AUDIT_LOG (
  log_id BIGINT NOT NULL AUTO_INCREMENT,
  user_id INT NULL,
  action_type ENUM('INSERT', 'UPDATE', 'DELETE', 'LOGIN', 'LOGOUT', 'VERIFY', 'VOTER_APPROVED', 'VOTER_REJECTED') NOT NULL,
  table_name VARCHAR(64) NOT NULL,
  record_id BIGINT NULL,
  old_values JSON,
  new_values JSON,
  user_role VARCHAR(50),
  ip_address VARCHAR(45),
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (log_id),
  KEY idx_audit_user_id (user_id),
  KEY idx_audit_created_at (created_at),
  KEY idx_audit_table_record_created (table_name, record_id, created_at),
  CONSTRAINT fk_audit_user FOREIGN KEY (user_id)
    REFERENCES USER(user_id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- SESSION
-- -----------------------------------------------------------------------------
CREATE TABLE SESSION (
  session_id BIGINT NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  token VARCHAR(64) NOT NULL,
  ip_address VARCHAR(45),
  expires_at DATETIME NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (session_id),
  UNIQUE KEY uq_session_token (token),
  KEY idx_session_user_id (user_id),
  KEY idx_session_expires_at (expires_at),
  CONSTRAINT fk_session_user FOREIGN KEY (user_id)
    REFERENCES USER(user_id)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- ELECTION_RESULT
-- -----------------------------------------------------------------------------
CREATE TABLE ELECTION_RESULT (
  result_id BIGINT NOT NULL AUTO_INCREMENT,
  election_id INT NOT NULL,
  candidate_id INT NOT NULL,
  vote_count INT NOT NULL DEFAULT 0,
  percentage DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (result_id),
  UNIQUE KEY uq_result_election_candidate (election_id, candidate_id),
  KEY idx_result_candidate_id (candidate_id),
  CONSTRAINT fk_result_election FOREIGN KEY (election_id)
    REFERENCES ELECTION(election_id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_result_candidate FOREIGN KEY (candidate_id)
    REFERENCES CANDIDATE(candidate_id)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- CANDIDATE_MEDIA
-- -----------------------------------------------------------------------------
CREATE TABLE CANDIDATE_MEDIA (
  media_id BIGINT NOT NULL AUTO_INCREMENT,
  candidate_id INT NOT NULL,
  media_type ENUM('IMAGE', 'VIDEO', 'DOCUMENT') NOT NULL,
  media_url VARCHAR(500) NOT NULL,
  uploaded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (media_id),
  KEY idx_media_candidate_id (candidate_id),
  CONSTRAINT fk_media_candidate FOREIGN KEY (candidate_id)
    REFERENCES CANDIDATE(candidate_id)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- NOTIFICATION
-- -----------------------------------------------------------------------------
CREATE TABLE NOTIFICATION (
  notif_id BIGINT NOT NULL AUTO_INCREMENT,
  election_id INT NOT NULL,
  voter_id INT NOT NULL,
  message TEXT NOT NULL,
  notif_type ENUM('EMAIL', 'SMS', 'IN_APP') NOT NULL DEFAULT 'IN_APP',
  sent_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (notif_id),
  KEY idx_notif_election_id (election_id),
  KEY idx_notif_voter_id (voter_id),
  CONSTRAINT fk_notif_election FOREIGN KEY (election_id)
    REFERENCES ELECTION(election_id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_notif_voter FOREIGN KEY (voter_id)
    REFERENCES VOTER(voter_id)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- SYSTEM_CONFIG
-- -----------------------------------------------------------------------------
CREATE TABLE SYSTEM_CONFIG (
  config_id BIGINT NOT NULL AUTO_INCREMENT,
  config_key VARCHAR(100) NOT NULL,
  config_value TEXT NOT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT NULL,
  PRIMARY KEY (config_id),
  UNIQUE KEY uq_config_key (config_key),
  KEY idx_config_updated_by (updated_by),
  CONSTRAINT fk_config_user FOREIGN KEY (updated_by)
    REFERENCES USER(user_id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Optional starter config
INSERT INTO SYSTEM_CONFIG (config_key, config_value)
VALUES
  ('allow_voter_registration', 'true'),
  ('vote_hash_algorithm', 'sha256')
ON DUPLICATE KEY UPDATE config_value = VALUES(config_value);

-- Optional bootstrap admin (password: admin123)
INSERT INTO USER (username, email, password_hash, role, is_active)
VALUES (
  'bootstrap_admin',
  'admin@evoting.local',
  '$2a$12$2bvaSxNmZtYyRVxwVKD7xePV8LiULomAvF8sI3jX.lCZfriHCElKO',
  'admin',
  TRUE
)
ON DUPLICATE KEY UPDATE username = VALUES(username), role = VALUES(role), is_active = VALUES(is_active);

-- Compatibility views for ergonomic lowercase naming
DROP VIEW IF EXISTS users;
CREATE VIEW users AS
SELECT * FROM USER;

DROP VIEW IF EXISTS sessions;
CREATE VIEW sessions AS
SELECT * FROM SESSION;
