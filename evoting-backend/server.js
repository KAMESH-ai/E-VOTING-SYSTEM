const express = require('express');
const path = require('path');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

const authRoutes = require('./routes/auth');
const electionRoutes = require('./routes/election');
const candidateRoutes = require('./routes/candidate');
const voterRoutes = require('./routes/voter');
const voteRoutes = require('./routes/vote');
const verifyRoutes = require('./routes/verify');
const resultRoutes = require('./routes/result');
const auditRoutes = require('./routes/audit');

const app = express();
const frontendDir = path.join(__dirname, '..', 'frontend');

const insecureSecretDefaults = ['your_jwt_secret_key', 'your_secret_salt'];
if (
  process.env.NODE_ENV === 'production' &&
  (!process.env.JWT_SECRET || !process.env.VOTER_SALT ||
    insecureSecretDefaults.includes(process.env.JWT_SECRET) ||
    insecureSecretDefaults.includes(process.env.VOTER_SALT))
) {
  throw new Error('JWT_SECRET and VOTER_SALT must be configured with strong values in production');
}

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      "script-src": ["'self'", "'unsafe-inline'"],
      "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      "font-src": ["'self'", "https://fonts.gstatic.com", "data:"],
    },
  },
}));
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '100kb' }));
app.use(express.static(frontendDir));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many auth requests, please try again later' },
});

const voteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many vote requests, please try again later' },
});

const verifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many verification requests, please try again later' },
});

// ─── Routes ──────────────────────────────────────────────────────────────────
app.get('/', (req, res) => {
  res.status(200).json({ message: 'E-Voting API is running' });
});

app.get('/voter', (req, res) => {
  res.sendFile(path.join(frontendDir, 'voter.html'));
});

app.get('/admin', (req, res) => {
  res.sendFile(path.join(frontendDir, 'admin.html'));
});

app.get('/auditor', (req, res) => {
  res.sendFile(path.join(frontendDir, 'auditor.html'));
});

app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/elections', electionRoutes);

// Candidate routes are nested under elections: /api/elections/:id/candidates
app.use('/api/elections/:id/candidates', candidateRoutes);

app.use('/api/voter', voterRoutes);
app.use('/api/vote', voteLimiter, voteRoutes);
app.use('/api/verify', verifyLimiter, verifyRoutes);
app.use('/api/results', resultRoutes);
app.use('/api/audit', auditRoutes);

// ─── 404 Handler ─────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// ─── Global Error Handler ─────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// ─── Start Server ─────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`E-Voting API server running on port ${PORT}`);
});

module.exports = app;
