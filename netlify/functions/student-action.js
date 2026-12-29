import { FieldValue } from 'firebase-admin/firestore';
import { getAdminDb } from './_lib/firebaseAdmin.js';
import { loadVisibleClass } from './_lib/classRoster.js';
import {
  checkMembership,
  loadProgramLessons,
  parseStudentRequest,
  planLessonOpened,
  planLinkPatch,
  planProposal,
  planReport,
  readLessonForm,
  readReportForm,
  reportDocId,
} from './_lib/studentCommands.js';
import { consumeRateLimit, PORTAL_LIMITS } from './_lib/rateLimit.js';
import { clientIp, json, parseJsonBody, preflight, tooManyRequests } from './_lib/http.js';
import { logFunctionError } from './_lib/functionLog.js';
import { requireAppCheck } from './_lib/appCheck.js';

const MAX_BODY_BYTES = 64 * 1024;

class ActionError extends Error {
  constructor(result) {
    super(result.error);
    this.result = result;
  }
}

function respond(result) {
  if (result.status === 429) return tooManyRequests(result.retryAfter, result.error);
  return json(result.status || 400, { error: result.error, code: result.code });
}

function freshStudent(snap, id) {
  return snap.exists ? { id, ...(snap.data() || {}) } : null;
}

function freshClass(snap, fallback) {
  if (!snap.exists) return null;
  const data = snap.data() || {};
  return { ...data, classCode: data.classCode || fallback };
}

/** Re-reads class and student inside the transaction so a hidden class or inactive student wins. */
async function readScope(tx, refs, request) {
  const [classSnap, studentSnap] = await Promise.all([tx.get(refs.classRef), tx.get(refs.studentRef)]);
  const classData = freshClass(classSnap, refs.classCode);
  const student = freshStudent(studentSnap, request.studentId);
  if (!classData) throw new ActionError({ status: 404, code: 'CLASS_NOT_FOUND', error: 'Không tìm thấy lớp.' });
  const member = checkMembership(student, classData, refs.classId, request.studentName);
  if (!member.ok) throw new ActionError(member);
  return { classData, student };
}

export async function handler(event) {
  const early = preflight(event);
  if (early) return early;
  const appCheck = await requireAppCheck(event);
  if (!appCheck.ok) return json(appCheck.status || 401, { error: appCheck.error });
  const ipLimit = consumeRateLimit(`student-action:ip:${clientIp(event)}`, { max: PORTAL_LIMITS.action.ip });
  if (!ipLimit.allowed) return tooManyRequests(ipLimit.retryAfter);
  if (String(event.body || '').length > MAX_BODY_BYTES) {
    return json(413, { error: 'Nội dung gửi lên quá lớn.', code: 'TOO_LARGE' });
  }

  let body;
  try {
    body = parseJsonBody(event);
  } catch {
    return json(400, { error: 'Dữ liệu gửi lên không hợp lệ.', code: 'INVALID_INPUT' });
  }
  const request = parseStudentRequest(body);
  if (!request.ok) return respond(request);

  const studentLimit = consumeRateLimit(`student-action:${request.action}:${request.studentId}`, {
    max: PORTAL_LIMITS.action.student[request.action],
  });
  if (!studentLimit.allowed) return tooManyRequests(studentLimit.retryAfter);

  try {
    const db = getAdminDb();
    const loaded = await loadVisibleClass(db, request.classCode);
    if (!loaded.ok) return json(loaded.status || 400, { error: loaded.error, code: 'CLASS_CLOSED' });
    const refs = {
      classId: loaded.id,
      classCode: loaded.classCode,
      classRef: db.collection('classes').doc(loaded.id),
      studentRef: db.collection('students').doc(request.studentId),
    };

    if (request.action === 'submit-proposal') {
      await db.runTransaction(async (tx) => {
        const { classData, student } = await readScope(tx, refs, request);
        const plan = planProposal({ student, classData, form: request.form });
        if (!plan.ok) throw new ActionError(plan);
        tx.update(refs.studentRef, {
          ...plan.patch,
          projectNameSubmittedAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });
      });
      return json(200, {
        receipt: { kind: 'proposal', at: new Date().toISOString(), summary: 'Đã gửi đề xuất dự án' },
      });
    }

    if (request.action === 'update-links') {
      let changed = [];
      await db.runTransaction(async (tx) => {
        const { classData } = await readScope(tx, refs, request);
        const plan = planLinkPatch({ classData, form: request.form });
        if (!plan.ok) throw new ActionError(plan);
        changed = Object.keys(plan.patch);
        tx.update(refs.studentRef, { ...plan.patch, updatedAt: FieldValue.serverTimestamp() });
      });
      return json(200, {
        changed,
        receipt: { kind: 'links', at: new Date().toISOString(), summary: 'Đã lưu liên kết' },
      });
    }

    if (request.action === 'record-lesson') {
      const lessonForm = readLessonForm(request.form);
      if (!lessonForm.ok) return respond(lessonForm);
      const lessons = await loadProgramLessons(db, loaded.data.curriculumProgramId);
      await db.runTransaction(async (tx) => {
        const { classData, student } = await readScope(tx, refs, request);
        const plan = planLessonOpened({ student, classData, lessons, lessonId: lessonForm.lessonId });
        if (!plan.ok) throw new ActionError(plan);
        tx.update(refs.studentRef, {
          ...plan.patch,
          lastOpenedAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });
      });
      return json(200, { ok: true });
    }

    const reportForm = readReportForm(request.form);
    if (!reportForm.ok) return respond(reportForm);
    const reportRef = db.collection('reports').doc(reportDocId(request.studentId, request.operationId));
    let replay = false;
    let lessonKey = reportForm.values.lessonKey;
    await db.runTransaction(async (tx) => {
      const existingSnap = await tx.get(reportRef);
      const { classData, student } = await readScope(tx, refs, request);
      const plan = planReport({
        student,
        classData,
        values: reportForm.values,
        existing: existingSnap.exists ? existingSnap.data() : null,
      });
      if (!plan.ok) throw new ActionError(plan);
      replay = plan.replay;
      if (plan.replay) {
        lessonKey = plan.lessonKey;
        return;
      }
      tx.set(reportRef, {
        ...plan.report,
        submittedAt: FieldValue.serverTimestamp(),
        createdAt: FieldValue.serverTimestamp(),
      });
      tx.update(refs.studentRef, {
        currentProgressPercent: plan.report.progressPercent,
        currentStage: plan.report.stage,
        currentStatus: plan.report.status,
        currentDifficulties: plan.report.difficulties,
        projectGithubUrl: plan.report.projectGithubUrl,
        projectCanvaUrl: plan.report.projectCanvaUrl,
        projectSlidesUrl: plan.report.projectSlidesUrl,
        projectOtherUrl: plan.report.projectOtherUrl,
        lastReportedAt: FieldValue.serverTimestamp(),
        latestReportId: reportRef.id,
        progressStalledCount: plan.stalled,
        updatedAt: FieldValue.serverTimestamp(),
      });
    });
    return json(200, {
      replay,
      receipt: {
        kind: 'report',
        at: new Date().toISOString(),
        lessonKey,
        summary: 'Đã gửi báo cáo tiến độ',
      },
    });
  } catch (error) {
    if (error instanceof ActionError) return respond(error.result);
    logFunctionError('student-action', 'STUDENT_ACTION_FAILED', error);
    return json(500, { error: 'Không lưu được thao tác. Thử lại.', code: 'SERVER_ERROR' });
  }
}
