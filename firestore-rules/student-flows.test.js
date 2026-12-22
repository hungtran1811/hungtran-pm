import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import firebase from 'firebase/compat/app';
import 'firebase/compat/firestore';

const PROJECT_ID = 'demo-hungtran-pm-rules';
const CLASS_CODE = 'PY101';
const FINAL_CLASS_CODE = 'FINAL101';
const PROPOSAL_CLASS_CODE = 'PROJECT101';
const INACTIVE_PROPOSAL_CLASS_CODE = 'PROJECT-INACTIVE';
const HIDDEN_PROPOSAL_CLASS_CODE = 'PROJECT-HIDDEN';
const EXAM_CLASS_CODE = 'EXAM101';
const STUDENT_ID = 'student-1';
const FINAL_STUDENT_ID = 'student-final';
const PROPOSAL_STUDENT_ID = 'student-project';
const INACTIVE_PROPOSAL_STUDENT_ID = 'student-project-inactive';
const INACTIVE_CLASS_STUDENT_ID = 'student-inactive-class';
const HIDDEN_CLASS_STUDENT_ID = 'student-hidden-class';
const EXAM_CLASS_STUDENT_ID = 'student-exam-class';
const STUDENT_NAME = 'An Nguyen';
const FINAL_STUDENT_NAME = 'Binh Tran';
const PROGRAM_ID = 'python-basic';
const LESSON_ID = 'lesson-2';
const SESSION_NUMBER = 2;

let testEnv;

function serverTimestamp() {
  return firebase.firestore.FieldValue.serverTimestamp();
}

function arrayUnion(value) {
  return firebase.firestore.FieldValue.arrayUnion(value);
}

function publicDb() {
  return testEnv.unauthenticatedContext().firestore();
}

function adminDb() {
  return testEnv.authenticatedContext('admin-user', { email: 'admin@example.com' }).firestore();
}

function feedbackBase() {
  const feedbackId = `${CLASS_CODE}__${STUDENT_ID}__${LESSON_ID}`;
  return {
    feedbackId,
    classCode: CLASS_CODE,
    studentId: STUDENT_ID,
    curriculumProgramId: PROGRAM_ID,
    sessionNumber: SESSION_NUMBER,
    lessonId: LESSON_ID,
    submittedAt: serverTimestamp(),
    createdAt: serverTimestamp(),
  };
}

function pendingQuizSubmission(submissionId = 'quiz-submission-1') {
  return {
    classCode: CLASS_CODE,
    studentId: STUDENT_ID,
    studentName: STUDENT_NAME,
    programId: PROGRAM_ID,
    lessonId: LESSON_ID,
    curriculumProgramId: PROGRAM_ID,
    sessionNumber: SESSION_NUMBER,
    quizTitle: 'Exam quiz',
    lessonTitle: 'Lesson 2',
    attemptNumber: 1,
    maxAttempts: 3,
    timeLimitMinutes: 15,
    startedAtMs: 1000,
    durationSeconds: 60,
    responses: [
      {
        questionId: 'q1',
        questionType: 'mcq',
        prompt: 'Pick one',
        selectedIndex: 0,
        selectedLabel: 'A',
        isCorrect: null,
      },
    ],
    mcqCorrect: 0,
    mcqTotal: 1,
    mcqPercent: 0,
    codeCorrect: 0,
    codeGraded: 0,
    gradedCorrect: 0,
    gradedTotal: 0,
    gradedPercent: 0,
    unansweredCount: 0,
    gradingStatus: 'pending',
    timedOut: false,
    submitReason: 'manual',
    source: 'student-quiz-v2',
    submittedAt: serverTimestamp(),
    createdAt: serverTimestamp(),
    submissionId,
  };
}

