import { toPublicClassDto } from '../../src/lib/studentPortalDto.js';
import { getAdminDb } from './_lib/firebaseAdmin.js';
import { loadVisibleClass } from './_lib/classRoster.js';
import { safeClassCode } from './_lib/studentCommands.js';
import { consumeRateLimit, peekRateLimit, PORTAL_LIMITS } from './_lib/rateLimit.js';
import { clientIp, json, parseJsonBody, preflight, tooManyRequests } from './_lib/http.js';
import { logFunctionError } from './_lib/functionLog.js';
import { requireAppCheck } from './_lib/appCheck.js';

export async function handler(event) {
  const early = preflight(event);
  if (early) return early;
  const appCheck = await requireAppCheck(event);
  if (!appCheck.ok) return json(appCheck.status || 401, { error: appCheck.error });
  const ip = clientIp(event);
  const missKey = `class-context:miss:${ip}`;
  const misses = peekRateLimit(missKey, { max: PORTAL_LIMITS.classContext.miss });
  if (misses.exceeded) return tooManyRequests(misses.retryAfter);
  const ipLimit = consumeRateLimit(`class-context:ip:${ip}`, { max: PORTAL_LIMITS.classContext.ip });
  if (!ipLimit.allowed) return tooManyRequests(ipLimit.retryAfter);

  let body;
  try {
    body = parseJsonBody(event);
  } catch {
    return json(400, { error: 'Dữ liệu gửi lên không hợp lệ.', code: 'INVALID_INPUT' });
  }
  const classCode = safeClassCode(body?.classCode);
  if (!classCode) return json(400, { error: 'Hãy nhập mã lớp đầy đủ.', code: 'INVALID_INPUT' });

  try {
    const loaded = await loadVisibleClass(getAdminDb(), classCode);
    if (!loaded.ok) {
      if (loaded.status === 404) consumeRateLimit(missKey, { max: PORTAL_LIMITS.classContext.miss });
      return json(loaded.status || 400, {
        error: loaded.error,
        code: loaded.status === 404 ? 'CLASS_NOT_FOUND' : 'CLASS_CLOSED',
      });
    }
    return json(200, { class: toPublicClassDto(loaded.data, loaded.id) });
  } catch (error) {
    logFunctionError('class-context', 'CLASS_CONTEXT_FAILED', error);
    return json(500, { error: 'Không tải được lớp học.', code: 'SERVER_ERROR' });
  }
}
