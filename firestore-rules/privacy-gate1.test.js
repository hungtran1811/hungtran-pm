import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import 'firebase/compat/firestore';

const PROJECT_ID = 'demo-hungtran-pm-privacy';
const CLASS_CODE = 'PRIV101';
const STUDENT_A = 'student-a';
const STUDENT_B = 'student-b';
const ADMIN_EMAIL = 'admin@test.com';
const PROGRAM_ID = 'web-basic';
const LESSON_ID = 'lesson-1';

let testEnv;

const guestDb = () => testEnv.unauthenticatedContext().firestore();
const studentDb = (studentId = STUDENT_A) =>
  testEnv.authenticatedContext(`uid-${studentId}`, { studentId, classCode: CLASS_CODE }).firestore();
const signedInNonAdminDb = () =>
  testEnv.authenticatedContext('uid-parent', { email: 'parent@test.com' }).firestore();
const adminDb = () => testEnv.authenticatedContext(ADMIN_EMAIL, { email: ADMIN_EMAIL }).firestore();

const ADMIN_ONLY_DOCS = {
  progress: `students/${STUDENT_A}`,
  otherStudent: `students/${STUDENT_B}`,
  report: `reports/report-a`,
  codeSubmission: `projectCodeSubmissions/${CLASS_CODE}__${STUDENT_A}__1`,
  codeFile: `projectCodeSubmissions/${CLASS_CODE}__${STUDENT_A}__1/files/file-1`,
  submission: 'submissions/sub-a',
  uploadSession: 'submissionUploadSessions/token-a',
  knowledgeReport: 'knowledgeReports/kr-a',
  knowledgeSummary: `knowledgeReportStudentSummaries/${CLASS_CODE}__${STUDENT_A}`,
  knowledgeReceipt: `knowledgeReportReceipts/${CLASS_CODE}__${STUDENT_A}__${LESSON_ID}`,
  feedbackIndex: `studentFeedbackIndex/${CLASS_CODE}__${STUDENT_A}`,
  quizReceipt: `quizAttemptReceipts/${CLASS_CODE}__${STUDENT_A}__${LESSON_ID}`,
  quizLatest: `studentQuizLatest/${CLASS_CODE}__${STUDENT_A}__${LESSON_ID}`,
  quizSubmission: 'studentQuizSubmissions/quiz-sub-a',
  practiceSubmission: `practiceQuizSubmissions/${CLASS_CODE}__${STUDENT_A}__${LESSON_ID}`,
  classStudentState: `classStudentStates/${CLASS_CODE}__${STUDENT_A}`,
};

const CLASS_DOC = `classes/${CLASS_CODE}`;
const HIDDEN_CLASS_DOC = 'classes/PRIVHIDDEN';
const PERSONAL_FIELD = /^(fullName|students?|project\w*|current\w*|report\w*|latestReport\w*|submission\w*|presentStudentIds)$/;

const OWNED_QUERIES = [
  ['students', 'classId', CLASS_CODE],
  ['reports', 'studentId', STUDENT_A],
  ['submissions', 'studentId', STUDENT_A],
  ['projectCodeSubmissions', 'studentId', STUDENT_A],
  ['knowledgeReports', 'studentId', STUDENT_A],
  ['knowledgeReportStudentSummaries', 'studentId', STUDENT_A],
  ['studentQuizLatest', 'studentId', STUDENT_A],
  ['practiceQuizSubmissions', 'studentId', STUDENT_A],
  ['classStudentStates', 'studentId', STUDENT_A],
];

function studentRecord(id, fullName, extra = {}) {
  return {
    id,
    fullName,
    classId: CLASS_CODE,
    active: true,
    projectName: `Dự án riêng ${id}`,
    projectNameSubmission: `Dự án riêng ${id}`,
    projectNameStatus: 'approved',
    projectNameReviewNote: `Ghi chú riêng của admin cho ${id}`,
    projectTopic: 'Chủ đề riêng',
    projectGithubUrl: `https://github.com/private/${id}`,
    currentProgressPercent: 60,
    currentStage: 'Xây dựng sản phẩm',
    currentStatus: 'Cần hỗ trợ',
    currentDifficulties: 'Khó khăn riêng',
    latestReportId: 'report-a',
    ...extra,
  };
}

