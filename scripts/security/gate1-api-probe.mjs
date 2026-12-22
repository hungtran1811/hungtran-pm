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
const { STUDENT_REQUEST_RECEIVED } = await import('../../src/lib/studentPortalDto.js');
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
  'TenCho', 'LyDoRieng', 'Legacy app', 'projectStep', 'canSubmit',
];
// The class document is readable for open classes as on main. studentAccessCode is the short class
// alias students type, not personal data, so only the per-student secrets apply to it.
const PERSONAL_SECRETS = SECRETS.filter((secret) => secret !== 'SECRET-CODE');
const STATE_WORDS = ['approved', 'pending', 'rejected', 'propose', 'duyệt', 'replay'];
const MIN_RESPONSE_MS = 600;
const PROBE_STUDENTS = { a: 'An Probe', p: 'Phuong Probe', r: 'Rang Probe', l: 'Lan Probe', n: 'Nam Probe' };
const FIXTURE_STATE = { a: 'approved', p: 'pending', r: 'rejected', l: 'legacy', n: 'none' };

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
    db.doc('classes/HID1').set({ classCode: 'HID1', status: 'active', hidden: true, finalMode: 'project' }),
    db.doc('students/a').set({ fullName: 'An Probe', classId: 'WEB1', ...privateFields }),
    db.doc('students/b').set({ fullName: 'Binh Probe', classId: 'WEB2', ...privateFields }),
    db.doc('students/p').set({ fullName: 'Phuong Probe', classId: 'WEB1', active: true, projectNameStatus: 'pending', projectNameSubmission: 'TenCho' }),
    db.doc('students/r').set({ fullName: 'Rang Probe', classId: 'WEB1', active: true, projectNameStatus: 'rejected', projectNameReviewNote: 'LyDoRieng' }),
    db.doc('students/l').set({ fullName: 'Lan Probe', classId: 'WEB1', active: true, projectName: 'Legacy app' }),
    db.doc('students/n').set({ fullName: 'Nam Probe', classId: 'WEB1', active: true }),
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

