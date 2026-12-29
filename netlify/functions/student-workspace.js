import { toPublicClassDto, toPublicWorkspaceDto } from '../../src/lib/studentPortalDto.js';
import { getAdminDb } from './_lib/firebaseAdmin.js';
import { loadVisibleClass } from './_lib/classRoster.js';
import { checkMembership, safeClassCode, safeDocId } from './_lib/studentCommands.js';
import { consumeRateLimit, PORTAL_LIMITS } from './_lib/rateLimit.js';
import { clientIp, json, parseJsonBody, preflight, tooManyRequests } from './_lib/http.js';
import { logFunctionError } from './_lib/functionLog.js';
import { requireAppCheck } from './_lib/appCheck.js';

/** Class DTO and the selected student's workspace in one call, so the portal polls once. */
export async function handler(event) {
  const early = preflight(event);
  if (early) return early;
  const appCheck = await requireAppCheck(event);
  if (!appCheck.ok) return json(appCheck.status || 401, { error: appCheck.error });
  const ipLimit = consumeRateLimit(`student-workspace:ip:${clientIp(event)}`, { max: PORTAL_LIMITS.workspace.ip });
  if (!ipLimit.allowed) return tooManyRequests(ipLimit.retryAfter);

  let body;
  try {
    body = parseJsonBody(event);
  } catch {
    return json(400, { error: 'Dữ liệu gửi lên không hợp lệ.', code: 'INVALID_INPUT' });
  }
  const classCode = safeClassCode(body?.classCode);
  const studentId = safeDocId(body?.studentId);
  if (!classCode || !studentId) {
    return json(400, { error: 'Thiếu lớp hoặc học sinh.', code: 'INVALID_INPUT' });
  }
  const studentLimit = consumeRateLimit(`student-workspace:student:${studentId}`, {
    max: PORTAL_LIMITS.workspace.student,
  });
  if (!studentLimit.allowed) return tooManyRequests(studentLimit.retryAfter);

  try {
    const db = getAdminDb();
    const loaded = await loadVisibleClass(db, classCode);
    if (!loaded.ok) return json(loaded.status || 400, { error: loaded.error, code: 'CLASS_CLOSED' });
    const snap = await db.collection('students').doc(studentId).get();
    const student = snap.exists ? { id: snap.id, ...(snap.data() || {}) } : null;
    const classData = { ...loaded.data, classCode: loaded.classCode };
    const member = checkMembership(student, classData, loaded.id);
    if (!member.ok) return json(member.status, { error: member.error, code: member.code });
    return json(200, {
      class: toPublicClassDto(loaded.data, loaded.id),
      student: toPublicWorkspaceDto(student, classData),
    });
  } catch (error) {
    logFunctionError('student-workspace', 'STUDENT_WORKSPACE_FAILED', error);
    return json(500, { error: 'Không tải được thông tin học tập.', code: 'SERVER_ERROR' });
  }
}
