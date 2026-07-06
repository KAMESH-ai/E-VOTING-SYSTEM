const fs = require('fs');

const API_BASE = (process.env.EV_API_BASE || 'http://127.0.0.1:5001').replace(/\/$/, '');

const ADMIN = {
  email: process.env.DEMO_ADMIN_EMAIL || 'admin@evoting.local',
  password: process.env.DEMO_ADMIN_PASSWORD || 'admin123',
};

const AUDITOR = {
  username: 'college_auditor',
  email: 'auditor.college@evoting.local',
  password: 'Auditor@123',
  role: 'auditor',
};

const VOTERS = [
  { username: 'nisha_demo', email: 'nisha.demo@college.local', password: 'Voter@123', identity: 'COLL-NID-1001' },
  { username: 'rahul_demo', email: 'rahul.demo@college.local', password: 'Voter@123', identity: 'COLL-NID-1002' },
  { username: 'ananya_demo', email: 'ananya.demo@college.local', password: 'Voter@123', identity: 'COLL-NID-1003' },
  { username: 'arjun_demo', email: 'arjun.demo@college.local', password: 'Voter@123', identity: 'COLL-NID-1004' },
  { username: 'meera_demo', email: 'meera.demo@college.local', password: 'Voter@123', identity: 'COLL-NID-1005' },
];

function mysqlDatetime(hoursFromNow) {
  const d = new Date(Date.now() + (hoursFromNow * 60 * 60 * 1000));
  return d.toISOString().slice(0, 19).replace('T', ' ');
}

async function api(method, path, body, token) {
  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const text = await response.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }

  return { status: response.status, data };
}

function assertStatus(result, expected, context) {
  const allowed = Array.isArray(expected) ? expected : [expected];
  if (!allowed.includes(result.status)) {
    throw new Error(`${context} failed: ${result.status} ${JSON.stringify(result.data)}`);
  }
}

async function login(email, password) {
  const result = await api('POST', '/api/auth/login', { email, password });
  assertStatus(result, 200, `Login for ${email}`);
  return result.data.token;
}

async function ensureVoterAccount(voter) {
  const result = await api('POST', '/api/auth/register', {
    username: voter.username,
    email: voter.email,
    password: voter.password,
    role: 'voter',
  });

  if (![201, 400].includes(result.status)) {
    throw new Error(`Register voter ${voter.email} failed: ${result.status} ${JSON.stringify(result.data)}`);
  }

  if (result.status === 400 && !String(result.data?.error || '').toLowerCase().includes('exists')) {
    throw new Error(`Unexpected voter register error for ${voter.email}: ${JSON.stringify(result.data)}`);
  }
}

async function ensureStaffAccount(adminToken, staff) {
  const result = await api('POST', '/api/auth/register/staff', {
    username: staff.username,
    email: staff.email,
    password: staff.password,
    role: staff.role,
  }, adminToken);

  if (![201, 400].includes(result.status)) {
    throw new Error(`Register staff ${staff.email} failed: ${result.status} ${JSON.stringify(result.data)}`);
  }

  if (result.status === 400 && !String(result.data?.error || '').toLowerCase().includes('exists')) {
    throw new Error(`Unexpected staff register error for ${staff.email}: ${JSON.stringify(result.data)}`);
  }
}

async function createElection(adminToken, payload) {
  const result = await api('POST', '/api/elections', payload, adminToken);
  assertStatus(result, 201, `Create election ${payload.title}`);
  return result.data.election_id;
}

async function setElectionStatus(adminToken, electionId, status) {
  const result = await api('PATCH', `/api/elections/${electionId}/status`, { status }, adminToken);
  assertStatus(result, 200, `Set election ${electionId} status ${status}`);
}

async function addCandidate(adminToken, electionId, payload) {
  const result = await api('POST', `/api/elections/${electionId}/candidates`, payload, adminToken);
  assertStatus(result, 201, `Add candidate ${payload.full_name}`);
  return result.data.candidate_id;
}

async function registerVoter(voterToken, identity, electionId) {
  const result = await api('POST', '/api/voter/register', { identity, election_id: electionId }, voterToken);
  assertStatus(result, 201, `Register voter identity ${identity} in election ${electionId}`);
  return result.data.voter_hash;
}