async function postJson(base, name, body) {
  const started = Date.now();
  const res = await fetch(`${base}/.netlify/functions/${name}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, text, ms: Date.now() - started };
}

function timingFloor(probe, answers) {
  const times = answers.map(({ ms }) => ms);
  const pass = times.every((ms) => ms >= MIN_RESPONSE_MS - 20);
  results.push({
    probe,
    expected: `>= ${MIN_RESPONSE_MS} ms each`,
    actual: `${Math.min(...times)}-${Math.max(...times)} ms`,
    leaked: 'n/a',
    result: pass ? 'PASS' : 'FAIL',
  });
}

function sameForEveryState(probe, answers, normalize) {
  const leaked = answers.flatMap(({ text }) => [...SECRETS, ...STATE_WORDS].filter((word) => text.includes(word)));
  const shapes = new Set(answers.map(normalize));
  const pass = shapes.size === 1 && leaked.length === 0 && answers.every(({ status }) => status === 200);
  results.push({
    probe,
    expected: '200, one shape',
    actual: `${[...new Set(answers.map(({ status }) => status))].join('/')}, ${shapes.size} shape(s)`,
    leaked: [...new Set(leaked)].join(',') || '-',
    result: pass ? 'PASS' : 'FAIL',
  });
}

function withoutIdentity({ status, text }) {
  const body = JSON.parse(text);
  if (body.student) body.student = { ...body.student, id: '', fullName: '' };
  return JSON.stringify({ status, body });
}

const NEUTRAL_BODY = JSON.stringify({ message: STUDENT_REQUEST_RECEIVED });
const STORED_CLAIMS = ['saved', 'persisted', 'createdId', 'reportId', 'receipt', 'replay', 'success', 'Đã gửi', 'Đã lưu', 'thành công'];

function neutralAnswers(probe, answers) {
  const off = answers.filter(({ status, text }) => status !== 200 || JSON.stringify(JSON.parse(text)) !== NEUTRAL_BODY);
  const claims = [...new Set(answers.flatMap(({ text }) => STORED_CLAIMS.filter((word) => text.includes(word))))];
  const lengths = new Set(answers.map(({ text }) => text.length));
  results.push({
    probe,
    expected: '200 + neutral message, no stored claim',
    actual: `${off.length} off, ${lengths.size} length(s)`,
    leaked: claims.join(',') || '-',
    result: off.length === 0 && claims.length === 0 && lengths.size === 1 ? 'PASS' : 'FAIL',
  });
}

// Firestore before/after evidence per fixture, printed after the probe table.
const evidence = [];

async function proposalSnapshot(db, id) {
  const data = (await db.doc(`students/${id}`).get()).data() || {};
  return `${data.projectNameStatus || '-'} | ${data.projectNameSubmission || '-'} | ${data.projectName || '-'}`;
}

async function reportCount(db, id) {
  const snap = await db.collection('reports').where('studentId', '==', id).get();
  return snap.docs.filter((row) => row.id !== 'report-secret').length;
}

function recordEvidence(flow, id, before, after, shouldChange) {
  const changed = before !== after;
  evidence.push({ flow, fixture: `${id} (${FIXTURE_STATE[id]})`, before, after, expected: shouldChange ? 'written' : 'unchanged', result: changed === shouldChange ? 'PASS' : 'FAIL' });
  results.push({
    probe: `Data ${flow}: ${FIXTURE_STATE[id]} ${shouldChange ? 'written' : 'unchanged'}`,
    expected: shouldChange ? 'written' : 'unchanged',
    actual: changed ? 'written' : 'unchanged',
    leaked: 'n/a',
    result: changed === shouldChange ? 'PASS' : 'FAIL',
  });
}

async function proposalStateProbes(base) {
  const ids = Object.keys(PROBE_STUDENTS);
  const workspaces = [];
  for (const id of ids) workspaces.push(await postJson(base, 'student-workspace', { classCode: 'WEB1', studentId: id }));
  sameForEveryState('API state inference: student-workspace approved/pending/rejected/legacy/none', workspaces, withoutIdentity);

  const proposal = {
    projectName: 'Ten moi tu probe',
    projectTopic: 'Chu de probe',
    projectProblemSolution: 'Van de va cach giai quyet probe',
    projectPlannedFeatures: 'Tinh nang mot, hai, ba',
  };
  const db = getAdminDb();
  const proposalBefore = Object.fromEntries(await Promise.all(ids.map(async (id) => [id, await proposalSnapshot(db, id)])));
  const proposals = [];
  for (const id of ids) {
    proposals.push(await postJson(base, 'student-action', {
      action: 'submit-proposal', classCode: 'WEB1', studentId: id, studentName: PROBE_STUDENTS[id], form: proposal,
    }));
  }
  sameForEveryState('API state inference: submit-proposal response for every state', proposals, withoutIdentity);
  neutralAnswers('API W1: submit-proposal answer is neutral for every state', proposals);
  timingFloor('Timing: submit-proposal answers padded for every state', proposals);
  for (const id of ids) {
    // main stores a proposal only for a first submission or after a rejection.
    recordEvidence('W1 proposal', id, proposalBefore[id], await proposalSnapshot(db, id), ['r', 'n'].includes(id));
  }

  const reportForm = { lessonKey: 'L13', progressPercent: 30, stage: 'Xây dựng sản phẩm', status: 'Đang làm', doneToday: 'Lam xong trang chu', nextGoal: 'Lam trang dang nhap' };
  const sendReport = (id, form = reportForm) => postJson(base, 'student-action', {
    action: 'submit-report', classCode: 'WEB1', studentId: id, studentName: PROBE_STUDENTS[id], operationId: `probe-${id}-0001`, form,
  });
  const reportBefore = Object.fromEntries(await Promise.all(ids.map(async (id) => [id, String(await reportCount(db, id))])));
  const reports = [];
  for (const id of ids) reports.push(await sendReport(id));
  sameForEveryState('API state inference: submit-report response for every state', reports, withoutIdentity);
  neutralAnswers('API W2: submit-report answer is neutral for every state', reports);
  timingFloor('Timing: submit-report answers padded for every state', reports);
  for (const id of ids) {
    recordEvidence('W2 report', id, `${reportBefore[id]} report(s)`, `${await reportCount(db, id)} report(s)`, id === 'a');
  }

  const retryBefore = { a: await reportCount(db, 'a'), n: await reportCount(db, 'n') };
  const retries = [];
  for (const id of ['a', 'n']) {
    retries.push(await sendReport(id));
    retries.push(await sendReport(id, { ...reportForm, doneToday: 'Noi dung khac lan dau' }));
  }
  neutralAnswers('API W2: same and different resend of one operation answer neutrally, no 409', [...reports.slice(0, 1), ...retries]);
  for (const id of ['a', 'n']) {
    recordEvidence('W2 resend', id, `${retryBefore[id]} report(s)`, `${await reportCount(db, id)} report(s)`, false);
  }
  const stored = (await db.collection('reports').where('studentId', '==', 'a').get()).docs.filter((row) => row.id !== 'report-secret');
  const firstKept = stored.length === 1 && stored[0].get('doneToday') === reportForm.doneToday;
  results.push({ probe: 'Data W2 resend: first stored content kept', expected: 'first content', actual: firstKept ? 'first content' : 'changed', leaked: 'n/a', result: firstKept ? 'PASS' : 'FAIL' });
}

async function classDocProbe(probe, expected, path, token) {
  const res = await fetch(`http://${EMULATOR}/v1/projects/${PROJECT_ID}/databases/(default)/documents/${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  const text = await res.text();
  const leaked = PERSONAL_SECRETS.filter((secret) => text.includes(secret));
  const pass = expected.includes(res.status) && leaked.length === 0;
  results.push({ probe, expected: expected.join('/'), actual: res.status, leaked: leaked.join(',') || '-', result: pass ? 'PASS' : 'FAIL' });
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
  await api(base, 'API tampered params: reportId/projectId/fileId', [200], 'student-workspace', {
    body: { classCode: 'WEB1', studentId: 'a', reportId: 'report-secret', projectId: 'DuAnBiMat', fileId: 'drive-victim' },
  });
  await api(base, 'API tampered params: class-context role/fields/studentId', [200], 'class-context', {
    body: { classCode: 'WEB1', role: 'admin', fields: ['studentAccessCode'], studentId: 'a' },
  });
  await api(base, 'API tampered method: GET with query params', [405], 'student-workspace', { method: 'GET', query: '?classCode=WEB1&studentId=a' });
  await api(base, 'API public class-context', [200], 'class-context', { body: { classCode: 'WEB1' } });
  await api(base, 'API public class-roster', [200], 'class-roster', { body: { classCode: 'WEB1' } });
  await api(base, 'API student-action wrong name (forged identity)', [403], 'student-action', {
    body: { action: 'update-links', classCode: 'WEB1', studentId: 'a', studentName: 'Binh Probe', form: { github: 'https://github.com/x/y' } },
  });
  await api(base, 'API direct file route: list my submissions', [400, 403], 'drive-list-my-submissions', { body: { classCode: 'WEB1', studentId: 'a' } });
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
    await classDocProbe(`URL ${label}: classes/WEB1 open class (main rule, no personal data)`, [200], 'classes/WEB1', token);
    await firestoreDoc(`URL ${label}: classes/HID1 hidden class`, [403], 'classes/HID1', token);
    await firestoreQuery(`Query ${label}: reports where studentId == a`, [403], 'reports', 'studentId', 'a', token);
    await firestoreQuery(`Query ${label}: students where classId == WEB1`, [403], 'students', 'classId', 'WEB1', token);
    await firestoreQuery(`Query ${label}: students where projectNameStatus == approved`, [403], 'students', 'projectNameStatus', 'approved', token);
    await firestoreQuery(`Query ${label}: students where projectNameStatus == pending`, [403], 'students', 'projectNameStatus', 'pending', token);
  }
  await proposalStateProbes(base);
  await firestoreDoc('URL guest: public curriculumPrograms/web', [200], 'curriculumPrograms/web', '');
  for (const path of ['students/a', 'reports/report-secret', 'submissions/sub-victim', 'classes/WEB1']) {
    const res = await fetch(`http://${EMULATOR}/v1/projects/${PROJECT_ID}/databases/(default)/documents/${path}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const text = await res.text();
    const full = path !== 'students/a' || (text.includes('DuAnBiMat') && text.includes('approved') && text.includes('currentProgressPercent'));
    results.push({ probe: `URL admin: ${path}`, expected: '200', actual: res.status, leaked: 'n/a (admin)', result: res.status === 200 && full ? 'PASS' : 'FAIL' });
  }
  const adminQuery = await fetch(`http://${EMULATOR}/v1/projects/${PROJECT_ID}/databases/(default)/documents:runQuery`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'students' }], where: { fieldFilter: { field: { fieldPath: 'projectNameStatus' }, op: 'EQUAL', value: { stringValue: 'pending' } } } } }),
  });
  const adminQueryText = await adminQuery.text();
  results.push({
    probe: 'Query admin: students where projectNameStatus == pending',
    expected: '200 + rows',
    actual: adminQuery.status,
    leaked: 'n/a (admin)',
    result: adminQuery.status === 200 && adminQueryText.includes('Phuong Probe') ? 'PASS' : 'FAIL',
  });
} finally {
  server.close();
}

console.table(results);
console.log('Firestore before/after per fixture (status | submission | projectName, or report count):');
console.table(evidence);
const failed = results.filter((row) => row.result !== 'PASS');
console.log(`${results.length - failed.length}/${results.length} probes passed`);
process.exit(failed.length ? 1 : 0);
