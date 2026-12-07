import { listClasses, isOperationalClassStatus } from '../services/classes.service.js';
import { listStudentsByClassCodes } from '../services/students.service.js';

const TTL_MS = 90_000;

const entries = new Map();
const inflight = new Map();

function cacheKey(activeStudentsOnly) {
  return activeStudentsOnly ? 'active' : 'all';
}

export function invalidateAdminDataCache() {
  entries.clear();
  inflight.clear();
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

  const pending = loadAdminBaseData(activeStudentsOnly)
    .then((entry) => {
      entries.set(key, entry);
      return entry;
    })
    .finally(() => {
      if (inflight.get(key) === pending) inflight.delete(key);
    });

  if (!force) inflight.set(key, pending);
  return pending;
}
