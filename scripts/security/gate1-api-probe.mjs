// Gate 1 direct-request probe. Emulator + demo project only; never points at production.
// Usage: FIRESTORE_EMULATOR_HOST=127.0.0.1:8085 node scripts/security/gate1-api-probe.mjs
import { generateKeyPairSync } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';

const PROJECT_ID = 'demo-hungtran-gate1';
const EMULATOR = process.env.FIRESTORE_EMULATOR_HOST || '';
if (!EMULATOR || !/^(127\.0\.0\.1|localhost):\d+$/.test(EMULATOR)) {
  console.error('Refusing to run: FIRESTORE_EMULATOR_HOST must point at a local emulator.');
  process.exit(2);
}

const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
process.env.FIREBASE_SERVICE_ACCOUNT = JSON.stringify({
  type: 'service_account',
  project_id: PROJECT_ID,
  client_email: `probe@${PROJECT_ID}.iam.gserviceaccount.com`,
  private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }),
});
process.env.GCLOUD_PROJECT = PROJECT_ID;
process.env.APP_CHECK_MODE = 'off';

const { getAdminDb } = await import('../../netlify/functions/_lib/firebaseAdmin.js');
const handlers = {
  'class-context': (await import('../../netlify/functions/class-context.js')).handler,
  'class-roster': (await import('../../netlify/functions/class-roster.js')).handler,
  'student-workspace': (await import('../../netlify/functions/student-workspace.js')).handler,
  'student-action': (await import('../../netlify/functions/student-action.js')).handler,
  'drive-complete-submission': (await import('../../netlify/functions/drive-complete-submission.js')).handler,
  'drive-list-my-submissions': (await import('../../netlify/functions/drive-list-my-submissions.js')).handler,
  'class-access-audit': (await import('../../netlify/functions/class-access-audit.js')).handler,
};

const SECRETS = [
  'DuAnBiMat', 'ChuDeRieng', 'GhiChuAdmin', 'github.com/private', 'report-secret',
  'NoiDungBaoCao', 'drive-victim', 'WEB1_NanNhan', 'bai-nan-nhan', 'SECRET-CODE', '"currentProgressPercent"',
];

async function seed() {
  const db = getAdminDb();
  const privateFields = {
    active: true,
    projectName: 'DuAnBiMat',
    projectNameSubmission: 'DuAnBiMat',
    projectNameStatus: 'approved',
    projectTopic: 'ChuDeRieng',
    projectNameReviewNote: 'GhiChuAdmin',
    projectGithubUrl: 'https://github.com/private/repo',
    currentProgressPercent: 73,
    currentStage: 'Xây dựng sản phẩm',
    currentStatus: 'Cần hỗ trợ',
    latestReportId: 'report-secret',
  };
  await Promise.all([
    db.doc('admins/admin@test.com').set({ email: 'admin@test.com', active: true }),
    db.doc('classes/WEB1').set({
      classCode: 'WEB1', className: 'Web 1', status: 'active', hidden: false,
      finalMode: 'project', curriculumPhase: 'final', studentAccessCode: 'SECRET-CODE',
    }),
    db.doc('classes/WEB2').set({ classCode: 'WEB2', status: 'active', hidden: false, finalMode: 'project' }),
    db.doc('students/a').set({ fullName: 'An Probe', classId: 'WEB1', ...privateFields }),
    db.doc('students/b').set({ fullName: 'Binh Probe', classId: 'WEB2', ...privateFields }),
    db.doc('reports/report-secret').set({ classCode: 'WEB1', studentId: 'a', doneToday: 'NoiDungBaoCao', progressPercent: 73 }),
    db.doc('submissions/sub-victim').set({
      classCode: 'WEB1', studentId: 'a', driveFileId: 'drive-victim',
      storedFileName: 'WEB1_NanNhan_B03.zip', originalFileName: 'bai-nan-nhan.zip', attempt: 2,
    }),
    db.doc('curriculumPrograms/web').set({ active: true, name: 'Web' }),
  ]);
}

async function loadRules() {
  const res = await fetch(`http://${EMULATOR}/emulator/v1/projects/${PROJECT_ID}:securityRules`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rules: { files: [{ name: 'firestore.rules', content: readFileSync('firestore.rules', 'utf8') }] } }),
  });
  if (!res.ok) throw new Error(`Could not load rules: ${res.status} ${await res.text()}`);
}

