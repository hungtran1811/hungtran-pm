import { getAdminDb } from './_lib/firebaseAdmin.js';
import { listPublicRoster } from './_lib/classRoster.js';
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
  const missKey = `class-roster:miss:${ip}`;
  const misses = peekRateLimit(missKey, { max: PORTAL_LIMITS.classRoster.miss });
  if (misses.exceeded) return tooManyRequests(misses.retryAfter);
  const ipLimit = consumeRateLimit(`class-roster:ip:${ip}`, { max: PORTAL_LIMITS.classRoster.ip });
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
    const result = await listPublicRoster(getAdminDb(), classCode);
    if (!result.ok) {
      if (result.status === 404) consumeRateLimit(missKey, { max: PORTAL_LIMITS.classRoster.miss });
      return json(result.status || 400, { error: result.error });
    }
    return json(200, result.body);
  } catch (error) {
    logFunctionError('class-roster', 'CLASS_ROSTER_FAILED', error);
    return json(500, { error: 'Không tải được danh sách lớp.' });
  }
}
