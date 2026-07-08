# E-Voting System

Secure full-stack e-voting platform with role-based access for voters, admins, and auditors.

## Overview

This project provides:
- JWT-based authentication and role-based authorization
- Voter registration and admin approval workflow
- Secure vote casting with transaction handling and one-vote-per-election enforcement
- Vote verification by token
- Hash-chain style vote integrity checks for audit
- Election result computation after election completion
- Separate frontend pages for voter, admin, and auditor

## Tech Stack

- Backend: Node.js, Express
- Database: MySQL (mysql2)
- Security: bcryptjs, jsonwebtoken, helmet, express-rate-limit, CORS
- Frontend: HTML, CSS, Vanilla JavaScript

## Project Structure

- `evoting-backend/` - Express API server, auth middleware, routes, DB config
- `frontend/` - Voter/Admin/Auditor web pages and shared styles
- `evoting_system.sql` - Database schema
- `seed-demo-college.js` - Demo data seed script
- `e2e-validation.js` - End-to-end validation script

## Prerequisites

- Node.js 18+
- MySQL 8+

## Environment Variables

Create `evoting-backend/.env` with values like:

```env
PORT=5001
DB_HOST=127.0.0.1
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=evoting_system
JWT_SECRET=replace_with_a_strong_secret
VOTER_SALT=replace_with_a_strong_salt
NODE_ENV=development
```

## Setup

1. Install backend dependencies:

```bash
cd evoting-backend
npm install
```

2. Create database and import schema:

```bash
mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS evoting_system;"
mysql -u root -p evoting_system < ../evoting_system.sql
```

3. (Optional) Seed demo data:

```bash
cd ..
node seed-demo-college.js
```

## Run

Start backend API:

```bash
cd evoting-backend
npm start
```

Server default URL:
- `http://localhost:5001` (or `PORT` from `.env`)

Frontend routes served by backend:
- `GET /voter`
- `GET /admin`
- `GET /auditor`

## Main API Groups

- `POST /api/auth/register` - Public voter account registration
- `POST /api/auth/login` - Login and get JWT
- `POST /api/elections` - Create election (admin)
- `PATCH /api/elections/:id/status` - Set election status ACTIVE/ENDED (admin)
- `POST /api/elections/:id/candidates` - Add candidates to election
- `POST /api/voter/register` - Register voter identity for an election
- `PATCH /api/voter/:voter_id/approve` - Approve/reject registration (admin)
- `POST /api/vote` - Cast vote
- `GET /api/verify/:token` - Verify vote by token
- `GET /api/results/:election_id` - Compute election results (admin, when ENDED)
- `GET /api/audit/logs` - View audit logs (auditor/admin)
- `GET /api/audit/verify-chain/:election_id` - Validate vote hash-chain integrity

## Security Notes

- Passwords are hashed with bcrypt.
- JWT is used for authenticated API access.
- Rate limits are applied to auth, vote, and verify endpoints.
- Vote operations use database transactions and row-level locking checks.
- Keep `JWT_SECRET` and `VOTER_SALT` strong and private in production.

## Validation

Run end-to-end validation script:

```bash
cd evoting-backend
npm run test:e2e
```