async function approveByHash(adminToken, electionId, voterHash, status = 'APPROVED') {
  const pending = await api('GET', `/api/voter/pending/${electionId}`, null, adminToken);
  assertStatus(pending, 200, `Load pending for election ${electionId}`);
  const row = (pending.data || []).find((item) => item.voter_hash === voterHash);
  if (!row) {
    throw new Error(`Pending row not found for voter hash ${voterHash} in election ${electionId}`);
  }

  const approval = await api(
    'PATCH',
    `/api/voter/${row.voter_id}/approve`,
    { election_id: electionId, status },
    adminToken
  );
  assertStatus(approval, 200, `Update registration for voter_id ${row.voter_id}`);
}

async function castVote(voterToken, identity, electionId, candidateId) {
  const result = await api('POST', '/api/vote', {
    identity,
    election_id: electionId,
    candidate_id: candidateId,
  }, voterToken);
  assertStatus(result, 201, `Cast vote for election ${electionId}`);
  return result.data.vote_token;
}

async function setVerificationStatus(adminToken, voteToken, status) {
  const result = await api('PATCH', `/api/verify/${voteToken}/status`, { status }, adminToken);
  assertStatus(result, 200, `Set verification ${status} for token ${voteToken}`);
}

async function computeResults(adminToken, electionId) {
  const result = await api('GET', `/api/results/${electionId}`, null, adminToken);
  assertStatus(result, 200, `Compute results for election ${electionId}`);
  return result.data;
}

async function verifyChain(auditorToken, electionId) {
  const result = await api('GET', `/api/audit/verify-chain/${electionId}`, null, auditorToken);
  assertStatus(result, 200, `Verify chain for election ${electionId}`);
  return result.data;
}

