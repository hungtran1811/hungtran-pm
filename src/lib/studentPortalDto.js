const CLASS_HISTORY_FIELDS = [
  'programId',
  'programName',
  'sessionsTaught',
  'totalSessions',
  'finalMode',
  'startedAt',
  'endedAt',
];

function iso(value) {
  if (!value) return null;
  if (typeof value === 'string') return value;
  if (value instanceof Date) return value.toISOString();
  if (typeof value.toDate === 'function') {
    const date = value.toDate();
    return date instanceof Date ? date.toISOString() : null;
  }
  if (typeof value.seconds === 'number') return new Date(value.seconds * 1000).toISOString();
  return null;
}

export function toPublicClassDto(data = {}, id = '') {
  const history = Array.isArray(data.courseHistory)
    ? data.courseHistory.map((item) => ({
      programId: item?.programId || '',
      programName: item?.programName || '',
      sessionsTaught: Number(item?.sessionsTaught || 0),
      totalSessions: Number(item?.totalSessions || 0),
      finalMode: item?.finalMode === 'exam' ? 'exam' : 'project',
      startedAt: iso(item?.startedAt),
      endedAt: iso(item?.endedAt),
    }))
    : [];
  return {
    id: id || data.classCode || '',
    classCode: data.classCode || id || '',
    className: data.className || '',
    status: data.status || '',
    curriculumProgramId: data.curriculumProgramId || '',
    curriculumPhase: data.curriculumPhase || 'learning',
    curriculumCurrentSession: Number(data.curriculumCurrentSession || 0),
    curriculumExerciseVisibleSessions: Array.isArray(data.curriculumExerciseVisibleSessions)
      ? data.curriculumExerciseVisibleSessions.map((item) => Number(item) || 0)
      : [],
    finalMode: data.finalMode === 'exam' ? 'exam' : 'project',
    courseHistory: history,
    currentCourseStartedAt: iso(data.currentCourseStartedAt),
  };
}

export function publicClassDtoKeys() {
  return [
    'id',
    'classCode',
    'className',
    'status',
    'curriculumProgramId',
    'curriculumPhase',
    'curriculumCurrentSession',
    'curriculumExerciseVisibleSessions',
    'finalMode',
    'courseHistory',
    'currentCourseStartedAt',
  ];
}

/**
 * The only answer to a proposal or a progress report, stored or not. It must not claim that
 * anything was saved: whether it was depends on the proposal state, which students must not learn.
 */
export const STUDENT_REQUEST_RECEIVED =
  'Yêu cầu đã được tiếp nhận để kiểm tra. Nếu cần xác nhận kết quả, em hãy hỏi giáo viên.';

export function publicCourseHistoryKeys() {
  return CLASS_HISTORY_FIELDS;
}

export function toPublicRosterStudent(id, fullName) {
  return { id, fullName: String(fullName || '').trim() };
}

/**
 * Only roster identity. Project name/status/approval, progress, reports, links, files, notes
 * and any per-student flag derived from them are Admin-only and must never be added here.
 */
export function toPublicWorkspaceDto(student = {}) {
  return {
    id: student.id,
    fullName: student.fullName || '',
  };
}

export const WORKSPACE_KEYS = ['id', 'fullName'];

export function pickWorkspaceDto(payload = {}) {
  const source = payload && typeof payload === 'object' ? payload : {};
  return Object.fromEntries(
    WORKSPACE_KEYS.filter((key) => Object.prototype.hasOwnProperty.call(source, key)).map((key) => [key, source[key]]),
  );
}

const LINK_FIELDS = {
  github: 'projectGithubUrl',
  canva: 'projectCanvaUrl',
  slides: 'projectSlidesUrl',
  other: 'projectOtherUrl',
};

/** Empty values keep the stored link unless confirmClear is set for that key. */
export function applyLinkPatch(current = {}, patch = {}, confirmClear = []) {
  const next = {
    projectGithubUrl: current.projectGithubUrl || '',
    projectCanvaUrl: current.projectCanvaUrl || '',
    projectSlidesUrl: current.projectSlidesUrl || '',
    projectOtherUrl: current.projectOtherUrl || '',
  };
  const clears = new Set(confirmClear);
  Object.entries(LINK_FIELDS).forEach(([key, field]) => {
    if (!Object.prototype.hasOwnProperty.call(patch, key)) return;
    const value = String(patch[key] ?? '').trim();
    if (!value) {
      if (clears.has(key)) next[field] = '';
      return;
    }
    next[field] = value;
  });
  return next;
}
