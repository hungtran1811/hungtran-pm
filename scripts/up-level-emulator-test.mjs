import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';

const projectId = process.env.VITE_FIREBASE_PROJECT_ID || 'hungtran-pm';
const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
process.env.FIREBASE_SERVICE_ACCOUNT = JSON.stringify({
  type: 'service_account',
  project_id: projectId,
  client_email: `smoke@${projectId}.iam.gserviceaccount.com`,
  private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }),
});
process.env.GCLOUD_PROJECT = projectId;
process.env.FIRESTORE_EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8085';
process.env.FIREBASE_AUTH_EMULATOR_HOST = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
process.env.VITE_USE_FIREBASE_EMULATORS = 'true';
process.env.VITE_FIREBASE_API_KEY = 'fake-api-key';
process.env.VITE_FIREBASE_AUTH_DOMAIN = `${projectId}.firebaseapp.com`;
process.env.VITE_FIREBASE_PROJECT_ID = projectId;
process.env.VITE_FIREBASE_STORAGE_BUCKET = `${projectId}.appspot.com`;
process.env.VITE_FIREBASE_MESSAGING_SENDER_ID = '123456789';
process.env.VITE_FIREBASE_APP_ID = '1:123456789:web:smoke';

const [{ getAdminDb }, { getAuth: getAdminAuth }, { executeUpLevelTransaction }, webAuth, { handler: upLevelHandler }] = await Promise.all([
  import('../netlify/functions/_lib/firebaseAdmin.js'),
  import('firebase-admin/auth'),
  import('../netlify/functions/_lib/upLevelTransaction.js'),
  import('firebase/auth'),
  import('../netlify/functions/up-level.js'),
  import('../src/config/firebase.js'),
]);
const db = getAdminDb();
const adminAuth = getAdminAuth();
const email = 'admin-up-level@example.com';
const password = 'AdminUpLevel123!';
try { await adminAuth.getUserByEmail(email); } catch { await adminAuth.createUser({ email, password }); }
await db.doc(`admins/${email}`).set({ email, active: true });
await db.doc('curriculumPrograms/source').set({ active: true, name: 'Source Program', totalSessionCount: 8, finalMode: 'project' });
await db.doc('curriculumPrograms/target').set({ active: true, name: 'Target Program', totalSessionCount: 10, finalMode: 'project' });
await db.doc('classes/SRC1').set({
  classCode: 'SRC1', className: 'Source', status: 'active', hidden: false,
  curriculumProgramId: 'source', curriculumPhase: 'learning', curriculumCurrentSession: 8,
  currentCourseRunId: 'run-src-1', currentCourseStartedAt: new Date('2026-01-01T00:00:00Z'),
  courseHistory: [{ courseRunId: 'run-old', programId: 'legacy', programName: 'Legacy', endedAt: new Date('2025-12-01T00:00:00Z') }],
});
await db.doc('students/active-1').set({ id: 'active-1', fullName: 'Active One', classId: 'SRC1', classCode: 'SRC1', active: true, projectName: 'Old App', projectNameStatus: 'approved', currentProgressPercent: 65, currentStage: 'Xây dựng sản phẩm', currentStatus: 'Đang làm', projectGithubUrl: 'https://github.com/old', pastCourses: [], latestReportId: 'report-old' });
await db.doc('students/inactive-1').set({ id: 'inactive-1', fullName: 'Inactive One', classId: 'SRC1', classCode: 'SRC1', active: false, currentProgressPercent: 33, projectName: 'Inactive App', pastCourses: [{ courseRunId: 'prior' }] });
await db.doc('reports/report-old').set({ classCode: 'SRC1', studentId: 'active-1', progressPercent: 65 });
await db.doc('classes/TAKEN').set({ classCode: 'TAKEN', status: 'active', hidden: false, currentCourseRunId: 'run-taken' });
await db.doc('classes/SRC2').set({
  classCode: 'SRC2', className: 'Collision source', status: 'active', hidden: false,
  curriculumProgramId: 'source', curriculumPhase: 'learning', curriculumCurrentSession: 2,
  currentCourseRunId: 'run-src-2',
});
await db.doc('classes/SRC3').set({
  classCode: 'SRC3', className: 'Concurrent source', status: 'active', hidden: false,
  curriculumProgramId: 'source', curriculumPhase: 'learning', curriculumCurrentSession: 8,
  currentCourseRunId: 'run-src-3',
});
await db.doc('students/concurrent-1').set({ id: 'concurrent-1', fullName: 'Concurrent One', classId: 'SRC3', classCode: 'SRC3', active: true, pastCourses: [] });
const credential = await webAuth.signInWithEmailAndPassword(webAuth.getAuth(), email, password);
const idToken = await credential.user.getIdToken();
const callUpLevel = async (body, token = idToken) => upLevelHandler({
  httpMethod: 'POST',
  headers: { authorization: `Bearer ${token}` },
  body: JSON.stringify(body),
});
const unauthenticatedResponse = await upLevelHandler({ httpMethod: 'POST', headers: {}, body: '{}' });
assert.equal(unauthenticatedResponse.statusCode, 401);
const nonAdminEmail = 'student-up-level@example.com';
try { await adminAuth.getUserByEmail(nonAdminEmail); } catch { await adminAuth.createUser({ email: nonAdminEmail, password }); }
const nonAdminCredential = await webAuth.signInWithEmailAndPassword(webAuth.getAuth(), nonAdminEmail, password);
const nonAdminResponse = await callUpLevel({}, await nonAdminCredential.user.getIdToken());
assert.equal(nonAdminResponse.statusCode, 403);
const collisionResponse = await callUpLevel({
  sourceClassCode: 'SRC2', targetClassCode: 'TAKEN', targetClassName: 'Taken', targetProgramId: 'target', selectedStudentIds: [],
});
assert.equal(collisionResponse.statusCode, 400);
assert.match(JSON.parse(collisionResponse.body).error, /đã tồn tại|tồn tại/i);
const concurrentResults = await Promise.allSettled([
  executeUpLevelTransaction(db, { sourceClassCode: 'SRC3', targetClassCode: 'DST3A', targetClassName: 'Target A', targetProgramId: 'target', selectedStudentIds: ['concurrent-1'] }),
  executeUpLevelTransaction(db, { sourceClassCode: 'SRC3', targetClassCode: 'DST3B', targetClassName: 'Target B', targetProgramId: 'target', selectedStudentIds: ['concurrent-1'] }),
]);
assert.equal(concurrentResults.filter((result) => result.status === 'fulfilled').length, 1);
assert.equal(concurrentResults.filter((result) => result.status === 'rejected').length, 1);
assert.match(concurrentResults.find((result) => result.status === 'rejected').reason.message, /Operation này đã được dùng|đã có lớp kế tiếp/i);
const firstResponse = await callUpLevel({
  sourceClassCode: 'SRC1', targetClassCode: 'DST1', targetClassName: 'Target', targetProgramId: 'target', selectedStudentIds: ['active-1'],
});
assert.equal(firstResponse.statusCode, 200);
const first = JSON.parse(firstResponse.body);
assert.equal(first.alreadyCompleted, false);
assert.match(first.targetCourseRunId, /^cr-/);
const retryResponse = await callUpLevel({
  sourceClassCode: 'SRC1', targetClassCode: 'DST1', targetClassName: 'Target', targetProgramId: 'target', selectedStudentIds: ['active-1'], expectedRequestHash: first.requestHash,
});
assert.equal(retryResponse.statusCode, 200);
const retry = JSON.parse(retryResponse.body);
assert.equal(retry.alreadyCompleted, true);
const mismatchResponse = await callUpLevel({ sourceClassCode: 'SRC1', targetClassCode: 'DST1', targetClassName: 'Other', targetProgramId: 'target', selectedStudentIds: ['active-1'], expectedRequestHash: 'wrong-hash' });
assert.equal(mismatchResponse.statusCode, 409);
assert.match(JSON.parse(mismatchResponse.body).error, /Operation này đã được dùng/);
const source = (await db.doc('classes/SRC1').get()).data();
const target = (await db.doc('classes/DST1').get()).data();
const active = (await db.doc('students/active-1').get()).data();
const inactive = (await db.doc('students/inactive-1').get()).data();
const operation = (await db.doc(`adminOperations/${first.operationId}`).get()).data();
assert.equal(source.status, 'completed');
assert.equal(source.nextClassCode, 'DST1');
assert.equal(source.studentCount, 1);
assert.equal(target.curriculumCurrentSession, 0);
assert.equal(target.currentCourseRunId, first.targetCourseRunId);
assert.equal(active.classId, 'DST1');
assert.equal(active.currentProgressPercent, 0);
assert.equal(active.pastCourses.at(-1).courseRunId, first.sourceCourseRunId);
assert.equal(inactive.classId, 'SRC1');
assert.equal(inactive.currentProgressPercent, 33);
assert.equal(typeof source.courseHistory.at(-1).endedAt.toDate, 'function');
assert.equal(operation.status, 'completed');
console.log(JSON.stringify({ projectId, first, retry, source: { status: source.status, nextClassCode: source.nextClassCode, history: source.courseHistory.length }, target: { currentCourseRunId: target.currentCourseRunId, session: target.curriculumCurrentSession }, active: { classId: active.classId, progress: active.currentProgressPercent, pastCourses: active.pastCourses.length }, inactive: { classId: inactive.classId, progress: inactive.currentProgressPercent }, concurrent: { fulfilled: 1, rejected: 1 }, authBoundary: { unauthenticated: unauthenticatedResponse.statusCode, nonAdmin: nonAdminResponse.statusCode }, timestamp: true, collisionFixture: 'TAKEN' }));
