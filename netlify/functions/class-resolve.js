import { resolveClassLookup } from '../../src/lib/classAccessCode.js';
import { getAdminDb } from './_lib/firebaseAdmin.js';
import { consumeRateLimit, peekRateLimit, PORTAL_LIMITS } from './_lib/rateLimit.js';
import { clientIp, json, parseJsonBody, preflight, tooManyRequests } from './_lib/http.js';
import { logFunctionError } from './_lib/functionLog.js';
import { requireAppCheck } from './_lib/appCheck.js';

const LOOKUP_CACHE_MS = 60_000;
let lookupCache = { at: 0, classes: null };

async function loadLookupClasses(db, { fresh = false } = {}) {
  if (!fresh && lookupCache.classes && Date.now() - lookupCache.at < LOOKUP_CACHE_MS) {
    return lookupCache.classes;
  }
  const snap = await db.collection('classes').get();
  const classes = snap.docs.map((doc) => {
    const data = doc.data() || {};
    return {
      classCode: data.classCode || doc.id,
      className: data.className || '',
      status: data.status || '',
      hidden: data.hidden === true,
      studentAccessCode: data.studentAccessCode || '',
    };
  });
  lookupCache = { at: Date.now(), classes };
  return classes;
}

export function clearClassLookupCache() {
  lookupCache = { at: 0, classes: null };
}

/** A cached list only answers successful lookups; anything else is checked again on fresh data. */
export async function resolveWithCache(db, input) {
  const cached = await loadLookupClasses(db);
  const first = resolveClassLookup(input, cached);
  if (first.status === 'resolved') return first;
  return resolveClassLookup(input, await loadLookupClasses(db, { fresh: true }));
}

export async function handler(event) {
  const early = preflight(event);
  if (early) return early;
  const appCheck = await requireAppCheck(event);
  if (!appCheck.ok) return json(appCheck.status || 401, { error: appCheck.error });
  const ip = clientIp(event);
  const missKey = `class-resolve:miss:${ip}`;
  const misses = peekRateLimit(missKey, { max: PORTAL_LIMITS.classResolve.miss });
  if (misses.exceeded) return tooManyRequests(misses.retryAfter);
  const ipLimit = consumeRateLimit(`class-resolve:ip:${ip}`, { max: PORTAL_LIMITS.classResolve.ip });
  if (!ipLimit.allowed) return tooManyRequests(ipLimit.retryAfter);

  let body;
  try {
    body = parseJsonBody(event);
  } catch {
    return json(400, { error: 'Dữ liệu gửi lên không hợp lệ.' });
  }
  if (typeof body?.input !== 'string' || body.input.length > 80) {
    return json(400, { error: 'Hãy nhập mã lớp đầy đủ.' });
  }

  try {
    const result = await resolveWithCache(getAdminDb(), body.input);
    if (result.status === 'not_found') consumeRateLimit(missKey, { max: PORTAL_LIMITS.classResolve.miss });
    if (result.status === 'ambiguous') {
      return json(200, { status: 'ambiguous', message: result.message });
    }
    return json(200, result);
  } catch (error) {
    logFunctionError('class-resolve', 'CLASS_RESOLVE_FAILED', error);
    return json(500, { error: 'Không tra được mã lớp.' });
  }
}
