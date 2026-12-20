import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';

const PROJECT_ID = 'demo-hungtran-pm-retired-rules';
const CLASS_CODE = 'PY101';
const STUDENT_ID = 'student-1';
const ADMIN_EMAIL = 'admin@test.com';
const SESSION_ID = 'showdown-session-1';
const LEGACY_ID = `${CLASS_CODE}__${STUDENT_ID}__lesson-2`;

const RETIRED_DOCS = [
  `showdownSessions/${SESSION_ID}`,
  `showdownSessions/${SESSION_ID}/participants/${STUDENT_ID}`,
  `showdownSessions/${SESSION_ID}/responses/${STUDENT_ID}__startup__0`,
  `showdownAnswerKeys/${SESSION_ID}`,
  'showdownQuestions/question-1',
  'showdownMatrices/matrix-1',
  `knowledgeReports/${LEGACY_ID}`,
  `knowledgeReportReceipts/${LEGACY_ID}`,
  `knowledgeReportStudentSummaries/${LEGACY_ID}`,
  `studentFeedbackIndex/${CLASS_CODE}__${STUDENT_ID}`,
];

const RETIRED_COLLECTIONS = [
  'showdownSessions',
  `showdownSessions/${SESSION_ID}/participants`,
  `showdownSessions/${SESSION_ID}/responses`,
  'showdownAnswerKeys',
  'showdownQuestions',
  'showdownMatrices',
  'knowledgeReports',
  'knowledgeReportReceipts',
  'knowledgeReportStudentSummaries',
  'studentFeedbackIndex',
];

let testEnv;

function legacyDoc(path) {
  return {
    classCode: CLASS_CODE,
    studentId: STUDENT_ID,
    status: 'finished',
    legacyPath: path,
  };
}

const actors = {
  guest: () => testEnv.unauthenticatedContext().firestore(),
  student: () => testEnv.authenticatedContext(`student-${STUDENT_ID}`, { studentId: STUDENT_ID }).firestore(),
  nonAdminTeacher: () => testEnv.authenticatedContext('teacher', { email: 'teacher@test.com' }).firestore(),
};

function adminDb() {
  return testEnv.authenticatedContext(ADMIN_EMAIL, { email: ADMIN_EMAIL }).firestore();
}

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: readFileSync('firestore.rules', 'utf8'),
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await Promise.all([
      db.doc(`admins/${ADMIN_EMAIL}`).set({ active: true }),
      db.doc(`classes/${CLASS_CODE}`).set({
        classCode: CLASS_CODE,
        status: 'active',
        hidden: false,
        curriculumProgramId: 'python-basic',
        curriculumCurrentSession: 2,
        curriculumPhase: 'learning',
      }),
      db.doc(`students/${STUDENT_ID}`).set({
        fullName: 'An Nguyen',
        classId: CLASS_CODE,
        active: true,
      }),
      ...RETIRED_DOCS.map((path) => db.doc(path).set(legacyDoc(path))),
    ]);
  });
});

afterAll(async () => {
  await testEnv.cleanup();
});

describe('retired Coding Showdown and Knowledge Feedback collections', () => {
  for (const [actorName, getDb] of Object.entries(actors)) {
    describe(`${actorName} access`, () => {
      it('cannot read any retired document or list any retired collection', async () => {
        const db = getDb();
        for (const path of RETIRED_DOCS) {
          await assertFails(db.doc(path).get());
        }
        for (const path of RETIRED_COLLECTIONS) {
          await assertFails(db.collection(path).get());
        }
      });

      it('cannot create, update, or delete retired documents', async () => {
        const db = getDb();
        for (const path of RETIRED_DOCS) {
          await assertFails(db.doc(`${path}-new`).set(legacyDoc(path)));
          await assertFails(db.doc(path).update({ status: 'reopened' }));
          await assertFails(db.doc(path).delete());
        }
      });
    });
  }

  it('lets an Admin read retired documents and list retired collections', async () => {
    const db = adminDb();
    for (const path of RETIRED_DOCS) {
      await assertSucceeds(db.doc(path).get());
    }
    for (const path of RETIRED_COLLECTIONS) {
      await assertSucceeds(db.collection(path).get());
    }
  });
});
