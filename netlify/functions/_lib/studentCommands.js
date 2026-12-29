import { DEFAULT_DIFFICULTIES, STAGES, STATUSES } from '../../../src/constants/index.js';
import { meaningfulProjectName } from '../../../src/lib/classFinalMode.js';
import { normalizeProjectLink } from '../../../src/lib/projectLinks.js';
import { lessonKeySessionNumber, normalizeLessonKey } from '../../../src/lib/submissionFileName.js';
import { namesMatch } from '../../../src/lib/normalizeStudentName.js';
import { programDocIdCandidates } from '../../../src/lib/programIds.js';

export const STUDENT_ACTIONS = ['submit-proposal', 'submit-report', 'update-links', 'record-lesson'];
export const REPORT_TEXT_MAX = 5000;
export const REPORT_RESEND_MS = 20_000;
export const MAX_OPENED_LESSON_IDS = 200;

const TOP_LEVEL_KEYS = new Set(['action', 'operationId', 'classCode', 'studentId', 'studentName', 'form']);
const FORM_KEYS = {
  'submit-proposal': ['projectName', 'projectTopic', 'projectProblemSolution', 'projectPlannedFeatures'],
  'submit-report': [
    'lessonKey', 'progressPercent', 'stage', 'status', 'doneToday', 'nextGoal', 'difficulties',
    'github', 'canva', 'slides', 'other',
  ],
  'update-links': ['links', 'confirmClear'],
  'record-lesson': ['lessonId', 'sessionNumber'],
};
export const LINK_KEYS = ['github', 'canva', 'slides', 'other'];
export const LINK_FIELDS = {
  github: 'projectGithubUrl',
  canva: 'projectCanvaUrl',
  slides: 'projectSlidesUrl',
  other: 'projectOtherUrl',
};
const LINK_RULES = {
  github: { label: 'GitHub', options: { hostIncludes: 'github.com' } },
  canva: { label: 'Canva', options: { hostIncludesAny: ['canva.com', 'canva.link'] } },
  slides: {
    label: 'Google Slides',
    options: { hostIncludesAny: ['docs.google.com'], pathnameStartsWith: '/presentation/' },
  },
  other: { label: 'Link khác', options: {} },
};
const OPERATION_ID = /^[A-Za-z0-9_-]{8,80}$/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

function invalid(error, code = 'INVALID_INPUT') {
  return { ok: false, status: 400, code, error };
}