async function seed() {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    const owned = { classCode: CLASS_CODE, studentId: STUDENT_A };
    await Promise.all([
      db.doc(`admins/${ADMIN_EMAIL}`).set({ email: ADMIN_EMAIL, active: true }),
      db.doc(CLASS_DOC).set({
        classCode: CLASS_CODE,
        status: 'active',
        hidden: false,
        finalMode: 'project',
        curriculumProgramId: PROGRAM_ID,
        curriculumCurrentSession: 1,
        studentAccessCode: 'PRIV-101',
        studentCount: 2,
        activeSpySessionId: 'spy-priv',
        activeShowdownSessionId: null,
      }),
      db.doc(HIDDEN_CLASS_DOC).set({ classCode: 'PRIVHIDDEN', status: 'active', hidden: true }),
      db.doc(ADMIN_ONLY_DOCS.progress).set(studentRecord(STUDENT_A, 'An Nguyen')),
      db.doc(ADMIN_ONLY_DOCS.otherStudent).set(studentRecord(STUDENT_B, 'Binh Tran')),
      db.doc(ADMIN_ONLY_DOCS.report).set({
        ...owned,
        progressPercent: 60,
        status: 'Cần hỗ trợ',
        doneToday: 'Nội dung báo cáo riêng',
        nextGoal: 'Mục tiêu riêng',
        teacherComment: 'Nhận xét riêng',
      }),
      db.doc(ADMIN_ONLY_DOCS.codeSubmission).set({ ...owned, sessionNumber: 1, files: [] }),
      db.doc(ADMIN_ONLY_DOCS.codeFile).set({ content: 'print("private")' }),
      db.doc(ADMIN_ONLY_DOCS.submission).set({
        ...owned,
        lessonKey: 'B01',
        driveFileId: 'drive-file-private',
        storedFileName: 'PRIV101_AnNguyen_B01.zip',
        isLatest: true,
      }),
      db.doc(ADMIN_ONLY_DOCS.uploadSession).set({ ...owned, driveFolderId: 'folder-private' }),
      db.doc(ADMIN_ONLY_DOCS.knowledgeReport).set({ ...owned, understoodTopics: 'riêng' }),
      db.doc(ADMIN_ONLY_DOCS.knowledgeSummary).set({ ...owned, understoodTopics: 'riêng' }),
      db.doc(ADMIN_ONLY_DOCS.knowledgeReceipt).set({ ...owned, lessonId: LESSON_ID }),
      db.doc(ADMIN_ONLY_DOCS.feedbackIndex).set({ ...owned, lessonIds: [LESSON_ID] }),
      db.doc(ADMIN_ONLY_DOCS.quizReceipt).set({ ...owned, lessonId: LESSON_ID, mcqPercent: 40 }),
      db.doc(ADMIN_ONLY_DOCS.quizLatest).set({ ...owned, lessonId: LESSON_ID, attemptNumber: 1 }),
      db.doc(ADMIN_ONLY_DOCS.quizSubmission).set({ ...owned, mcqPercent: 40 }),
      db.doc(ADMIN_ONLY_DOCS.practiceSubmission).set({ ...owned, lessonId: LESSON_ID, mcqPercent: 100 }),
      db.doc(ADMIN_ONLY_DOCS.classStudentState).set({ ...owned, state: 'active' }),
      db.doc(`curriculumPrograms/${PROGRAM_ID}`).set({ id: PROGRAM_ID, active: true, name: 'Web Basic' }),
      db.doc(`curriculumPrograms/${PROGRAM_ID}/lessons/${LESSON_ID}`).set({ title: 'Buổi 1', sessionNumber: 1 }),
      db.doc(`quizPublicQuestionBanks/${PROGRAM_ID}__${LESSON_ID}`).set({ programId: PROGRAM_ID, enabled: true }),
    ]);
  });
}

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { rules: readFileSync(process.env.RULES_FILE || 'firestore.rules', 'utf8') },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await seed();
});

afterAll(async () => {
  await testEnv?.cleanup();
});

