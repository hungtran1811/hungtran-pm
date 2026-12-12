import { toPublicWorkspaceDto } from '../../src/lib/studentPortalDto.js';
import { getAdminDb } from './_lib/firebaseAdmin.js';
import { loadVisibleClass } from './_lib/classRoster.js';
import { studentBelongsToClass, loadActiveStudent } from './_lib/submissionValidate.js';
import { checkRateLimit } from './_lib/rateLimit.js';
import { clientIp, json, parseJsonBody, preflight } from './_lib/http.js';
import { logFunctionError } from './_lib/functionLog.js';
import { requireAppCheck } from './_lib/appCheck.js';

export async function handler(event) {
  const early = preflight(event);
  if (early) return early;
  const appCheck = await requireAppCheck(event);
  if (!appCheck.ok) return json(appCheck.status || 401, { error: appCheck.error });
  if (!checkRateLimit(`student-workspace:ip:${clientIp(event)}`, { max: 60 })) {
    return json(429, { error: 'Bạn thao tác quá nhanh. Thử lại sau vài phút.' });
  }

  let body;
  try {
    body = parseJsonBody(event);
  } catch {
    return json(400, { error: 'Dữ liệu gửi lên không hợp lệ.' });
  }

  try {
    const db = getAdminDb();
    const loaded = await loadVisibleClass(db, body.classCode);
    if (!loaded.ok) return json(loaded.status || 400, { error: loaded.error });
    const student = await loadActiveStudent(db, body.studentId);
    if (!student?.active || !studentBelongsToClass(student, loaded.classCode, loaded.id)) {
      return json(403, { error: 'Không tìm thấy học sinh trong lớp.' });
    }
    return json(200, { student: toPublicWorkspaceDto(student, loaded.data) });
  } catch (error) {
    logFunctionError('student-workspace', 'STUDENT_WORKSPACE_FAILED', error);
    return json(500, { error: 'Không tải được thông tin học tập.' });
  }
}
