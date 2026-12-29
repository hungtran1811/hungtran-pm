function timeOf(value) {
  if (!value) return null;
  if (typeof value.toDate === 'function') return value.toDate().getTime();
  if (value instanceof Date) return value.getTime();
  const parsed = new Date(value).getTime();
  return Number.isFinite(parsed) ? parsed : null;
}

export function courseWindowContains(date, start, end) {
  const time = timeOf(date);
  if (time == null) return false;
  const startMs = timeOf(start) ?? 0;
  const endMs = timeOf(end);
  if (endMs == null) return time >= startMs;
  return time >= startMs && time < endMs;
}

export function classifyCourseScope(classDoc, courseKey) {
  const history = Array.isArray(classDoc?.courseHistory) ? classDoc.courseHistory : [];
  if (!courseKey || courseKey === 'all') {
    return { status: 'all', reliable: false, reason: 'all-classes' };
  }
  if (courseKey === 'current') {
    if (!history.length) {
      return { status: 'current', reliable: true, reason: 'single-course' };
    }
    if (!classDoc?.currentCourseStartedAt) {
      const inferredStart = [...history]
        .filter((entry) => entry?.endedAt && timeOf(entry.endedAt) != null)
        .sort((left, right) => timeOf(right.endedAt) - timeOf(left.endedAt))[0]?.endedAt;
      if (inferredStart) {
        return {
          status: 'current',
          reliable: false,
          inferred: true,
          reason: 'inferred-current-start',
          start: inferredStart,
          end: null,
        };
      }
      return { status: 'unknown', reliable: false, reason: 'missing-current-start' };
    }
    return {
      status: 'current',
      reliable: true,
      reason: 'window',
      start: classDoc.currentCourseStartedAt,
      end: null,
    };
  }
  const index = Number(courseKey);
  if (!Number.isInteger(index) || index < 0 || index >= history.length) {
    return { status: 'unknown', reliable: false, reason: 'invalid-history-key' };
  }
  const entry = history[index];
  if (!entry?.startedAt || !entry?.endedAt) {
    return { status: 'unknown', reliable: false, reason: 'missing-history-bounds', entry };
  }
  return {
    status: 'history',
    reliable: true,
    reason: 'window',
    start: entry.startedAt,
    end: entry.endedAt,
    entry,
  };
}

export function filterRecordsByCourse(records, classDoc, courseKey, getDate, { fallbackOnUnknown = false } = {}) {
  const scope = classifyCourseScope(classDoc, courseKey);
  if (scope.status === 'all') return records;
  if (scope.status === 'unknown') return fallbackOnUnknown ? records : [];
  if (scope.reason === 'single-course') return records;
  return records.filter((item) => courseWindowContains(getDate(item), scope.start, scope.end));
}