describe('Gate 1 privacy matrix (Option A)', () => {
  it('1. guest cannot read student progress', async () => {
    await assertFails(guestDb().doc(ADMIN_ONLY_DOCS.progress).get());
    await assertFails(guestDb().collection('students').where('classId', '==', CLASS_CODE).get());
  });

  it('2. a student session cannot read its own progress', async () => {
    await assertFails(studentDb(STUDENT_A).doc(ADMIN_ONLY_DOCS.progress).get());
  });

  it('3. a student session cannot read another student progress', async () => {
    await assertFails(studentDb(STUDENT_A).doc(ADMIN_ONLY_DOCS.otherStudent).get());
    await assertFails(signedInNonAdminDb().doc(ADMIN_ONLY_DOCS.otherStudent).get());
  });

  it('4. student and guest cannot read reports or report history', async () => {
    for (const db of [guestDb(), studentDb(STUDENT_A)]) {
      await assertFails(db.doc(ADMIN_ONLY_DOCS.report).get());
      await assertFails(db.collection('reports').where('studentId', '==', STUDENT_A).get());
    }
  });

  it('5. student and guest cannot read personal project data or code files', async () => {
    for (const db of [guestDb(), studentDb(STUDENT_A)]) {
      await assertFails(db.doc(ADMIN_ONLY_DOCS.codeSubmission).get());
      await assertFails(db.doc(ADMIN_ONLY_DOCS.codeFile).get());
      await assertFails(db.collection(`${ADMIN_ONLY_DOCS.codeSubmission}/files`).get());
    }
  });

  it('6. student cannot read the private admin note stored on the student record', async () => {
    await assertFails(studentDb(STUDENT_A).doc(ADMIN_ONLY_DOCS.progress).get());
    await assertFails(guestDb().doc(ADMIN_ONLY_DOCS.progress).get());
  });

  it('7. student and guest cannot read submission metadata or upload sessions', async () => {
    for (const db of [guestDb(), studentDb(STUDENT_A)]) {
      await assertFails(db.doc(ADMIN_ONLY_DOCS.submission).get());
      await assertFails(db.collection('submissions').where('studentId', '==', STUDENT_A).get());
      await assertFails(db.doc(ADMIN_ONLY_DOCS.uploadSession).get());
    }
  });

  it('7b. student and guest cannot read per-student learning history or analytics', async () => {
    const analytics = [
      ADMIN_ONLY_DOCS.knowledgeReport,
      ADMIN_ONLY_DOCS.knowledgeSummary,
      ADMIN_ONLY_DOCS.knowledgeReceipt,
      ADMIN_ONLY_DOCS.feedbackIndex,
      ADMIN_ONLY_DOCS.quizReceipt,
      ADMIN_ONLY_DOCS.quizLatest,
      ADMIN_ONLY_DOCS.quizSubmission,
      ADMIN_ONLY_DOCS.practiceSubmission,
      ADMIN_ONLY_DOCS.classStudentState,
    ];
    for (const db of [guestDb(), studentDb(STUDENT_A)]) {
      for (const path of analytics) {
        await assertFails(db.doc(path).get());
      }
    }
  });

  it('8. admin keeps read access to every Admin-only document', async () => {
    const db = adminDb();
    for (const path of Object.values(ADMIN_ONLY_DOCS)) {
      if (path === ADMIN_ONLY_DOCS.uploadSession) continue;
      await assertSucceeds(db.doc(path).get());
    }
    for (const [collection, field, value] of OWNED_QUERIES) {
      await assertSucceeds(db.collection(collection).where(field, '==', value).get());
    }
  });

  it('9. public lesson and class resources stay readable for guests', async () => {
    const db = guestDb();
    await assertSucceeds(db.doc(`curriculumPrograms/${PROGRAM_ID}`).get());
    await assertSucceeds(db.doc(`curriculumPrograms/${PROGRAM_ID}/lessons/${LESSON_ID}`).get());
    await assertSucceeds(db.doc(`quizPublicQuestionBanks/${PROGRAM_ID}__${LESSON_ID}`).get());
  });

  it('9b. an open class document stays readable as on main and carries no per-student data', async () => {
    for (const db of [guestDb(), studentDb(STUDENT_A)]) {
      const snap = await assertSucceeds(db.doc(CLASS_DOC).get());
      const personal = Object.keys(snap.data()).filter((key) => PERSONAL_FIELD.test(key));
      expect(personal).toEqual([]);
      expect(snap.data().activeSpySessionId).toBe('spy-priv');
      await assertFails(db.doc(HIDDEN_CLASS_DOC).get());
      await assertFails(db.doc(CLASS_DOC).update({ activeSpySessionId: 'forged' }));
    }
    await assertSucceeds(adminDb().doc(CLASS_DOC).get());
    await assertSucceeds(adminDb().doc(HIDDEN_CLASS_DOC).get());
  });

  it('10. forged identifiers in queries leak nothing', async () => {
    const forged = [
      studentDb(STUDENT_B),
      testEnv.authenticatedContext('uid-forged', { studentId: STUDENT_A, admin: true }).firestore(),
      testEnv.authenticatedContext('uid-forged-email', { email: 'not-admin@test.com', studentId: STUDENT_A }).firestore(),
    ];
    for (const db of forged) {
      await assertFails(db.doc(ADMIN_ONLY_DOCS.progress).get());
      for (const [collection, field, value] of OWNED_QUERIES) {
        await assertFails(db.collection(collection).where(field, '==', value).get());
      }
      await assertFails(db.collectionGroup('files').get());
      await assertFails(db.collectionGroup('participants').get());
    }
  });

  it('11. guest and student cannot infer proposal state; admin reads it', async () => {
    const statusQueries = [
      ['projectNameStatus', '==', 'approved'],
      ['projectNameStatus', '==', 'pending'],
      ['projectNameStatus', 'in', ['approved', 'pending', 'rejected']],
      ['projectName', '!=', ''],
    ];
    const outsiders = [
      guestDb(),
      studentDb(STUDENT_A),
      signedInNonAdminDb(),
      testEnv.authenticatedContext('uid-forged-step', { studentId: STUDENT_A, projectStep: 'approved' }).firestore(),
    ];
    for (const db of outsiders) {
      for (const id of [STUDENT_A, STUDENT_B]) await assertFails(db.doc(`students/${id}`).get());
      for (const [field, op, value] of statusQueries) {
        await assertFails(db.collection('students').where(field, op, value).get());
        await assertFails(db.collection('students').where('classId', '==', CLASS_CODE).where(field, op, value).get());
      }
      await assertFails(db.collection('students').get());
    }
    const admin = adminDb();
    const snap = await assertSucceeds(admin.doc(`students/${STUDENT_A}`).get());
    if (snap.data()?.projectNameStatus !== 'approved') throw new Error('Admin must read projectNameStatus');
    await assertSucceeds(admin.collection('students').where('projectNameStatus', '==', 'approved').get());
  });
});
