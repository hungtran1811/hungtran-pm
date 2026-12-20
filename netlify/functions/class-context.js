import { toPublicClassDto } from '../../src/lib/studentPortalDto.js';
import { getAdminDb } from './_lib/firebaseAdmin.js';
import { loadVisibleClass } from './_lib/classRoster.js';
import { checkRateLimit } from './_lib/rateLimit.js';
import { clientIp, json, parseJsonBody, preflight } from './_lib/http.js';
import { logFunctionError } from './_lib/functionLog.js';
import { requireAppCheck } from './_lib/appCheck.js';

export async function handler(event) {
  const early = preflight(event);
  if (early) return early;
  const appCheck = await requireAppCheck(event);
  if (!appCheck.ok) return json(appCheck.status || 401, { error: appCheck.error });
  if (!checkRateLimit(`class-context:ip:${clientIp(event)}`, { max: 40 })) {
    return json(429, { error: 'Bạn thao tác quá nhanh. Thử lại sau vài phút.' });
  }

  let body;
  try {
    body = parseJsonBody(event);
  } catch {
    return json(400, { error: 'Dữ liệu gửi lên không hợp lệ.' });
  }

  try {
    const loaded = await loadVisibleClass(getAdminDb(), body.classCode);
    if (!loaded.ok) return json(loaded.status || 400, { error: loaded.error });
    return json(200, { class: toPublicClassDto(loaded.data, loaded.id) });
  } catch (error) {
    logFunctionError('class-context', 'CLASS_CONTEXT_FAILED', error);
    return json(500, { error: 'Không tải được lớp học.' });
  }
}
