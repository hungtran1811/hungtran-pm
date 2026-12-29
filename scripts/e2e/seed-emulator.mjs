import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { Timestamp, getFirestore } from 'firebase-admin/firestore';
import { applyEmulatorEnv, clearEmulators, E2E } from './env.mjs';

/** Synthetic fixture only. Names and links are invented. */
applyEmulatorEnv();
await clearEmulators();
initializeApp({ projectId: E2E.projectId });
const db = getFirestore();
const now = Timestamp.now();
const ts = (iso) => Timestamp.fromDate(new Date(iso));

function lessonHtml(session, title) {
  return `<h2>${title}</h2><p>Nội dung buổi ${session} dành cho kiểm thử tự động.</p><ul><li>Ý một</li><li>Ý hai</li></ul>`;
}

function lessonDoc(session, title, extra = {}) {
  return {
    sessionNumber: session,
    title,
    contentFormat: 'html',
    lectureHtml: lessonHtml(session, title),
    exerciseHtml: `<p>Bài tập buổi ${session}.</p>`,
    lectureMarkdown: '',
    exerciseMarkdown: '',
    exerciseVisible: true,
    archived: false,
    resources: [
      {
        id: `res-${session}`,
        title: `Slide buổi ${session}`,
        fileName: `slide-buoi-${session}.pdf`,
        size: 2048,
        mimeType: 'application/pdf',
        driveFileId: `mock-material-${session}`,
        downloadUrl: `https://example.invalid/slide-buoi-${session}.pdf`,
      },
    ],
    ...extra,
  };
}

async function seedProgram(id, name, { finalMode = 'project', lessons }) {
  const index = lessons.map(([lessonId, session, title]) => ({
    id: lessonId,
    sessionNumber: session,
    title,
    archived: false,
    exerciseVisible: true,
  }));
  await db.doc(`curriculumPrograms/${id}`).set({
    name,
    subject: 'web',
    description: 'Chương trình giả lập cho kiểm thử.',
    active: true,
    finalMode,
    totalSessionCount: lessons.length,
    lessonsStorage: 'subcollection',
    lessonIndex: index,
    createdAt: now,
    updatedAt: now,
  });
  for (const [lessonId, session, title] of lessons) {
    await db.doc(`curriculumPrograms/${id}/lessons/${lessonId}`).set(lessonDoc(session, title));
  }
}

function student(id, classCode, fullName, extra = {}) {
  return [id, {
    fullName,
    fullNameKey: fullName.toLowerCase(),
    classId: classCode,
    classCode,
    active: true,
    projectName: '',
    projectNameSubmission: '',
    projectNameStatus: '',
    projectNameReviewNote: '',
    projectTopic: '',
    projectProblemSolution: '',
    projectPlannedFeatures: '',
    projectGithubUrl: '',
    projectCanvaUrl: '',
    projectSlidesUrl: '',
    projectOtherUrl: '',
    currentStatus: 'Chưa bắt đầu',
    currentStage: 'Phân tích vấn đề',
    currentProgressPercent: 0,
    currentDifficulties: '',
    latestReportId: '',
    lastReportedAt: null,
    progressStalledCount: 0,
    openedLessonIds: [],
    createdAt: now,
    updatedAt: now,
    ...extra,
  }];
}

function klass(classCode, className, extra = {}) {
  return [classCode, {
    classCode,
    className,
    status: 'active',
    hidden: false,
    curriculumProgramId: 'e2e-web',
    curriculumPhase: 'learning',
    curriculumCurrentSession: 2,
    curriculumExerciseVisibleSessions: [1, 2],
    finalMode: 'project',
    studentAccessCode: '',
    courseHistory: [],
    studentCount: 0,
    createdAt: now,
    updatedAt: now,
    ...extra,
  }];
}

await seedProgram('e2e-web', 'Web E2E', {
  lessons: [
    ['web-l1', 1, 'Làm quen HTML'],
    ['web-l2', 2, 'CSS cơ bản'],
    ['web-l3', 3, 'Bố cục Flex'],
    ['web-l4', 4, 'JavaScript nhập môn'],
  ],
});
await seedProgram('e2e-final', 'Sản phẩm cuối khóa E2E', {
  lessons: [
    ['fin-l1', 1, 'Lên ý tưởng'],
    ['fin-l2', 2, 'Thiết kế'],
    ['fin-l3', 3, 'Xây dựng'],
    ['fin-l4', 4, 'Thuyết trình'],
  ],
});

