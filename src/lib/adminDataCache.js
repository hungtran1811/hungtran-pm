import { listClasses, isOperationalClassStatus } from '../services/classes.service.js';
import { listStudentsByClassCodes } from '../services/students.service.js';

const TTL_MS = 90_000;

const entries = new Map();
const inflight = new Map();
const requestVersion = new Map();
let cacheEpoch = 0;

function cacheKey(activeStudentsOnly) {
  return activeStudentsOnly ? 'active' : 'all';
}

export function invalidateAdminDataCache() {
  cacheEpoch += 1;
  entries.clear();
  inflight.clear();
}

export function peekAdminBaseData({ activeStudentsOnly = true } = {}) {
  const cached = entries.get(cacheKey(activeStudentsOnly));
  if (!cached || Date.now() - cached.fetchedAt >= TTL_MS) return null;
  return cached;
}

async function loadAdminBaseData(activeStudentsOnly) {
  const classes = await listClasses();
  const studentClassCodes = classes
    .filter((c) => isOperationalClassStatus(c.status) || c.status === 'archived')
    .map((c) => c.classCode);
  const students = await listStudentsByClassCodes(studentClassCodes, { activeOnly: activeStudentsOnly });
  return { classes, students, fetchedAt: Date.now(), activeStudentsOnly };
}

/** One-shot admin base data with short TTL to cut repeat reads across pages. */
export async function fetchAdminBaseData({ force = false, activeStudentsOnly = true } = {}) {
  const key = cacheKey(activeStudentsOnly);
  const cached = entries.get(key);
  if (!force && cached && Date.now() - cached.fetchedAt < TTL_MS) {
    return cached;
  }
  if (!force && inflight.has(key)) {
    return inflight.get(key);
  }

  const epochAtStart = cacheEpoch;
  const version = (requestVersion.get(key) || 0) + 1;
  requestVersion.set(key, version);

  const pending = loadAdminBaseData(activeStudentsOnly)
    .then((entry) => {
      if (epochAtStart !== cacheEpoch || requestVersion.get(key) !== version) {
        return { ...entry, discarded: true };
      }
      const stored = { ...entry, discarded: false };
      entries.set(key, stored);
      return stored;
    })
    .finally(() => {
      if (inflight.get(key) === pending) inflight.delete(key);
    });

  inflight.set(key, pending);
  return pending;
}
