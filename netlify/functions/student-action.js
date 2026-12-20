import { FieldValue } from 'firebase-admin/firestore';
import { getAdminDb } from './_lib/firebaseAdmin.js';
import { loadVisibleClass } from './_lib/classRoster.js';
import { loadActiveStudent, studentBelongsToClass } from './_lib/submissionValidate.js';
import {
  assertOperationId,
  buildLessonOpenedWrite,
  buildLinkWrite,
  buildProgressReportWrite,
  buildProposalWrite,
  namesMatchStudent,
  reportDocId,
} from './_lib/studentCommands.js';
import { STUDENT_REQUEST_RECEIVED } from '../../src/lib/studentPortalDto.js';
import { checkRateLimit } from './_lib/rateLimit.js';
import { clientIp, json, parseJsonBody, preflight } from './_lib/http.js';
import { logFunctionError } from './_lib/functionLog.js';
import { requireAppCheck } from './_lib/appCheck.js';

function fail(status, error) {
  const wrapped = new Error(error);
  wrapped.status = status;
  return wrapped;
}

// Proposal and report answers wait for a common floor so a skipped write is not visibly
// faster than a stored one.
async function padResponse(startedAt) {
  const floor = Number(process.env.STUDENT_ACTION_MIN_RESPONSE_MS ?? 600);
  const wait = floor - (Date.now() - startedAt);
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
}

export async function handler(event) {
  const early = preflight(event);
  if (early) return early;
  const appCheck = await requireAppCheck(event);
  if (!appCheck.ok) return json(appCheck.status || 401, { error: appCheck.error });
  if (!checkRateLimit(`student-action:ip:${clientIp(event)}`, { max: 40 })) {
    return json(429, { error: 'Bạn thao tác quá nhanh. Thử lại sau vài phút.' });
  }

  let body;
  try {
    body = parseJsonBody(event);
  } catch {
    return json(400, { error: 'Dữ liệu gửi lên không hợp lệ.' });
  }

  const action = String(body.action || '');
  if (!['submit-proposal', 'submit-report', 'update-links', 'record-lesson'].includes(action)) {
    return json(400, { error: 'Thao tác không hợp lệ.' });
  }

  const startedAt = Date.now();
  try {
    const db = getAdminDb();
    const loaded = await loadVisibleClass(db, body.classCode);
    if (!loaded.ok) return json(loaded.status || 400, { error: loaded.error });
    const student = await loadActiveStudent(db, body.studentId);
    if (!student?.active || !studentBelongsToClass(student, loaded.classCode, loaded.id)) {
      return json(403, { error: 'Không tìm thấy học sinh trong lớp.' });
    }
    if (!namesMatchStudent(body.studentName, student)) {
      return json(403, { error: 'Tên học sinh không khớp danh sách lớp.' });
    }

    const studentRef = db.collection('students').doc(student.id);
    const classData = { ...loaded.data, classCode: loaded.classCode };

    if (action === 'submit-proposal') {
      const plan = buildProposalWrite(student, classData, body.form || {});
      if (!plan.ok) return json(plan.status, { error: plan.error });
      if (plan.patch) {
        await studentRef.update({
          ...plan.patch,
          projectNameSubmittedAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
      await padResponse(startedAt);
      return json(200, { message: STUDENT_REQUEST_RECEIVED });
    }

    if (action === 'update-links') {
      const plan = buildLinkWrite(student, classData, body.form || {});
      if (!plan.ok) return json(plan.status, { error: plan.error });
      await studentRef.update({ ...plan.patch, updatedAt: FieldValue.serverTimestamp() });
      return json(200, {
        receipt: { kind: 'links', at: new Date().toISOString(), summary: 'Đã lưu liên kết' },
      });
    }

    if (action === 'record-lesson') {
      const fresh = await studentRef.get();
      const plan = buildLessonOpenedWrite({ id: student.id, ...fresh.data() }, classData, body.form || {});
      if (!plan.ok) return json(plan.status, { error: plan.error });
      await studentRef.update({
        ...plan.patch,
        lastOpenedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      return json(200, { ok: true });
    }

    const operation = assertOperationId(body.operationId);
    if (!operation.ok) return json(400, { error: operation.error });
    const reportRef = db.collection('reports').doc(reportDocId(student.id, operation.operationId));
    await db.runTransaction(async (tx) => {
      const freshSnap = await tx.get(studentRef);
      const existingSnap = await tx.get(reportRef);
      const fresh = { id: student.id, ...(freshSnap.data() || {}) };
      const existing = existingSnap.exists ? existingSnap.data() : null;
      const plan = buildProgressReportWrite({
        student: fresh,
        classData,
        form: body.form || {},
        existing,
      });
      if (!plan.ok) throw fail(plan.status, plan.error);
      if (plan.skip || plan.replay) return;
      tx.set(reportRef, {
        ...plan.report,
        submittedAt: FieldValue.serverTimestamp(),
        createdAt: FieldValue.serverTimestamp(),
      });
      tx.update(studentRef, {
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
    await padResponse(startedAt);
    return json(200, { message: STUDENT_REQUEST_RECEIVED });
  } catch (error) {
    if (error.status) return json(error.status, { error: error.message });
    logFunctionError('student-action', 'STUDENT_ACTION_FAILED', error);
    // Only states that write can fail here; without the floor a fast 500 would mark them.
    if (action === 'submit-proposal' || action === 'submit-report') await padResponse(startedAt);
    return json(500, { error: 'Không lưu được thao tác.' });
  }
}
