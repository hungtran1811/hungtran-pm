import { DEFAULT_STAGE, DEFAULT_STATUS } from '../constants/index.js';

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

function latestHistoryEnd(history) {
  let latest = null;
  let latestMs = null;
  for (const entry of history) {
    const ms = timeOf(entry?.endedAt);
    if (ms == null) continue;
    if (latestMs == null || ms > latestMs) {
      latestMs = ms;
      latest = entry.endedAt;
    }
  }
  return latest;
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
    if (classDoc?.currentCourseStartedAt) {
      return {
        status: 'current',
        reliable: true,
        reason: 'window',
        start: classDoc.currentCourseStartedAt,
        end: null,
      };
    }
    const historyEnd = latestHistoryEnd(history);
    if (historyEnd) {
      return {
        status: 'current',
        reliable: true,
        reason: 'history-end',
        start: historyEnd,
        end: null,
      };
    }
    return { status: 'current', reliable: false, reason: 'missing-current-start', start: null, end: null };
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

export function filterRecordsByCourse(records, classDoc, courseKey, getDate) {
  const scope = classifyCourseScope(classDoc, courseKey);
  if (scope.status === 'all') return records;
  if (scope.status === 'unknown') return [];
  if (scope.reason === 'single-course' || (scope.status === 'current' && scope.start == null)) return records;
  return records.filter((item) => courseWindowContains(getDate(item), scope.start, scope.end));
}

export function studentCourseResetValues() {
  return {
    currentStatus: DEFAULT_STATUS,
    currentStage: DEFAULT_STAGE,
    currentProgressPercent: 0,
    currentDifficulties: '',
    projectName: '',
    projectNameSubmission: '',
    projectNameStatus: '',
    projectNameReviewNote: '',
    projectTopic: '',
    projectProblemSolution: '',
    projectPlannedFeatures: '',
    projectGithubUrl: '',
    projectCanvaUrl: '',
    projectSlidesUrl: '',
    projectOtherUrl: '',
    latestReportId: '',
    progressStalledCount: 0,
    lastOpenedLessonId: '',
    lastOpenedSessionNumber: 0,
    openedLessonIds: [],
  };
}

export function planCourseSwitch({
  classData,
  students = [],
  nextProgram,
  previousProgramName = '',
  previousTotalSessions = 0,
  now,
}) {
  if (!classData) return { ok: false, error: 'Không tìm thấy lớp.' };
  if (classData.status && classData.status !== 'active') {
    return { ok: false, error: 'Chỉ chuyển khóa khi lớp đang hoạt động.' };
  }
  const nextId = String(nextProgram?.id || '').trim();
  if (!nextId) return { ok: false, error: 'Hãy chọn khóa học mới.' };
  const currentId = String(classData.curriculumProgramId || '').trim();
  if (nextId === currentId) return { ok: false, error: 'Lớp đang học khóa này.' };

  const sessionsTaught = Number(classData.curriculumCurrentSession) || 0;
  const history = Array.isArray(classData.courseHistory) ? [...classData.courseHistory] : [];
  if (currentId) {
    history.push({
      ...(classData.currentCourseRunId ? { courseRunId: classData.currentCourseRunId } : {}),
      programId: currentId,
      programName: previousProgramName || currentId,
      sessionsTaught,
      totalSessions: Number(previousTotalSessions) || sessionsTaught,
      finalMode: classData.finalMode === 'exam' ? 'exam' : 'project',
      startedAt: classData.currentCourseStartedAt || null,
      endedAt: now,
    });
  }

  const classPatch = {
    courseHistory: history,
    curriculumProgramId: nextId,
    curriculumPhase: 'learning',
    curriculumCurrentSession: 0,
    curriculumExerciseVisibleSessions: [],
    finalMode: nextProgram?.finalMode === 'exam' ? 'exam' : 'project',
    currentCourseStartedAt: now,
    ...(classData.nextCourseRunId ? { currentCourseRunId: classData.nextCourseRunId } : {}),
  };

  const studentPatches = students
    .filter((student) => student && student.active !== false && student.id)
    .map((student) => ({
      id: student.id,
      pastCourses: [
        ...(Array.isArray(student.pastCourses) ? student.pastCourses : []),
        ...(currentId
          ? [{
              ...(classData.currentCourseRunId ? { courseRunId: classData.currentCourseRunId } : {}),
              programId: currentId,
              programName: previousProgramName || currentId,
              projectName: student.projectName || '',
              progressPercent: Number(student.currentProgressPercent) || 0,
              links: {
                github: student.projectGithubUrl || '',
                canva: student.projectCanvaUrl || '',
                slides: student.projectSlidesUrl || '',
                other: student.projectOtherUrl || '',
              },
              endedAt: now,
            }]
          : []),
      ],
      ...studentCourseResetValues(),
    }));

  return {
    ok: true,
    classPatch,
    studentPatches,
    sessionsTaught,
    early: Number(previousTotalSessions) > 0 && sessionsTaught < Number(previousTotalSessions),
  };
}
