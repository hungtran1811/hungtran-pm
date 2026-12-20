import { classUsesProjectNames, meaningfulProjectName } from './classFinalMode.js';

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

export function publicCourseHistoryKeys() {
  return CLASS_HISTORY_FIELDS;
}

export function toPublicRosterStudent(id, fullName) {
  return { id, fullName: String(fullName || '').trim() };
}

export const PROJECT_STEPS = Object.freeze({
  propose: 'propose',
  pending: 'pending',
  approved: 'approved',
});

/** Rejected collapses into propose so the student never learns review outcomes or notes. */
export function projectStepOf(student = {}) {
  const status = student.projectNameStatus || '';
  if (status === 'approved') return PROJECT_STEPS.approved;
  if (status === 'pending') return PROJECT_STEPS.pending;
  if (!status && meaningfulProjectName(student.projectName)) return PROJECT_STEPS.pending;
  return PROJECT_STEPS.propose;
}

export function isStudentProjectApproved(student) {
  return student?.projectStep === PROJECT_STEPS.approved;
}

export function isStudentProjectPending(student) {
  return student?.projectStep === PROJECT_STEPS.pending;
}

export function studentNeedsProposal(student, classDoc, program) {
  return classUsesProjectNames(classDoc, program) && student?.projectStep === PROJECT_STEPS.propose;
}

export function studentProjectStepLabel(student) {
  if (isStudentProjectApproved(student)) return 'Đang làm sản phẩm';
  if (isStudentProjectPending(student)) return 'Đề xuất đang chờ duyệt';
  if (student?.projectStep === PROJECT_STEPS.propose) return 'Cần gửi đề xuất dự án';
  return '—';
}

export function studentProjectStepShort(student) {
  if (isStudentProjectApproved(student)) return 'Đã duyệt';
  if (isStudentProjectPending(student)) return 'Chờ duyệt';
  if (student?.projectStep === PROJECT_STEPS.propose) return 'Chưa gửi';
  return '—';
}

export function workspaceCapabilities(student = {}, classData = {}) {
  const step = projectStepOf(student);
  const projectClass = classData.finalMode !== 'exam';
  const open = classData.status === 'active' && classData.hidden !== true;
  return {
    canSubmitProposal: open && projectClass && step === PROJECT_STEPS.propose,
    canSubmitReport: open && projectClass && classData.curriculumPhase === 'final' && step === PROJECT_STEPS.approved,
    canSubmitFiles: open,
  };
}

/** Admin-only data (project, progress, reports, links, files, notes) must never be added here. */
export function toPublicWorkspaceDto(student = {}, classData = {}) {
  return {
    id: student.id,
    fullName: student.fullName || '',
    projectStep: projectStepOf(student),
    ...workspaceCapabilities(student, classData),
  };
}

export const WORKSPACE_KEYS = [
  'id',
  'fullName',
  'projectStep',
  'canSubmitProposal',
  'canSubmitReport',
  'canSubmitFiles',
];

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
