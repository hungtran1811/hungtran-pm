import { classRequiresProgressAndProduct } from './studentWorkspace.js';
import { lessonKeysEqual, normalizeLessonKey } from './submissionFileName.js';

export const ADMIN_REPORT_STATUS = Object.freeze({
  submitted: 'submitted',
  missing: 'missing',
  stale: 'stale',
  notApplicable: 'not_applicable',
  unknown: 'unknown',
});

export const ADMIN_FILE_STATUS = Object.freeze({
  submitted: 'submitted',
  missing: 'missing',
  notApplicable: 'not_applicable',
  unknown: 'unknown',
});

export const LESSON_ACTIVITY_STATUS = Object.freeze({
  known: 'known',
  unknown: 'unknown',
});

function asTimestamp(value) {
  if (value?.getTime) return value.getTime() || 0;
  const timestamp = new Date(value || 0).getTime();
  return Number.isFinite(timestamp) ? timestamp : 0;
}

function latestByDate(rows = [], dateKey = 'submittedAt') {
  return [...rows]
    .filter(Boolean)
    .sort((left, right) => asTimestamp(right?.[dateKey]) - asTimestamp(left?.[dateKey]))[0] || null;
}

export function deriveReportStatus({
  applicable = true,
  report = null,
  expectedLessonKey = '',
  sourceAvailable = true,
} = {}) {
  if (!sourceAvailable) return ADMIN_REPORT_STATUS.unknown;
  if (!applicable) return ADMIN_REPORT_STATUS.notApplicable;
  if (!report) return ADMIN_REPORT_STATUS.missing;

  const expected = normalizeLessonKey(expectedLessonKey);
  const actual = normalizeLessonKey(report.lessonKey);
  if (expected && actual && !lessonKeysEqual(expected, actual)) {
    return ADMIN_REPORT_STATUS.stale;
  }
  return ADMIN_REPORT_STATUS.submitted;
}

export function deriveFileStatus({
  applicable = false,
  files = [],
  expectedLessonKey = '',
  sourceAvailable = true,
} = {}) {
  if (!sourceAvailable) return ADMIN_FILE_STATUS.unknown;
  if (!applicable) return ADMIN_FILE_STATUS.notApplicable;

  const expected = normalizeLessonKey(expectedLessonKey);
  const hasFile = files.some((file) => !expected || lessonKeysEqual(file?.lessonKey, expected));
  return hasFile ? ADMIN_FILE_STATUS.submitted : ADMIN_FILE_STATUS.missing;
}

function lessonRows(program) {
  if (!program) return [];
  const indexed = Array.isArray(program.lessonIndex) ? program.lessonIndex : [];
  const lessons = indexed.length ? indexed : Array.isArray(program.lessons) ? program.lessons : [];
  return lessons.filter(Boolean).map((lesson, index) => ({
    ...lesson,
    id: lesson.id || `lesson-${index + 1}`,
    sessionNumber: Number(lesson.sessionNumber || index + 1),
  }));
}

export function buildLessonCoverage(student = {}, program = null) {
  const lessons = lessonRows(program);
  const openedIds = new Set(
    Array.isArray(student.openedLessonIds)
      ? student.openedLessonIds.map((id) => String(id)).filter(Boolean)
      : [],
  );
  const totalSessions = Number(program?.totalSessionCount || 0);

  if (!lessons.length || !lessons.some((lesson) => lesson.id)) {
    return {
      status: LESSON_ACTIVITY_STATUS.unknown,
      totalLessons: totalSessions || null,
      openedLessons: null,
      coveragePercent: null,
      currentLessonId: student.lastOpenedLessonId || '',
      currentSessionNumber: Number(student.lastOpenedSessionNumber || 0),
      lastOpenedAt: student.lastOpenedAt || null,
      openedOutsideProgram: 0,
    };
  }

  const lessonIds = new Set(lessons.map((lesson) => String(lesson.id)));
  const openedLessons = [...openedIds].filter((id) => lessonIds.has(id)).length;
  const openedOutsideProgram = [...openedIds].filter((id) => !lessonIds.has(id)).length;
  const totalLessons = lessons.length;

  return {
    status: LESSON_ACTIVITY_STATUS.known,
    totalLessons,
    openedLessons,
    coveragePercent: totalLessons ? Math.round((openedLessons / totalLessons) * 100) : 0,
    currentLessonId: student.lastOpenedLessonId || '',
    currentSessionNumber: Number(student.lastOpenedSessionNumber || 0),
    lastOpenedAt: student.lastOpenedAt || null,
    openedOutsideProgram,
  };
}

export function buildStudentAdminSummary({
  student = {},
  classDoc = {},
  program = null,
  reports = [],
  driveFiles = [],
  feedbacks = [],
  driveEnabled = false,
  reportSourceAvailable = true,
  fileSourceAvailable = true,
} = {}) {
  const expectedLessonKey = normalizeLessonKey(classDoc.curriculumCurrentSession);
  const latestReport = latestByDate(reports);
  const reportsApplicable = classRequiresProgressAndProduct(classDoc, program);
  const filesApplicable = driveEnabled && Number(classDoc.curriculumCurrentSession || 0) > 0;
  const lessonCoverage = buildLessonCoverage(student, program);

  return {
    studentId: student.id || '',
    studentName: student.fullName || '',
    classCode: student.classCode || student.classId || classDoc.classCode || '',
    currentStatus: student.currentStatus || '',
    currentStage: student.currentStage || '',
    currentProgressPercent: Number(student.currentProgressPercent || 0),
    currentDifficulties: student.currentDifficulties || '',
    lastReportedAt: student.lastReportedAt || latestReport?.submittedAt || null,
    lastOpenedAt: student.lastOpenedAt || null,
    progressStalledCount: Number(student.progressStalledCount || 0),
    reportStatus: deriveReportStatus({
      applicable: reportsApplicable,
      report: latestReport,
      expectedLessonKey,
      sourceAvailable: reportSourceAvailable,
    }),
    fileStatus: deriveFileStatus({
      applicable: filesApplicable,
      files: driveFiles,
      expectedLessonKey,
      sourceAvailable: fileSourceAvailable,
    }),
    lessonCoverage,
    reportCount: reports.length,
    feedbackCount: feedbacks.length,
    fileCount: driveFiles.length,
    latestReport,
  };
}

export const buildStudentReportRow = buildStudentAdminSummary;