function denied(error, code = 'NOT_ALLOWED', status = 403) {
  return { ok: false, status, code, error };
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/** Firestore document id without path separators. */
export function safeDocId(value, max = 128) {
  const id = typeof value === 'string' ? value.trim() : '';
  if (!id || id.length > max || id.includes('/') || CONTROL_CHARS.test(id)) return '';
  if (/^\.+$/.test(id) || /^__.*__$/.test(id)) return '';
  return id;
}

export function safeClassCode(value) {
  const code = typeof value === 'string' ? value.trim() : '';
  if (!code || code.length > 80 || code.includes('/') || code.includes('\\') || CONTROL_CHARS.test(code)) {
    return '';
  }
  return code;
}

export function assertOperationId(value) {
  const operationId = typeof value === 'string' ? value.trim() : '';
  if (!OPERATION_ID.test(operationId)) return invalid('Mã thao tác không hợp lệ.');
  return { ok: true, operationId };
}

export function reportDocId(studentId, operationId) {
  return `op_${studentId}_${operationId}`;
}

export function parseStudentRequest(body) {
  if (!isPlainObject(body)) return invalid('Dữ liệu gửi lên không hợp lệ.');
  if (Object.keys(body).some((key) => !TOP_LEVEL_KEYS.has(key))) {
    return invalid('Dữ liệu có trường không hợp lệ.');
  }
  const action = typeof body.action === 'string' ? body.action : '';
  if (!STUDENT_ACTIONS.includes(action)) return invalid('Thao tác không hợp lệ.');
  const classCode = safeClassCode(body.classCode);
  if (!classCode) return invalid('Mã lớp không hợp lệ.');
  const studentId = safeDocId(body.studentId);
  if (!studentId) return invalid('Học sinh không hợp lệ.');
  const studentName = typeof body.studentName === 'string' ? body.studentName.trim() : '';
  if (!studentName || studentName.length > 120) return invalid('Tên học sinh không hợp lệ.');
  const form = body.form === undefined ? {} : body.form;
  if (!isPlainObject(form)) return invalid('Dữ liệu biểu mẫu không hợp lệ.');
  const allowed = new Set(FORM_KEYS[action]);
  if (Object.keys(form).some((key) => !allowed.has(key))) {
    return invalid('Biểu mẫu có trường không hợp lệ.');
  }
  let operationId = '';
  if (action === 'submit-report') {
    const op = assertOperationId(body.operationId);
    if (!op.ok) return op;
    operationId = op.operationId;
  } else if (body.operationId !== undefined) {
    return invalid('Mã thao tác chỉ dùng cho báo cáo.');
  }
  return { ok: true, action, classCode, studentId, studentName, form, operationId };
}

export function isOpenClassData(classData) {
  return classData?.status === 'active' && classData?.hidden !== true;
}

export function classUsesProjects(classData) {
  return classData?.finalMode !== 'exam';
}

export function isFinalProjectClassData(classData) {
  return classData?.curriculumPhase === 'final' && classUsesProjects(classData);
}

function studentClassCode(student) {
  return String(student?.classId || student?.classCode || '').trim();
}

/** Active student in this class whose roster name matches the selected name. */
export function checkMembership(student, classData, classId, studentName) {
  const code = studentClassCode(student);
  if (!student || student.active !== true || !code || (code !== classData?.classCode && code !== classId)) {
    return denied('Không tìm thấy học sinh trong lớp.', 'STUDENT_NOT_FOUND');
  }
  if (studentName !== undefined && !namesMatch(studentName, student.fullName)) {
    return denied('Tên học sinh không khớp danh sách lớp.', 'STUDENT_NOT_FOUND');
  }
  return { ok: true };
}

function readText(form, key, label, { min = 0, max = REPORT_TEXT_MAX } = {}) {
  const raw = form[key];
  if (raw === undefined || raw === null || raw === '') {
    return min > 0 ? { error: `Phần "${label}" chưa có nội dung.` } : { value: '' };
  }
  if (typeof raw !== 'string') return { error: `Phần "${label}" không hợp lệ.` };
  const value = raw.trim();
  if (value.length < min) return { error: `Phần "${label}" cần ít nhất ${min} ký tự.` };
  if (value.length > max) return { error: `Phần "${label}" tối đa ${max} ký tự.` };
  return { value };
}

export function normalizeStudentLink(key, raw) {
  const rule = LINK_RULES[key];
  if (!rule) return { error: 'Liên kết không hợp lệ.' };
  if (raw === undefined || raw === null) return { value: '' };
  if (typeof raw !== 'string') return { error: `${rule.label}: link không hợp lệ.` };
  const trimmed = raw.trim();
  if (!trimmed) return { value: '' };
  const normalized = normalizeProjectLink(trimmed, rule.options);
  if (normalized.error) return { error: `${rule.label}: ${normalized.error}` };
  const value = String(normalized.value || '').replace(/^http:\/\//i, 'https://');
  if (value.length > 500 || !/^https:\/\/.+$/.test(value)) {
    return { error: `${rule.label}: link phải bắt đầu bằng https:// và tối đa 500 ký tự.` };
  }
  return { value };
}

export function planProposal({ student, classData, form }) {
  if (!isOpenClassData(classData)) return denied('Lớp này không nhận đề xuất dự án.', 'CLASS_CLOSED');
  if (!classUsesProjects(classData)) return denied('Lớp này không làm dự án cá nhân.');
  const name = readText(form, 'projectName', 'Tên dự án', { min: 3, max: 80 });
  if (name.error) return invalid(name.error);
  const topic = readText(form, 'projectTopic', 'Chủ đề', { min: 3, max: 120 });
  if (topic.error) return invalid(topic.error);
  const problem = readText(form, 'projectProblemSolution', 'Vấn đề — cách giải quyết', { min: 10, max: 800 });
  if (problem.error) return invalid(problem.error);
  const features = readText(form, 'projectPlannedFeatures', 'Các tính năng dự kiến', { min: 10, max: 800 });
  if (features.error) return invalid(features.error);
  const status = student?.projectNameStatus || '';
  if (status === 'pending' || (!status && meaningfulProjectName(student?.projectName))) {
    return denied('Tên dự án đang chờ giáo viên duyệt.', 'PROPOSAL_PENDING', 409);
  }
  if (status !== '' && status !== 'rejected') {
    return denied('Tên dự án đã được duyệt.', 'PROPOSAL_APPROVED', 409);
  }
  return {
    ok: true,
    patch: {
      projectNameSubmission: name.value,
      projectNameStatus: 'pending',
      projectNameReviewNote: '',
      projectTopic: topic.value,
      projectProblemSolution: problem.value,
      projectPlannedFeatures: features.value,
    },
  };
}

export function planLinkPatch({ classData, form }) {
  if (!isOpenClassData(classData)) return denied('Lớp này không nhận liên kết.', 'CLASS_CLOSED');
  const links = form.links === undefined ? {} : form.links;
  if (!isPlainObject(links) || Object.keys(links).some((key) => !LINK_KEYS.includes(key))) {
    return invalid('Liên kết không hợp lệ.');
  }
  const clears = form.confirmClear === undefined ? [] : form.confirmClear;
  if (!Array.isArray(clears) || clears.length > LINK_KEYS.length || clears.some((key) => !LINK_KEYS.includes(key))) {
    return invalid('Yêu cầu xóa liên kết không hợp lệ.');
  }
  const patch = {};
  for (const key of LINK_KEYS) {
    const provided = Object.prototype.hasOwnProperty.call(links, key);
    const normalized = provided ? normalizeStudentLink(key, links[key]) : { value: '' };
    if (normalized.error) return invalid(normalized.error);
    if (normalized.value) patch[LINK_FIELDS[key]] = normalized.value;
    else if (clears.includes(key)) patch[LINK_FIELDS[key]] = '';
  }
  if (!Object.keys(patch).length) return invalid('Chưa có liên kết nào để lưu.', 'NO_CHANGES');
  return { ok: true, patch };
}

export function vietnamDateKey(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function toMillis(value) {
  if (!value) return 0;
  if (typeof value.toMillis === 'function') return value.toMillis();
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'number') return value;
  if (typeof value.seconds === 'number') return value.seconds * 1000;
  if (typeof value._seconds === 'number') return value._seconds * 1000;
  return 0;
}

export function readReportForm(form) {
  if (typeof form.lessonKey !== 'string' || form.lessonKey.length > 8) {
    return invalid('Buổi học không hợp lệ.');
  }
  const lessonKey = normalizeLessonKey(form.lessonKey);
  if (!lessonKey) return invalid('Buổi học không hợp lệ.');
  const progressPercent = form.progressPercent;
  if (!Number.isInteger(progressPercent) || progressPercent < 0 || progressPercent > 100) {
    return invalid('Phần trăm tiến độ không hợp lệ.');
  }
  if (typeof form.stage !== 'string' || !STAGES.includes(form.stage)) {
    return invalid('Giai đoạn không hợp lệ.');
  }
  if (typeof form.status !== 'string' || !STATUSES.includes(form.status)) {
    return invalid('Trạng thái không hợp lệ.');
  }
  const doneToday = readText(form, 'doneToday', 'Đã làm được', { min: 10 });
  if (doneToday.error) return invalid(doneToday.error);
  const nextGoal = readText(form, 'nextGoal', 'Mục tiêu buổi sau', { min: 10 });
  if (nextGoal.error) return invalid(nextGoal.error);
  const rawDifficulties = readText(form, 'difficulties', 'Khó khăn');
  if (rawDifficulties.error) return invalid(rawDifficulties.error);
  const difficulties = form.status === 'Cần hỗ trợ'
    ? rawDifficulties.value
    : rawDifficulties.value || DEFAULT_DIFFICULTIES;
  if (form.status === 'Cần hỗ trợ' && difficulties.length < 15) {
    return invalid('Khi cần hỗ trợ, hãy viết rõ khó khăn (ít nhất 15 ký tự).');
  }
  if (form.status === 'Hoàn thành' && progressPercent !== 100) {
    return invalid('Khi chọn "Hoàn thành", tiến độ phải là 100%.');
  }
  const links = {};
  for (const key of LINK_KEYS) {
    const normalized = normalizeStudentLink(key, form[key]);
    if (normalized.error) return invalid(normalized.error);
    links[key] = normalized.value;
  }
  return {
    ok: true,
    values: {
      lessonKey,
      progressPercent,
      stage: form.stage,
      status: form.status,
      doneToday: doneToday.value,
      nextGoal: nextGoal.value,
      difficulties,
      links,
    },
  };
}

/** Same operation and same submitted content. Blank links meant "keep", so they are not compared. */
export function sameReportRequest(existing, values) {
  if (!existing) return false;
  const base = existing.lessonKey === values.lessonKey
    && Number(existing.progressPercent) === values.progressPercent
    && existing.stage === values.stage
    && existing.status === values.status
    && existing.doneToday === values.doneToday
    && existing.nextGoal === values.nextGoal
    && existing.difficulties === values.difficulties;
  if (!base) return false;
  return LINK_KEYS.every((key) => !values.links[key] || existing[LINK_FIELDS[key]] === values.links[key]);
}

export function planReport({ student, classData, values, existing, now = Date.now() }) {
  if (existing) {
    if (existing.studentId !== student?.id || existing.classCode !== classData?.classCode) {
      return denied('Mã thao tác đã dùng cho báo cáo khác.', 'OPERATION_CONFLICT', 409);
    }
    if (sameReportRequest(existing, values)) {
      return { ok: true, replay: true, lessonKey: existing.lessonKey };
    }
    return denied('Lần gửi này đã được ghi với nội dung khác.', 'OPERATION_CONFLICT', 409);
  }
  if (!isOpenClassData(classData)) return denied('Lớp này không nhận báo cáo.', 'CLASS_CLOSED');
  if (!isFinalProjectClassData(classData)) return denied('Lớp này chưa mở báo cáo tiến độ.');
  if (student?.projectNameStatus !== 'approved') {
    return denied('Tên dự án chưa được duyệt.', 'PROPOSAL_NOT_APPROVED');
  }
  const session = lessonKeySessionNumber(values.lessonKey);
  const current = Number(classData.curriculumCurrentSession) || 0;
  if (!current || session < 1 || session > current) {
    return denied('Buổi này chưa mở cho lớp.', 'LESSON_LOCKED');
  }
  const last = toMillis(student.lastReportedAt);
  if (last && now - last < REPORT_RESEND_MS) {
    return {
      ok: false,
      status: 429,
      code: 'TOO_SOON',
      retryAfter: Math.ceil((REPORT_RESEND_MS - (now - last)) / 1000),
      error: 'Vừa gửi báo cáo. Đợi vài giây rồi gửi lại.',
    };
  }
  const report = {
    classId: classData.classCode,
    classCode: classData.classCode,
    studentId: student.id,
    studentName: student.fullName,
    projectName: student.projectName || '',
    progressPercent: values.progressPercent,
    stage: values.stage,
    status: values.status,
    doneToday: values.doneToday,
    nextGoal: values.nextGoal,
    difficulties: values.difficulties,
    lessonKey: values.lessonKey,
    source: 'student-form',
    submittedDateKey: vietnamDateKey(new Date(now)),
  };
  for (const key of LINK_KEYS) {
    report[LINK_FIELDS[key]] = values.links[key] || String(student[LINK_FIELDS[key]] || '');
  }
  const stalled = values.progressPercent <= Number(student.currentProgressPercent || 0)
    ? Number(student.progressStalledCount || 0) + 1
    : 0;
  return { ok: true, replay: false, report, stalled };
}

export function readLessonForm(form) {
  const lessonId = safeDocId(form.lessonId, 160);
  if (!lessonId) return invalid('Bài học không hợp lệ.');
  if (form.sessionNumber !== undefined) {
    const session = form.sessionNumber;
    if (!Number.isInteger(session) || session < 1 || session > 50) return invalid('Buổi học không hợp lệ.');
  }
  return { ok: true, lessonId };
}

export function lessonRowsFromProgram(data = {}, subcollectionRows = null) {
  const rows = data.lessonsStorage === 'subcollection'
    ? (Array.isArray(data.lessonIndex) && data.lessonIndex.length ? data.lessonIndex : subcollectionRows || [])
    : (Array.isArray(data.lessons) ? data.lessons : []);
  return rows.map((row, index) => ({
    id: String(row?.id ?? `lesson-${index + 1}`),
    sessionNumber: Number(row?.sessionNumber ?? index + 1),
    archived: Boolean(row?.archived),
  }));
}

const programLessonCache = new Map();
const PROGRAM_CACHE_MS = 60_000;

export async function loadProgramLessons(db, programId, { now = Date.now() } = {}) {
  const id = safeDocId(programId);
  if (!id) return null;
  const cached = programLessonCache.get(id);
  if (cached && now - cached.at < PROGRAM_CACHE_MS) return cached.lessons;
  for (const candidate of programDocIdCandidates(id)) {
    const snap = await db.collection('curriculumPrograms').doc(candidate).get();
    if (!snap.exists) continue;
    const data = snap.data() || {};
    let subRows = null;
    if (data.lessonsStorage === 'subcollection' && !(Array.isArray(data.lessonIndex) && data.lessonIndex.length)) {
      const sub = await snap.ref.collection('lessons').get();
      subRows = sub.docs.map((doc) => ({ id: doc.id, ...(doc.data() || {}) }));
    }
    const lessons = lessonRowsFromProgram(data, subRows);
    programLessonCache.set(id, { at: now, lessons });
    return lessons;
  }
  return null;
}

export function clearProgramLessonCache() {
  programLessonCache.clear();
}

export function planLessonOpened({ student, classData, lessons, lessonId }) {
  if (!isOpenClassData(classData)) return denied('Lớp này không ghi bài đã mở.', 'CLASS_CLOSED');
  const lesson = Array.isArray(lessons) ? lessons.find((row) => row.id === lessonId) : null;
  if (!lesson || lesson.archived) return denied('Bài học không thuộc lớp này.', 'LESSON_NOT_FOUND');
  const current = Number(classData.curriculumCurrentSession) || 0;
  if (!current || lesson.sessionNumber < 1 || lesson.sessionNumber > current || lesson.sessionNumber > 50) {
    return denied('Bài này chưa mở cho lớp.', 'LESSON_LOCKED');
  }
  const existing = Array.isArray(student?.openedLessonIds)
    ? student.openedLessonIds.filter((id) => typeof id === 'string' && id)
    : [];
  let openedLessonIds = existing.includes(lesson.id) ? existing : [...existing, lesson.id];
  if (openedLessonIds.length > MAX_OPENED_LESSON_IDS) {
    openedLessonIds = openedLessonIds.slice(-MAX_OPENED_LESSON_IDS);
  }
  return {
    ok: true,
    patch: {
      lastOpenedLessonId: lesson.id,
      lastOpenedSessionNumber: lesson.sessionNumber,
      openedLessonIds,
    },
  };
}
