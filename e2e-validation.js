const base = process.env.E2E_BASE_URL || 'http://localhost:5001';
const ts = Date.now();
const admin = {
    email: process.env.E2E_ADMIN_EMAIL || 'admin@evoting.local',
    password: process.env.E2E_ADMIN_PASSWORD || 'admin123',
};
const voter = { username: `voter_${ts}`, email: `voter_${ts}@test.local`, password: 'Voter@12345', role: 'voter' };

async function j(method, path, body, token) {
    const res = await fetch(base + path, {
        method,
        headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
    });

    const text = await res.text();
    let data;
    try {
        data = JSON.parse(text);
    } catch {
        data = text;
    }
    return { status: res.status, data };
}

function ok(cond, msg) {
    if (!cond) throw new Error(msg);
}

(async () => {
    const out = [];
    let r = await j('POST', '/api/auth/login', { email: admin.email, password: admin.password });
    ok(r.status === 200 && r.data.token, `Seed admin login failed: ${r.status} ${JSON.stringify(r.data)}`);
    const adminToken = r.data.token;
    out.push(`1) seed admin login: ${r.status}`);

    r = await j('POST', '/api/auth/register', voter);
    ok(r.status === 201, `Voter register failed: ${r.status} ${JSON.stringify(r.data)}`);
    out.push(`2) voter register: ${r.status}`);

    r = await j('POST', '/api/auth/login', { email: voter.email, password: voter.password });
    ok(r.status === 200 && r.data.token, `Voter login failed: ${r.status} ${JSON.stringify(r.data)}`);
    const voterToken = r.data.token;
    out.push(`3) voter login: ${r.status}`);

    const now = new Date();
    const start = new Date(now.getTime() + 60 * 1000).toISOString().slice(0, 19).replace('T', ' ');
    const end = new Date(now.getTime() + 24 * 3600 * 1000).toISOString().slice(0, 19).replace('T', ' ');

    r = await j('POST', '/api/elections', {
        title: `Election_${ts}`,
        description: 'E2E validation run',
        start_date: start,
        end_date: end,
    }, adminToken);
    ok(r.status === 201 && r.data.election_id, `Create election failed: ${r.status} ${JSON.stringify(r.data)}`);
    const electionId = r.data.election_id;
    out.push(`4) create election: ${r.status} election_id=${electionId}`);

    r = await j('POST', `/api/elections/${electionId}/candidates`, {
        full_name: 'Alice Candidate',
        party_affiliation: 'Independent',
    }, adminToken);
    ok(r.status === 201 && r.data.candidate_id, `Create candidate A failed: ${r.status} ${JSON.stringify(r.data)}`);
    const c1 = r.data.candidate_id;
    out.push(`5) add candidate A: ${r.status} candidate_id=${c1}`);

    r = await j('POST', `/api/elections/${electionId}/candidates`, {
        full_name: 'Bob Candidate',
        party_affiliation: 'Independent',
    }, adminToken);
    ok(r.status === 201 && r.data.candidate_id, `Create candidate B failed: ${r.status} ${JSON.stringify(r.data)}`);
    out.push(`6) add candidate B: ${r.status}`);

    r = await j('PATCH', `/api/elections/${electionId}/status`, { status: 'ACTIVE' }, adminToken);
    ok(r.status === 200, `Activate election failed: ${r.status} ${JSON.stringify(r.data)}`);
    out.push(`7) activate election: ${r.status}`);

    const identity = `ID-${ts}-voter`;
    r = await j('POST', '/api/voter/register', { identity, election_id: electionId }, voterToken);
    ok(r.status === 201 && r.data.voter_hash, `Voter election registration failed: ${r.status} ${JSON.stringify(r.data)}`);
    const voterHash = r.data.voter_hash;
    out.push(`8) voter election registration: ${r.status}`);

    r = await j('GET', `/api/voter/pending/${electionId}`, null, adminToken);
    ok(r.status === 200 && Array.isArray(r.data) && r.data.length > 0, `Get pending failed: ${r.status} ${JSON.stringify(r.data)}`);
    const pending = r.data.find((x) => x.voter_hash === voterHash);
    ok(!!pending, 'Pending registration for voter not found');
    const voterId = pending.voter_id;
    out.push(`9) fetch pending registrations: ${r.status} voter_id=${voterId}`);

    r = await j('PATCH', `/api/voter/${voterId}/approve`, { election_id: electionId, status: 'APPROVED' }, adminToken);
    ok(r.status === 200, `Approve voter failed: ${r.status} ${JSON.stringify(r.data)}`);
    out.push(`10) approve voter: ${r.status}`);

    r = await j('POST', '/api/vote', { identity, election_id: electionId, candidate_id: c1 }, voterToken);
    ok(r.status === 201 && r.data.vote_token, `Cast vote failed: ${r.status} ${JSON.stringify(r.data)}`);
    const voteToken = r.data.vote_token;
    out.push(`11) cast vote: ${r.status}`);

    r = await j('GET', `/api/verify/${voteToken}`);
    ok(r.status === 200 && r.data.verification_status === 'PENDING', `Verify read failed: ${r.status} ${JSON.stringify(r.data)}`);
    out.push(`12) verify read: ${r.status}`);

    r = await j('PATCH', `/api/verify/${voteToken}/status`, { status: 'VERIFIED' }, adminToken);
    ok(r.status === 200 && r.data.verification_status === 'VERIFIED', `Verify status update failed: ${r.status} ${JSON.stringify(r.data)}`);
    out.push(`13) verify status update: ${r.status}`);

    r = await j('PATCH', `/api/elections/${electionId}/status`, { status: 'ENDED' }, adminToken);
    ok(r.status === 200, `End election failed: ${r.status} ${JSON.stringify(r.data)}`);
    out.push(`14) end election: ${r.status}`);

    r = await j('GET', `/api/results/${electionId}`, null, adminToken);
    ok(r.status === 200 && r.data.total_votes === 1, `Get results failed: ${r.status} ${JSON.stringify(r.data)}`);
    out.push(`15) compute/fetch results: ${r.status} total_votes=${r.data.total_votes}`);

    console.log('E2E PASS');
    for (const line of out) console.log(line);
})().catch((err) => {
    console.error('E2E FAIL');
    console.error(err.message || err);
    process.exit(1);
});
