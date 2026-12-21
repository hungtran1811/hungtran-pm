import { getAdminDb } from './_lib/firebaseAdmin.js';
import { loadClass } from './_lib/classRoster.js';
import { requireAppCheck } from './_lib/appCheck.js';
import { checkRateLimit } from './_lib/rateLimit.js';
import { clientIp, json, parseJsonBody, preflight } from './_lib/http.js';
import { logFunctionError } from './_lib/functionLog.js';

const OPEN_STATUSES = new Set(['active', 'completed', 'archived']);

function iso(value) {
  if (!value) return null;
  if (typeof value.toDate === 'function') return value.toDate().toISOString();
  return value;
}

export function safeStudent(snapshot) {
  const data = snapshot.data() || {};
  return {
    id: snapshot.id,
    fullName: data.fullName || '',
    fullNameKey: data.fullNameKey || '',
    classId: data.classId || data.classCode || '',
    classCode: data.classCode || data.classId || '',
    active: data.active === true,
    projectName: data.projectName || '',
    projectNameSubmission: data.projectNameSubmission || '',
    projectNameStatus: data.projectNameStatus || '',
    projectNameReviewNote: data.projectNameReviewNote || '',
    projectNameSubmittedAt: iso(data.projectNameSubmittedAt),
    projectTopic: data.projectTopic || '',
    projectProblemSolution: data.projectProblemSolution || '',
    projectPlannedFeatures: data.projectPlannedFeatures || '',
    projectGithubUrl: data.projectGithubUrl || '',
    projectCanvaUrl: data.projectCanvaUrl || '',
    projectSlidesUrl: data.projectSlidesUrl || '',
    projectOtherUrl: data.projectOtherUrl || '',
    currentStatus: data.currentStatus || '',
    currentStage: data.currentStage || '',
    currentProgressPercent: Number(data.currentProgressPercent || 0),
    currentDifficulties: data.currentDifficulties || '',
    latestReportId: data.latestReportId || '',
    lastReportedAt: iso(data.lastReportedAt),
    progressStalledCount: Number(data.progressStalledCount || 0),
    lastOpenedLessonId: data.lastOpenedLessonId || '',
    lastOpenedSessionNumber: Number(data.lastOpenedSessionNumber || 0),
    lastOpenedAt: iso(data.lastOpenedAt),
    openedLessonIds: Array.isArray(data.openedLessonIds) ? data.openedLessonIds : [],
    createdAt: iso(data.createdAt),
    updatedAt: iso(data.updatedAt),
  };
}

export function safeReport(snapshot) {
  const data = snapshot.data() || {};
  return {
    id: snapshot.id,
    classId: data.classId || '',
    classCode: data.classCode || data.classId || '',
    studentId: data.studentId || '',
    studentName: data.studentName || '',
    projectName: data.projectName || '',
    progressPercent: Number(data.progressPercent || 0),
    stage: data.stage || '',
    status: data.status || '',
    doneToday: data.doneToday || '',
    nextGoal: data.nextGoal || '',
    difficulties: data.difficulties || '',
    projectGithubUrl: data.projectGithubUrl || '',
    projectCanvaUrl: data.projectCanvaUrl || '',
    projectSlidesUrl: data.projectSlidesUrl || '',
    projectOtherUrl: data.projectOtherUrl || '',
    submittedAt: iso(data.submittedAt),
    submittedDateKey: data.submittedDateKey || '',
    lessonKey: data.lessonKey || '',
    source: data.source || 'student-form',
    createdAt: iso(data.createdAt),
  };
}

export async function handler(event) {
  const early = preflight(event);
  if (early) return early;
  const appCheck = await requireAppCheck(event);
  if (!appCheck.ok) return json(appCheck.status || 401, { error: appCheck.error });
  if (!checkRateLimit(`student-workspace:ip:${clientIp(event)}`, { max: 60 })) {
    return json(429, { error: 'Bạn thao tác quá nhanh. Thử lại sau.' });
  }

  let body;
  try {
    body = parseJsonBody(event);
  } catch {
    return json(400, { error: 'Dữ liệu gửi lên không hợp lệ.' });
  }

  try {
    const db = getAdminDb();
    const classSnap = await loadClass(db, body.classCode);
    if (!classSnap) return json(404, { error: 'Không tìm thấy lớp.' });
    const classData = classSnap.data() || {};
    if (classData.hidden === true || !OPEN_STATUSES.has(classData.status)) {
      return json(403, { error: 'Lớp này không mở.' });
    }
    const studentSnap = await db.collection('students').doc(String(body.studentId || '')).get();
    const studentData = studentSnap.data() || {};
    const classCode = classData.classCode || classSnap.id;
    if (!studentSnap.exists || studentData.active !== true
      || (studentData.classId !== classCode && studentData.classCode !== classCode)) {
      return json(403, { error: 'Học sinh không thuộc lớp này.' });
    }

    const reportSnapshot = await db.collection('reports')
      .where('studentId', '==', studentSnap.id)
      .limit(50)
      .get();
    const reports = reportSnapshot.docs
      .filter((snapshot) => {
        const data = snapshot.data() || {};
        return (data.classCode || data.classId) === classCode;
      })
      .sort((a, b) => {
        const left = a.data()?.submittedAt?.toMillis?.() || 0;
        const right = b.data()?.submittedAt?.toMillis?.() || 0;
        return right - left;
      })
      .map(safeReport);

    return json(200, { classCode, student: safeStudent(studentSnap), reports });
  } catch (error) {
    logFunctionError('student-workspace', 'STUDENT_WORKSPACE_FAILED', error);
    return json(500, { error: 'Không tải được dữ liệu học sinh.' });
  }
}