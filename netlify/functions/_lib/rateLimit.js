/**
 * Process-local fixed windows. Netlify can run several instances, so limits
 * are best effort per instance, not a distributed guarantee.
 */

const buckets = new Map();
const WINDOW_MS = 10 * 60 * 1000;
const PRUNE_AT = 5000;

/** Một lớp ~12 máy cùng NAT/WiFi dùng chung IP — trần IP phải đủ rộng. */
export const DRIVE_LIMITS = {
  list: { ip: 120, student: 30 },
  create: { ip: 160, student: 10 },
  complete: { ip: 120, student: 12 },
  material: { ip: 40, admin: 20 },
  lessonHtml: { ip: 80, student: 40, admin: 20 },
};

/**
 * Sized for two classes of 20 students behind one school IP in a 10 minute
 * window, using the portal refresh policy in useStudentClassRoster.js.
 * Misses count only lookups that found nothing, to slow code guessing.
 */
export const PORTAL_LIMITS = {
  classResolve: { ip: 240, miss: 40 },
  classContext: { ip: 400, miss: 40 },
  classRoster: { ip: 400, miss: 40 },
  workspace: { ip: 1600, student: 45 },
  action: {
    ip: 800,
    student: {
      'record-lesson': 40,
      'submit-report': 10,
      'submit-proposal': 10,
      'update-links': 20,
    },
  },
};

function pruneBuckets(now, windowMs) {
  if (buckets.size < PRUNE_AT) return;
  for (const [key, bucket] of buckets) {
    if (now - bucket.start > windowMs) buckets.delete(key);
  }
}

function currentBucket(key, windowMs, now) {
  let bucket = buckets.get(key);
  if (!bucket || now - bucket.start > windowMs) {
    bucket = { start: now, count: 0 };
    buckets.set(key, bucket);
  }
  return bucket;
}

function retryAfterSeconds(bucket, windowMs, now) {
  return Math.max(1, Math.ceil((bucket.start + windowMs - now) / 1000));
}

export function checkRateLimit(key, { max = 12, windowMs = WINDOW_MS } = {}) {
  return consumeRateLimit(key, { max, windowMs }).allowed;
}

export function consumeRateLimit(key, { max = 12, windowMs = WINDOW_MS } = {}) {
  const now = Date.now();
  pruneBuckets(now, windowMs);
  const bucket = currentBucket(key, windowMs, now);
  bucket.count += 1;
  return {
    allowed: bucket.count <= max,
    retryAfter: retryAfterSeconds(bucket, windowMs, now),
  };
}

/** Reads a window without counting this request. */
export function peekRateLimit(key, { max = 12, windowMs = WINDOW_MS } = {}) {
  const now = Date.now();
  const bucket = currentBucket(key, windowMs, now);
  return {
    exceeded: bucket.count >= max,
    retryAfter: retryAfterSeconds(bucket, windowMs, now),
  };
}

export function resetRateLimits() {
  buckets.clear();
}
