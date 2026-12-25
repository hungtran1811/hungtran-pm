import { FEATURE_DRIVE_SUBMISSION_ENABLED } from '../config/features.js';
import { loadLatestReportsForStudents } from '../services/reports.service.js';
import { listLatestSubmissionsByClassLesson } from '../services/submissions.service.js';
import { invalidateCurriculumProgramsCache } from '../services/curriculum.service.js';
import { fetchAdminBaseData, invalidateAdminDataCache, peekAdminBaseData } from './adminDataCache.js';
import { collectSettledSubmissions } from './dashboardStats.js';

let dashboardOpsCache = null;
let snapshotEpoch = 0;
let dashboardOpsVersion = 0;
let reportsSnapshotVersion = 0;
export const DASHBOARD_OPS_CACHE_TTL_MS = 90_000;

export function invalidateAdminSnapshots() {
  snapshotEpoch += 1;
  invalidateAdminDataCache();
  invalidateCurriculumProgramsCache();
  dashboardOpsCache = null;
}

export async function loadAdminClasses() {
  const base = await fetchAdminBaseData();
  return base.classes || [];
}

export function peekDashboardOpsSnapshot() {
  const base = peekAdminBaseData();
  if (!base || !dashboardOpsCache) return null;
  const cacheKey = dashboardOpsCacheKey(base.classes);
  if (
    dashboardOpsCache.key !== cacheKey
    || Date.now() - dashboardOpsCache.fetchedAt >= DASHBOARD_OPS_CACHE_TTL_MS
  ) {
    return null;
  }
  return {
    classes: base.classes,
    students: base.students,
    submissionsByClass: dashboardOpsCache.submissionsByClass,
    failedClassCodes: dashboardOpsCache.failedClassCodes,
    fromCache: true,
  };
}

export async function loadReportsPanelSnapshot(
  classCodes,
  { force = false, includeLatestReports = true } = {},
) {
  const epochAtStart = snapshotEpoch;
  const version = ++reportsSnapshotVersion;
  const base = await fetchAdminBaseData({ force });
  if (epochAtStart !== snapshotEpoch || base.discarded || version !== reportsSnapshotVersion) {
    return {
      classes: base.classes,
      students: [],
      latestByStudent: new Map(),
      discarded: true,
    };
  }
  const codeSet = new Set(classCodes || []);
  const students = (base.students || []).filter((s) => codeSet.has(s.classCode));
  const latestByStudent = includeLatestReports
    ? await loadLatestReportsForStudents(students)
    : new Map();
  if (epochAtStart !== snapshotEpoch || version !== reportsSnapshotVersion) {
    return {
      classes: base.classes,
      students,
      latestByStudent,
      discarded: true,
    };
  }
  return { classes: base.classes, students, latestByStudent, discarded: false };
}

export function dashboardOpsCacheKey(classes = []) {
  return classes
    .filter((cls) => cls.status === 'active')
    .map((cls) => `${cls.classCode}:${Number(cls.curriculumCurrentSession || 0)}`)
    .sort()
    .join('|');
}

async function loadActiveClassSubmissions(classes = []) {
  if (!FEATURE_DRIVE_SUBMISSION_ENABLED) {
    return { submissionsByClass: {}, failedClassCodes: [] };
  }
  const active = classes.filter((cls) => cls.status === 'active');
  const classCodes = active.map((cls) => cls.classCode);
  if (!classCodes.length) {
    return { submissionsByClass: {}, failedClassCodes: [] };
  }
  const results = await Promise.allSettled(
    active.map((cls) => {
      const session = Number(cls.curriculumCurrentSession || 0);
      if (session <= 0) return Promise.resolve([]);
      return listLatestSubmissionsByClassLesson(cls.classCode, session);
    }),
  );
  return collectSettledSubmissions(classCodes, results);
}

export async function loadDashboardOpsSnapshot({ force = false } = {}) {
  const epochAtStart = snapshotEpoch;
  const version = ++dashboardOpsVersion;
  const base = await fetchAdminBaseData({ force });
  if (epochAtStart !== snapshotEpoch || base.discarded || version !== dashboardOpsVersion) {
    return {
      classes: base.classes,
      students: base.students,
      submissionsByClass: {},
      failedClassCodes: [],
      fromCache: false,
      discarded: true,
    };
  }
  const cacheKey = dashboardOpsCacheKey(base.classes);
  if (
    !force
    && dashboardOpsCache
    && dashboardOpsCache.key === cacheKey
    && Date.now() - dashboardOpsCache.fetchedAt < DASHBOARD_OPS_CACHE_TTL_MS
  ) {
    return {
      classes: base.classes,
      students: base.students,
      submissionsByClass: dashboardOpsCache.submissionsByClass,
      failedClassCodes: dashboardOpsCache.failedClassCodes,
      fromCache: true,
    };
  }

  const { submissionsByClass, failedClassCodes } = await loadActiveClassSubmissions(base.classes);
  if (epochAtStart !== snapshotEpoch || version !== dashboardOpsVersion) {
    return {
      classes: base.classes,
      students: base.students,
      submissionsByClass,
      failedClassCodes,
      fromCache: false,
      discarded: true,
    };
  }
  dashboardOpsCache = {
    key: cacheKey,
    submissionsByClass,
    failedClassCodes,
    fetchedAt: Date.now(),
  };
  return {
    classes: base.classes,
    students: base.students,
    submissionsByClass,
    failedClassCodes,
    fromCache: false,
  };
}