async function main() {
  console.log(`Using API base: ${API_BASE}`);

  const adminToken = await login(ADMIN.email, ADMIN.password);

  await ensureStaffAccount(adminToken, AUDITOR);
  const auditorToken = await login(AUDITOR.email, AUDITOR.password);

  for (const voter of VOTERS) {
    await ensureVoterAccount(voter);
  }
  const voterTokens = {};
  for (const voter of VOTERS) {
    voterTokens[voter.email] = await login(voter.email, voter.password);
  }

  const liveElectionTitle = 'College Student Council Election 2026 (Live Demo)';
  const liveElectionId = await createElection(adminToken, {
    title: liveElectionTitle,
    description: 'Live voting demo for Student Council positions (President, General Secretary, Cultural Secretary).',
    start_date: mysqlDatetime(-2),
    end_date: mysqlDatetime(72),
  });

  const liveCandidateIds = [];
  liveCandidateIds.push(await addCandidate(adminToken, liveElectionId, {
    full_name: 'Aarav Sharma',
    party_affiliation: 'Unity Panel',
    bio: 'Contestant for Student President, CSE 3rd Year.',
  }));
  liveCandidateIds.push(await addCandidate(adminToken, liveElectionId, {
    full_name: 'Meera Nair',
    party_affiliation: 'Progress Collective',
    bio: 'Contestant for Student President, ECE 3rd Year.',
  }));
  liveCandidateIds.push(await addCandidate(adminToken, liveElectionId, {
    full_name: 'Rohan Das',
    party_affiliation: 'Campus Voice',
    bio: 'Contestant for General Secretary, Mechanical 2nd Year.',
  }));

  await setElectionStatus(adminToken, liveElectionId, 'ACTIVE');

  const liveHashes = {};
  for (let i = 0; i < 4; i += 1) {
    const v = VOTERS[i];
    liveHashes[v.email] = await registerVoter(voterTokens[v.email], v.identity, liveElectionId);
  }

  await approveByHash(adminToken, liveElectionId, liveHashes[VOTERS[0].email], 'APPROVED');
  await approveByHash(adminToken, liveElectionId, liveHashes[VOTERS[1].email], 'APPROVED');
  await approveByHash(adminToken, liveElectionId, liveHashes[VOTERS[2].email], 'APPROVED');
  // Keep voter[3] pending intentionally for admin approval demo.

  const liveVoteTokens = [];
  liveVoteTokens.push(await castVote(
    voterTokens[VOTERS[0].email],
    VOTERS[0].identity,
    liveElectionId,
    liveCandidateIds[0]
  ));
  liveVoteTokens.push(await castVote(
    voterTokens[VOTERS[1].email],
    VOTERS[1].identity,
    liveElectionId,
    liveCandidateIds[1]
  ));
  await setVerificationStatus(adminToken, liveVoteTokens[0], 'VERIFIED');

  const endedElectionTitle = 'College Library Committee Election 2026 (Results Demo)';
  const endedElectionId = await createElection(adminToken, {
    title: endedElectionTitle,
    description: 'Closed election dataset for result visualization and auditor verification demo.',
    start_date: mysqlDatetime(-48),
    end_date: mysqlDatetime(-2),
  });

  const endedCandidateIds = [];
  endedCandidateIds.push(await addCandidate(adminToken, endedElectionId, {
    full_name: 'Kavya Menon',
    party_affiliation: 'Academic Reform Front',
    bio: 'Contestant for Library Committee Chair, IT 4th Year.',
  }));
  endedCandidateIds.push(await addCandidate(adminToken, endedElectionId, {
    full_name: 'Ishaan Verma',
    party_affiliation: 'Student Service Alliance',
    bio: 'Contestant for Library Committee Chair, Civil 4th Year.',
  }));
  endedCandidateIds.push(await addCandidate(adminToken, endedElectionId, {
    full_name: 'Pooja Singh',
    party_affiliation: 'Independent',
    bio: 'Contestant for Library Committee Chair, BBA 3rd Year.',
  }));

  await setElectionStatus(adminToken, endedElectionId, 'ACTIVE');

  const endedVotePlan = [
    { voter: VOTERS[0], candidateId: endedCandidateIds[0] },
    { voter: VOTERS[1], candidateId: endedCandidateIds[0] },
    { voter: VOTERS[2], candidateId: endedCandidateIds[1] },
    { voter: VOTERS[3], candidateId: endedCandidateIds[2] },
    { voter: VOTERS[4], candidateId: endedCandidateIds[0] },
  ];

  const endedVoteTokens = [];
  for (const plan of endedVotePlan) {
    const voterHash = await registerVoter(voterTokens[plan.voter.email], plan.voter.identity, endedElectionId);
    await approveByHash(adminToken, endedElectionId, voterHash, 'APPROVED');
    const voteToken = await castVote(
      voterTokens[plan.voter.email],
      plan.voter.identity,
      endedElectionId,
      plan.candidateId
    );
    endedVoteTokens.push({ email: plan.voter.email, vote_token: voteToken, candidate_id: plan.candidateId });
    await setVerificationStatus(adminToken, voteToken, 'VERIFIED');
  }

  await setElectionStatus(adminToken, endedElectionId, 'ENDED');
  const endedResults = await computeResults(adminToken, endedElectionId);

  const liveChain = await verifyChain(auditorToken, liveElectionId);
  const endedChain = await verifyChain(auditorToken, endedElectionId);

  const summary = {
    generated_at: new Date().toISOString(),
    api_base: API_BASE,
    demo_credentials: {
      admin: ADMIN,
      auditor: { email: AUDITOR.email, password: AUDITOR.password, role: 'auditor' },
      voters: VOTERS.map((v) => ({ email: v.email, password: v.password, identity: v.identity, role: 'voter' })),
    },
    live_election: {
      election_id: liveElectionId,
      title: liveElectionTitle,
      status: 'ACTIVE',
      candidate_ids: liveCandidateIds,
      approved_voters: [VOTERS[0].email, VOTERS[1].email, VOTERS[2].email],
      pending_voter: VOTERS[3].email,
      sample_vote_tokens: liveVoteTokens,
      chain_verification: liveChain,
    },
    ended_election: {
      election_id: endedElectionId,
      title: endedElectionTitle,
      status: 'ENDED',
      candidate_ids: endedCandidateIds,
      total_votes: endedResults.total_votes,
      computed_results: endedResults.results,
      vote_tokens: endedVoteTokens,
      chain_verification: endedChain,
    },
  };

  fs.writeFileSync('demo-data-summary.json', JSON.stringify(summary, null, 2), 'utf8');

  console.log('');
  console.log('Demo dataset created successfully.');
  console.log(`Live election ID: ${liveElectionId}`);
  console.log(`Ended election ID: ${endedElectionId}`);
  console.log('Summary file: demo-data-summary.json');
}

main().catch((err) => {
  console.error('Demo seed failed');
  console.error(err.message || err);
  process.exit(1);
});