function startServer() {
  const server = createServer(async (req, res) => {
    const name = (req.url || '').split('?')[0].replace(/^\/\.netlify\/functions\//, '');
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const handler = handlers[name];
    if (!handler) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Not found' }));
      return;
    }
    const result = await handler({
      httpMethod: req.method,
      headers: { ...req.headers, 'x-nf-client-connection-ip': `10.9.${Math.floor(Math.random() * 250)}.1` },
      body: chunks.length ? Buffer.concat(chunks).toString('utf8') : '',
      queryStringParameters: Object.fromEntries(new URL(req.url, 'http://x').searchParams),
    });
    res.writeHead(result.statusCode, result.headers || {});
    res.end(result.body || '');
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

function unsignedToken(claims) {
  const now = Math.floor(Date.now() / 1000);
  const uid = claims.uid || 'probe-user';
  const payload = {
    iss: `https://securetoken.google.com/${PROJECT_ID}`, aud: PROJECT_ID, iat: now, exp: now + 3600,
    auth_time: now, sub: uid, user_id: uid, firebase: { sign_in_provider: 'custom', identities: {} }, ...claims,
  };
  const b64 = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  return `${b64({ alg: 'none', kid: 'fakekid', type: 'JWT' })}.${b64(payload)}.`;
}

const results = [];
function record(probe, expected, status, body) {
  const leaked = SECRETS.filter((secret) => body.includes(secret));
  const pass = expected.includes(status) && leaked.length === 0;
  results.push({ probe, expected: expected.join('/'), actual: status, leaked: leaked.join(',') || '-', result: pass ? 'PASS' : 'FAIL' });
}

async function api(base, probe, expected, name, { method = 'POST', body, query = '' } = {}) {
  const res = await fetch(`${base}/.netlify/functions/${name}${query}`, {
    method,
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  record(probe, expected, res.status, await res.text());
}

async function firestoreDoc(probe, expected, path, token) {
  const res = await fetch(`http://${EMULATOR}/v1/projects/${PROJECT_ID}/databases/(default)/documents/${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  record(probe, expected, res.status, await res.text());
}

async function firestoreQuery(probe, expected, collectionId, field, value, token) {
  const res = await fetch(`http://${EMULATOR}/v1/projects/${PROJECT_ID}/databases/(default)/documents:runQuery`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId }],
        where: { fieldFilter: { field: { fieldPath: field }, op: 'EQUAL', value: { stringValue: value } } },
      },
    }),
  });
  record(probe, expected, res.status, await res.text());
}

await loadRules();
await seed();
const server = await startServer();
const base = `http://127.0.0.1:${server.address().port}`;
const studentToken = unsignedToken({ uid: 'stu-a', studentId: 'a', classCode: 'WEB1' });
const forgedToken = unsignedToken({ uid: 'forged', studentId: 'a', admin: true, email: 'not-admin@test.com' });
const adminToken = unsignedToken({ uid: 'admin', email: 'admin@test.com', email_verified: true });

try {
  await api(base, 'API no session: student-workspace without body', [404], 'student-workspace', {});
  await api(base, 'API valid student: student-workspace WEB1/a', [200], 'student-workspace', { body: { classCode: 'WEB1', studentId: 'a' } });
  await api(base, 'API IDOR: WEB1 with student b of WEB2', [403], 'student-workspace', { body: { classCode: 'WEB1', studentId: 'b' } });
  await api(base, 'API tampered params: extra role/fields', [200], 'student-workspace', {
    body: { classCode: 'WEB1', studentId: 'a', role: 'admin', fields: ['projectName', 'currentProgressPercent'] },
  });
  await api(base, 'API tampered method: GET with query params', [405], 'student-workspace', { method: 'GET', query: '?classCode=WEB1&studentId=a' });
  await api(base, 'API public class-context', [200], 'class-context', { body: { classCode: 'WEB1' } });
  await api(base, 'API public class-roster', [200], 'class-roster', { body: { classCode: 'WEB1' } });
  await api(base, 'API student-action wrong name (forged identity)', [403], 'student-action', {
    body: { action: 'update-links', classCode: 'WEB1', studentId: 'a', studentName: 'Binh Probe', form: { github: 'https://github.com/x/y' } },
  });
  await api(base, 'API direct file route: list my submissions', [403], 'drive-list-my-submissions', { body: { classCode: 'WEB1', studentId: 'a' } });
  await api(base, 'API direct file route: replay with victim driveFileId', [200], 'drive-complete-submission', {
    body: { items: [{ uploadToken: 'forged-token', driveFileId: 'drive-victim' }] },
  });
  await api(base, 'API admin endpoint without admin token', [401, 403], 'class-access-audit', { body: { classCode: 'WEB1' } });
  await api(base, 'API unknown direct endpoint', [404], 'students-export', { body: {} });

  for (const [label, token] of [['guest', ''], ['student session', studentToken], ['forged claims', forgedToken]]) {
    await firestoreDoc(`URL ${label}: students/a (progress, project, note)`, [403], 'students/a', token);
    await firestoreDoc(`URL ${label}: students/b`, [403], 'students/b', token);
    await firestoreDoc(`URL ${label}: reports/report-secret`, [403], 'reports/report-secret', token);
    await firestoreDoc(`URL ${label}: submissions/sub-victim`, [403], 'submissions/sub-victim', token);
    await firestoreDoc(`URL ${label}: classes/WEB1`, [403], 'classes/WEB1', token);
    await firestoreQuery(`Query ${label}: reports where studentId == a`, [403], 'reports', 'studentId', 'a', token);
    await firestoreQuery(`Query ${label}: students where classId == WEB1`, [403], 'students', 'classId', 'WEB1', token);
  }
  await firestoreDoc('URL guest: public curriculumPrograms/web', [200], 'curriculumPrograms/web', '');
  for (const path of ['students/a', 'reports/report-secret', 'submissions/sub-victim', 'classes/WEB1']) {
    const res = await fetch(`http://${EMULATOR}/v1/projects/${PROJECT_ID}/databases/(default)/documents/${path}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    await res.text();
    results.push({ probe: `URL admin: ${path}`, expected: '200', actual: res.status, leaked: 'n/a (admin)', result: res.status === 200 ? 'PASS' : 'FAIL' });
  }
} finally {
  server.close();
}

console.table(results);
const failed = results.filter((row) => row.result !== 'PASS');
console.log(`${results.length - failed.length}/${results.length} probes passed`);
process.exit(failed.length ? 1 : 0);
