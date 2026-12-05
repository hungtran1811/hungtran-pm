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
  const endMs = timeOf(end) ?? Number.POSITIVE_INFINITY;
  return time >= startMs && time <= endMs;
}

export function filterRecordsByCourse(records, classDoc, courseKey, getDate) {
  const history = Array.isArray(classDoc?.courseHistory) ? classDoc.courseHistory : [];
  if (!courseKey || courseKey === 'all') return records;
  if (courseKey === 'current') {
    if (!classDoc?.currentCourseStartedAt) return records;
    return records.filter((item) => courseWindowContains(getDate(item), classDoc.currentCourseStartedAt, null));
  }
  const entry = history[Number(courseKey)];
  if (!entry) return records;
  return records.filter((item) => courseWindowContains(getDate(item), entry.startedAt, entry.endedAt));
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
  };

  const studentPatches = students
    .filter((student) => student && student.active !== false && student.id)
    .map((student) => ({
      id: student.id,
      pastCourses: [
        ...(Array.isArray(student.pastCourses) ? student.pastCourses : []),
        ...(currentId
          ? [{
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
    }));

  return {
    ok: true,
    classPatch,
    studentPatches,
    sessionsTaught,
    early: Number(previousTotalSessions) > 0 && sessionsTaught < Number(previousTotalSessions),
  };
}