function practiceSubmission(overrides = {}) {
  return {
    submissionId: `${CLASS_CODE}__${STUDENT_ID}__${LESSON_ID}`,
    classCode: CLASS_CODE,
    studentId: STUDENT_ID,
    studentName: STUDENT_NAME,
    programId: PROGRAM_ID,
    lessonId: LESSON_ID,
    curriculumProgramId: PROGRAM_ID,
    sessionNumber: SESSION_NUMBER,
    quizTitle: 'Practice quiz',
    lessonTitle: 'Lesson 2',
    attemptCount: 1,
    responses: [
      {
        questionId: 'p1',
        questionType: 'mcq',
        prompt: 'Practice',
        selectedIndex: 0,
        selectedLabel: 'A',
        isCorrect: true,
      },
    ],
    mcqCorrect: 1,
    mcqTotal: 1,
    mcqPercent: 100,
    gradingStatus: 'complete',
    source: 'practice-quiz-v1',
    submittedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

function projectProposalSubmission(overrides = {}) {
  return {
    projectNameSubmission: 'Classroom library',
    projectNameStatus: 'pending',
    projectNameReviewNote: '',
    projectNameSubmittedAt: serverTimestamp(),
    projectTopic: 'Classroom books',
    projectProblemSolution: 'Students need a simple way to find and borrow classroom books.',
    projectPlannedFeatures: 'Search books, track loans, and show return dates.',
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

function proposalStudent(classId, active = true) {
  return {
    fullName: 'Project Student',
    classId,
    active,
    projectName: '',
    projectNameSubmission: '',
    projectNameStatus: '',
    projectNameReviewNote: '',
  };
}

async function seedBaseline() {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await Promise.all([
      db.doc('admins/admin@example.com').set({ active: true, role: 'admin' }),
      db.doc(`classes/${CLASS_CODE}`).set({
        classCode: CLASS_CODE,
        status: 'active',
        hidden: false,
        curriculumProgramId: PROGRAM_ID,
        curriculumCurrentSession: SESSION_NUMBER,
        curriculumPhase: 'learning',
      }),
      db.doc(`classes/${FINAL_CLASS_CODE}`).set({
        classCode: FINAL_CLASS_CODE,
        status: 'active',
        hidden: false,
        curriculumProgramId: PROGRAM_ID,
        curriculumCurrentSession: 0,
        curriculumPhase: 'final',
        finalMode: 'project',
      }),
      db.doc(`classes/${PROPOSAL_CLASS_CODE}`).set({
        classCode: PROPOSAL_CLASS_CODE,
        status: 'active',
        hidden: false,
        finalMode: 'project',
      }),
      db.doc(`classes/${INACTIVE_PROPOSAL_CLASS_CODE}`).set({
        classCode: INACTIVE_PROPOSAL_CLASS_CODE,
        status: 'archived',
        hidden: false,
        finalMode: 'project',
      }),
      db.doc(`classes/${HIDDEN_PROPOSAL_CLASS_CODE}`).set({
        classCode: HIDDEN_PROPOSAL_CLASS_CODE,
        status: 'active',
        hidden: true,
        finalMode: 'project',
      }),
      db.doc(`classes/${EXAM_CLASS_CODE}`).set({
        classCode: EXAM_CLASS_CODE,
        status: 'active',
        hidden: false,
        finalMode: 'exam',
      }),
      db.doc(`students/${STUDENT_ID}`).set({
        id: STUDENT_ID,
        fullName: STUDENT_NAME,
        classId: CLASS_CODE,
        active: true,
        projectName: 'Learning app',
        projectNameStatus: 'approved',
      }),
      db.doc(`students/${FINAL_STUDENT_ID}`).set({
        id: FINAL_STUDENT_ID,
        fullName: FINAL_STUDENT_NAME,
        classId: FINAL_CLASS_CODE,
        active: true,
        projectName: 'Final learning app',
        projectNameStatus: 'approved',
      }),
      db.doc(`students/${PROPOSAL_STUDENT_ID}`).set(proposalStudent(PROPOSAL_CLASS_CODE)),
      db
        .doc(`students/${INACTIVE_PROPOSAL_STUDENT_ID}`)
        .set(proposalStudent(PROPOSAL_CLASS_CODE, false)),
      db
        .doc(`students/${INACTIVE_CLASS_STUDENT_ID}`)
        .set(proposalStudent(INACTIVE_PROPOSAL_CLASS_CODE)),
      db
        .doc(`students/${HIDDEN_CLASS_STUDENT_ID}`)
        .set(proposalStudent(HIDDEN_PROPOSAL_CLASS_CODE)),
      db.doc(`students/${EXAM_CLASS_STUDENT_ID}`).set(proposalStudent(EXAM_CLASS_CODE)),
      db.doc(`curriculumPrograms/${PROGRAM_ID}`).set({
        id: PROGRAM_ID,
        active: true,
        name: 'Python Basic',
      }),
      db.doc(`quizPublicQuestionBanks/${PROGRAM_ID}__${LESSON_ID}`).set({
        quizId: `${PROGRAM_ID}__${LESSON_ID}`,
        programId: PROGRAM_ID,
        lessonId: LESSON_ID,
        sessionNumber: SESSION_NUMBER,
        title: 'Exam quiz',
        enabled: true,
        allowRetake: true,
        maxAttempts: 3,
        questions: [{ id: 'q1', prompt: 'Pick one', options: ['A', 'B'] }],
      }),
      db.doc(`quizQuestionBanks/${PROGRAM_ID}__${LESSON_ID}`).set({
        programId: PROGRAM_ID,
        lessonId: LESSON_ID,
        answers: { q1: 0 },
      }),
      db.doc(`practiceQuizPublicBanks/${PROGRAM_ID}__${LESSON_ID}`).set({
        quizId: `${PROGRAM_ID}__${LESSON_ID}`,
        programId: PROGRAM_ID,
        lessonId: LESSON_ID,
        sessionNumber: SESSION_NUMBER,
        title: 'Practice quiz',
        enabled: true,
        questions: [{ id: 'p1', prompt: 'Practice', options: ['A', 'B'] }],
      }),
      db.doc(`practiceQuizAnswerBanks/${PROGRAM_ID}__${LESSON_ID}`).set({
        programId: PROGRAM_ID,
        lessonId: LESSON_ID,
        answers: { p1: 0 },
      }),
    ]);
  });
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
  await seedBaseline();
});

afterAll(async () => {
  await testEnv.cleanup();
});

describe('student-facing Firestore rules', () => {
  it('denies public reads to exam quiz answer banks', async () => {
    const db = publicDb();

    await assertFails(db.doc(`quizQuestionBanks/${PROGRAM_ID}__${LESSON_ID}`).get());
  });

  it('denies the retired feedback report, receipt, summary, and index batch', async () => {
    const db = publicDb();
    const feedbackId = `${CLASS_CODE}__${STUDENT_ID}__${LESSON_ID}`;
    const base = feedbackBase();
    const batch = db.batch();

    batch.set(db.doc(`knowledgeReports/${feedbackId}`), {
      ...base,
      studentName: STUDENT_NAME,
      understoodTopics: 'Loops and variables',
      unclearTopics: 'Nested loops',
      understandingLevel: 4,
      supportRequest: '',
    });
    batch.set(db.doc(`knowledgeReportReceipts/${feedbackId}`), base);
    batch.set(db.doc(`knowledgeReportStudentSummaries/${feedbackId}`), {
      feedbackId,
      classCode: CLASS_CODE,
      studentId: STUDENT_ID,
      curriculumProgramId: PROGRAM_ID,
      sessionNumber: SESSION_NUMBER,
      lessonId: LESSON_ID,
      understoodTopics: 'Loops and variables',
      unclearTopics: 'Nested loops',
      understandingLevel: 4,
      supportRequest: '',
      submittedAt: serverTimestamp(),
    });
    batch.set(
      db.doc(`studentFeedbackIndex/${CLASS_CODE}__${STUDENT_ID}`),
      {
        classCode: CLASS_CODE,
        studentId: STUDENT_ID,
        lessonIds: arrayUnion(LESSON_ID),
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );

    await assertFails(batch.commit());
  });

  it('denies a direct project proposal write because student writes use student-action', async () => {
    const db = publicDb();

    await assertFails(
      db.doc(`students/${PROPOSAL_STUDENT_ID}`).update(projectProposalSubmission()),
    );
  });

  it.each([
    'projectNameSubmission',
    'projectTopic',
    'projectProblemSolution',
    'projectPlannedFeatures',
  ])('denies a project proposal missing %s', async (field) => {
    const db = publicDb();
    const submission = projectProposalSubmission();
    delete submission[field];

    await assertFails(db.doc(`students/${PROPOSAL_STUDENT_ID}`).update(submission));
  });

  it.each([
    ['projectNameSubmission', 'ab'],
    ['projectTopic', 'ab'],
    ['projectProblemSolution', '123456789'],
    ['projectPlannedFeatures', '123456789'],
  ])('denies a project proposal when %s is too short', async (field, value) => {
    const db = publicDb();

    await assertFails(
      db
        .doc(`students/${PROPOSAL_STUDENT_ID}`)
        .update(projectProposalSubmission({ [field]: value })),
    );
  });

  it.each([
    ['projectNameSubmission', 81],
    ['projectTopic', 121],
    ['projectProblemSolution', 801],
    ['projectPlannedFeatures', 801],
  ])('denies a project proposal when %s is too long', async (field, length) => {
    const db = publicDb();

    await assertFails(
      db
        .doc(`students/${PROPOSAL_STUDENT_ID}`)
        .update(projectProposalSubmission({ [field]: 'x'.repeat(length) })),
    );
  });

  it('denies a project proposal that changes an extra student field', async () => {
    const db = publicDb();

    await assertFails(
      db.doc(`students/${PROPOSAL_STUDENT_ID}`).update(
        projectProposalSubmission({
          currentStage: 'Unexpected change',
        }),
      ),
    );
  });

  it.each([
    ['an inactive student', INACTIVE_PROPOSAL_STUDENT_ID],
    ['an inactive class', INACTIVE_CLASS_STUDENT_ID],
    ['a hidden class', HIDDEN_CLASS_STUDENT_ID],
    ['an exam class', EXAM_CLASS_STUDENT_ID],
  ])('denies a project proposal from %s', async (_scenario, studentId) => {
    const db = publicDb();

    await assertFails(db.doc(`students/${studentId}`).update(projectProposalSubmission()));
  });

  it('denies a direct progress report write because reports are Admin-only', async () => {
    const db = publicDb();
    const reportId = 'report-1';
    const batch = db.batch();

    batch.set(db.doc(`reports/${reportId}`), {
      classId: FINAL_CLASS_CODE,
      classCode: FINAL_CLASS_CODE,
      studentId: FINAL_STUDENT_ID,
      studentName: FINAL_STUDENT_NAME,
      projectName: 'Final learning app',
      progressPercent: 45,
      stage: 'Phân tích vấn đề',
      status: 'Đang làm',
      doneToday: 'Built the first working prototype',
      nextGoal: 'Collect feedback from classmates',
      difficulties: '',
      projectGithubUrl: 'https://github.com/example/final-learning-app',
      projectCanvaUrl: '',
      projectSlidesUrl: '',
      projectOtherUrl: 'https://example.com/app',
      submittedAt: serverTimestamp(),
      submittedDateKey: '2026-06-29',
      lessonKey: 'B02',
      source: 'student-form',
      createdAt: serverTimestamp(),
    });
    batch.update(db.doc(`students/${FINAL_STUDENT_ID}`), {
      currentProgressPercent: 45,
      currentStage: 'Phân tích vấn đề',
      currentStatus: 'Đang làm',
      currentDifficulties: '',
      lastReportedAt: serverTimestamp(),
      latestReportId: reportId,
      progressStalledCount: 0,
      projectGithubUrl: 'https://github.com/example/final-learning-app',
      projectCanvaUrl: '',
      projectSlidesUrl: '',
      projectOtherUrl: 'https://example.com/app',
      updatedAt: serverTimestamp(),
    });

    await assertFails(batch.commit());
  });

  it('denies a progress report without a valid lessonKey', async () => {
    const db = publicDb();
    const reportId = 'report-no-lesson';
    const batch = db.batch();

    batch.set(db.doc(`reports/${reportId}`), {
      classId: FINAL_CLASS_CODE,
      classCode: FINAL_CLASS_CODE,
      studentId: FINAL_STUDENT_ID,
      studentName: FINAL_STUDENT_NAME,
      projectName: 'Final learning app',
      progressPercent: 45,
      stage: 'Phân tích vấn đề',
      status: 'Đang làm',
      doneToday: 'Built the first working prototype',
      nextGoal: 'Collect feedback from classmates',
      difficulties: '',
      projectGithubUrl: 'https://github.com/example/final-learning-app',
      projectCanvaUrl: '',
      projectSlidesUrl: '',
      projectOtherUrl: 'https://example.com/app',
      submittedAt: serverTimestamp(),
      submittedDateKey: '2026-06-29',
      source: 'student-form',
      createdAt: serverTimestamp(),
    });
    batch.update(db.doc(`students/${FINAL_STUDENT_ID}`), {
      currentProgressPercent: 45,
      currentStage: 'Phân tích vấn đề',
      currentStatus: 'Đang làm',
      currentDifficulties: '',
      lastReportedAt: serverTimestamp(),
      latestReportId: reportId,
      progressStalledCount: 0,
      projectGithubUrl: 'https://github.com/example/final-learning-app',
      projectCanvaUrl: '',
      projectSlidesUrl: '',
      projectOtherUrl: 'https://example.com/app',
      updatedAt: serverTimestamp(),
    });

    await assertFails(batch.commit());
  });

  it('denies student snapshot updates without the matching report create', async () => {
    const db = publicDb();

    await assertFails(
      db.doc(`students/${FINAL_STUDENT_ID}`).update({
        currentProgressPercent: 45,
        currentStage: 'Phân tích vấn đề',
        currentStatus: 'Đang làm',
        currentDifficulties: '',
        lastReportedAt: serverTimestamp(),
        latestReportId: 'missing-report',
        progressStalledCount: 0,
        projectGithubUrl: 'https://github.com/example/final-learning-app',
        projectCanvaUrl: '',
        projectSlidesUrl: '',
        projectOtherUrl: '',
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it('denies direct product link writes because student documents are Admin-only', async () => {
    const db = publicDb();

    await assertFails(
      db.doc(`students/${FINAL_STUDENT_ID}`).update({
        projectGithubUrl: 'https://github.com/example/final-learning-app',
        projectCanvaUrl: '',
        projectSlidesUrl: '',
        projectOtherUrl: 'https://example.com/demo',
        updatedAt: serverTimestamp(),
      }),
    );

    await assertFails(
      db.doc(`students/${FINAL_STUDENT_ID}`).update({
        projectGithubUrl: 'https://github.com/example/final-learning-app',
        projectCanvaUrl: '',
        projectSlidesUrl: '',
        projectOtherUrl: 'not a url',
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it('allows pending quiz submission and latest status without exposing submission reads', async () => {
    const db = publicDb();
    const latestId = `${CLASS_CODE}__${STUDENT_ID}__${LESSON_ID}`;
    const submissionId = 'quiz-submission-1';
    const batch = db.batch();

    batch.set(
      db.doc(`studentQuizSubmissions/${submissionId}`),
      pendingQuizSubmission(submissionId),
    );
    batch.set(
      db.doc(`studentQuizLatest/${latestId}`),
      {
        classCode: CLASS_CODE,
        studentId: STUDENT_ID,
        lessonId: LESSON_ID,
        programId: PROGRAM_ID,
        curriculumProgramId: PROGRAM_ID,
        sessionNumber: SESSION_NUMBER,
        submissionId,
        attemptNumber: 1,
        submittedAt: serverTimestamp(),
      },
      { merge: true },
    );

    await assertSucceeds(batch.commit());
    await assertSucceeds(db.doc(`studentQuizLatest/${latestId}`).get());
    await assertFails(db.doc(`studentQuizSubmissions/${submissionId}`).get());
  });

  it('allows valid practice submissions and denies mismatched identities', async () => {
    const db = publicDb();
    const submissionId = `${CLASS_CODE}__${STUDENT_ID}__${LESSON_ID}`;

    await assertSucceeds(
      db.doc(`practiceQuizSubmissions/${submissionId}`).set(practiceSubmission(), { merge: true }),
    );

    await assertFails(
      db.doc(`practiceQuizSubmissions/${submissionId}`).set(
        practiceSubmission({
          studentId: 'student-2',
        }),
        { merge: true },
      ),
    );
  });

  it('allows final project code submission parent and file content flow', async () => {
    const db = publicDb();
    const docId = `${FINAL_CLASS_CODE}__${FINAL_STUDENT_ID}__1`;
    const fileId = 'file-1';

    await assertSucceeds(
      db.doc(`projectCodeSubmissions/${docId}`).set({
        classCode: FINAL_CLASS_CODE,
        studentId: FINAL_STUDENT_ID,
        studentName: FINAL_STUDENT_NAME,
        sessionNumber: 1,
        files: [],
        updatedAt: serverTimestamp(),
      }),
    );
    await assertSucceeds(
      db.doc(`projectCodeSubmissions/${docId}/files/${fileId}`).set({
        content: 'print("hello")',
      }),
    );
    await assertSucceeds(
      db.doc(`projectCodeSubmissions/${docId}`).update({
        files: [
          {
            id: fileId,
            name: 'main.py',
            contentType: 'text/x-python',
            sizeBytes: 14,
            uploadedAt: '2026-06-29T00:00:00.000Z',
          },
        ],
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it('denies code file content writes when the parent submission is missing', async () => {
    const db = publicDb();
    const docId = `${FINAL_CLASS_CODE}__${FINAL_STUDENT_ID}__1`;

    await assertFails(
      db.doc(`projectCodeSubmissions/${docId}/files/file-1`).set({
        content: 'print("hello")',
      }),
    );
  });

  it('denies client reads and writes on Drive submissions', async () => {
    const db = publicDb();
    const submissionRef = db.doc('submissions/drive-1');
    const sessionRef = db.doc('submissionUploadSessions/token-1');
    const materialSessionRef = db.doc('materialUploadSessions/token-material');

    await assertFails(
      submissionRef.set({
        classCode: CLASS_CODE,
        studentId: STUDENT_ID,
        lessonKey: 'B01',
        isLatest: true,
        status: 'submitted',
      }),
    );
    await assertFails(submissionRef.get());
    await assertFails(db.collection('submissions').where('classCode', '==', CLASS_CODE).get());
    await assertFails(sessionRef.set({ classCode: CLASS_CODE, studentId: STUDENT_ID }));
    await assertFails(sessionRef.get());
    await assertFails(materialSessionRef.set({ programId: PROGRAM_ID, lessonKey: 'L01' }));
    await assertFails(materialSessionRef.get());
  });

  it('keeps raw student documents Admin-only, including direct IDOR reads', async () => {
    const db = publicDb();
    const teacherDb = testEnv.authenticatedContext('teacher-user', { email: 'teacher@example.com' }).firestore();
    await assertFails(db.collection('students').where('active', '==', true).get());
    await assertFails(db.collection('students').where('classId', '==', CLASS_CODE).where('active', '==', true).get());
    await assertFails(db.doc(`students/${STUDENT_ID}`).get());
    await assertFails(db.doc(`reports/report-old`).get());
    await assertFails(teacherDb.doc(`students/${STUDENT_ID}`).get());
    await assertFails(teacherDb.doc(`reports/report-old`).get());
  });

  it('allows an active Admin to read history and operate idempotency records', async () => {
    const db = adminDb();
    await assertSucceeds(db.doc(`students/${STUDENT_ID}`).get());
    await assertSucceeds(db.doc(`reports/report-old`).get());
    await assertSucceeds(db.doc('adminOperations/rules-smoke').set({ status: 'completed' }));
    await assertSucceeds(db.doc('adminOperations/rules-smoke').get());
  });

  it('rejects a progress report that does not update the student in the same batch', async () => {
    const db = publicDb();
    await assertFails(db.doc('reports/report-alone').set({
      classId: FINAL_CLASS_CODE,
      classCode: FINAL_CLASS_CODE,
      studentId: FINAL_STUDENT_ID,
      studentName: FINAL_STUDENT_NAME,
      projectName: 'Final learning app',
      progressPercent: 45,
      stage: 'Phân tích vấn đề',
      status: 'Đang làm',
      doneToday: 'Built the first working prototype',
      nextGoal: 'Collect feedback from classmates',
      difficulties: '',
      projectGithubUrl: '',
      projectCanvaUrl: '',
      projectSlidesUrl: '',
      projectOtherUrl: '',
      submittedAt: serverTimestamp(),
      submittedDateKey: '2026-06-29',
      lessonKey: 'B02',
      source: 'student-form',
      createdAt: serverTimestamp(),
    }));
  });

  it('rejects direct progress writes regardless of report timing', async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await context.firestore().doc(`students/${FINAL_STUDENT_ID}`).update({
        lastReportedAt: firebase.firestore.Timestamp.now(),
      });
    });
    const db = publicDb();
    const reportId = 'report-too-soon';
    const batch = db.batch();
    batch.set(db.doc(`reports/${reportId}`), {
      classId: FINAL_CLASS_CODE,
      classCode: FINAL_CLASS_CODE,
      studentId: FINAL_STUDENT_ID,
      studentName: FINAL_STUDENT_NAME,
      projectName: 'Final learning app',
      progressPercent: 50,
      stage: 'Phân tích vấn đề',
      status: 'Đang làm',
      doneToday: 'Built the first working prototype',
      nextGoal: 'Collect feedback from classmates',
      difficulties: '',
      projectGithubUrl: 'https://github.com/example/final-learning-app',
      projectCanvaUrl: '',
      projectSlidesUrl: '',
      projectOtherUrl: 'https://example.com/app',
      submittedAt: serverTimestamp(),
      submittedDateKey: '2026-06-29',
      lessonKey: 'B02',
      source: 'student-form',
      createdAt: serverTimestamp(),
    });
    batch.update(db.doc(`students/${FINAL_STUDENT_ID}`), {
      currentProgressPercent: 50,
      currentStage: 'Phân tích vấn đề',
      currentStatus: 'Đang làm',
      currentDifficulties: '',
      lastReportedAt: serverTimestamp(),
      latestReportId: reportId,
      progressStalledCount: 0,
      projectGithubUrl: 'https://github.com/example/final-learning-app',
      projectCanvaUrl: '',
      projectSlidesUrl: '',
      projectOtherUrl: 'https://example.com/app',
      updatedAt: serverTimestamp(),
    });
    await assertFails(batch.commit());
  });
});