const classes = [
  klass('E2E-WEB-A', 'Web A', {
    studentAccessCode: 'WEBA1',
    courseHistory: [{
      programId: 'e2e-web',
      programName: 'Khóa cũ Web',
      sessionsTaught: 2,
      totalSessions: 4,
      finalMode: 'project',
      startedAt: ts('2026-06-01T00:00:00Z'),
      endedAt: ts('2026-09-01T00:00:00Z'),
    }],
    currentCourseStartedAt: ts('2026-09-01T00:00:00Z'),
  }),
  klass('E2E-FINAL-B', 'Sản phẩm B', {
    curriculumProgramId: 'e2e-final',
    curriculumPhase: 'final',
    curriculumCurrentSession: 3,
  }),
  klass('E2E-EXAM-C', 'Kiểm tra C', { curriculumPhase: 'final', finalMode: 'exam', curriculumCurrentSession: 3 }),
  klass('E2E-HIDDEN-D', 'Ẩn D', { hidden: true }),
  klass('E2E-ARCH-E', 'Lưu trữ E', { status: 'archived' }),
  klass('E2E-DUP1-X', 'Trùng X'),
  klass('E2E-DUP1-Y', 'Trùng Y'),
];
for (const [id, data] of classes) await db.doc(`classes/${id}`).set(data);

const students = [];
for (let i = 1; i <= 20; i += 1) {
  const n = String(i).padStart(2, '0');
  students.push(student(`stuA${n}`, 'E2E-WEB-A', `Học sinh ${n}`));
}
students.push(student('stuA99', 'E2E-WEB-A', 'Học sinh nghỉ', { active: false }));
students.push(student('stuB1', 'E2E-FINAL-B', 'Bình An', {
  projectName: 'Web bán sách',
  projectNameSubmission: 'Web bán sách',
  projectNameStatus: 'approved',
  projectGithubUrl: 'https://github.com/e2e/books',
  currentStatus: 'Đang làm',
  currentStage: 'Xây dựng sản phẩm',
  currentProgressPercent: 40,
  latestReportId: 'seed-report-1',
  lastReportedAt: ts('2026-12-01T03:00:00Z'),
}));
students.push(student('stuB2', 'E2E-FINAL-B', 'Chi Mai', {
  projectNameSubmission: 'App đổi sách',
  projectNameStatus: 'pending',
  projectTopic: 'Đổi sách',
  projectProblemSolution: 'Học sinh cần chỗ đổi sách cũ',
  projectPlannedFeatures: 'Đăng sách, tìm sách, nhắn tin',
}));
students.push(student('stuB3', 'E2E-FINAL-B', 'Dũng Lê', {
  projectNameSubmission: 'App X',
  projectNameStatus: 'rejected',
  projectNameReviewNote: 'Tên chưa rõ ý tưởng',
}));
students.push(student('stuB4', 'E2E-FINAL-B', 'Hà Phạm'));
students.push(student('stuB5', 'E2E-FINAL-B', 'Khoa Vũ', { projectName: 'Game cũ' }));
students.push(student('stuC1', 'E2E-EXAM-C', 'Lan Đỗ'));
students.push(student('stuE1', 'E2E-ARCH-E', 'Minh Hồ'));
for (const [id, data] of students) await db.doc(`students/${id}`).set(data);

await db.doc('reports/seed-report-1').set({
  classId: 'E2E-FINAL-B',
  classCode: 'E2E-FINAL-B',
  studentId: 'stuB1',
  studentName: 'Bình An',
  projectName: 'Web bán sách',
  progressPercent: 40,
  stage: 'Xây dựng sản phẩm',
  status: 'Đang làm',
  doneToday: '- Trang chủ\n- Danh mục\n- Giỏ hàng',
  nextGoal: '- Thanh toán\n- Kiểm thử\n- Đăng nhập',
  difficulties: 'Chưa có khó khăn gì',
  projectGithubUrl: 'https://github.com/e2e/books',
  projectCanvaUrl: '',
  projectSlidesUrl: '',
  projectOtherUrl: '',
  submittedAt: ts('2026-12-01T03:00:00Z'),
  submittedDateKey: '2026-12-01',
  lessonKey: 'L02',
  source: 'student-form',
  createdAt: ts('2026-12-01T03:00:00Z'),
});

await db.doc(`admins/${E2E.adminEmail}`).set({ active: true });
await getAuth().createUser({ email: E2E.adminEmail, password: E2E.adminPassword, emailVerified: true });

console.log(JSON.stringify({
  projectId: E2E.projectId,
  classes: classes.length,
  students: students.length,
  reports: 1,
  admin: E2E.adminEmail,
}));
process.exit(0);
