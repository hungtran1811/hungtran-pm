import { describe, expect, it } from 'vitest';
import {
  lessonRowsFromProgram,
  parseStudentRequest,
  planLessonOpened,
  planLinkPatch,
  planProposal,
  planReport,
  readReportForm,
  safeClassCode,
  safeDocId,
  sameReportRequest,
  vietnamDateKey,
} from './studentCommands.js';

const openFinalClass = {
  classCode: 'FINAL-1',
  status: 'active',
  hidden: false,
  curriculumPhase: 'final',
  finalMode: 'project',
  curriculumCurrentSession: 4,
};

const approved = {
  id: 's1',
  fullName: 'An Nguyen',
  active: true,
  classId: 'FINAL-1',
  projectName: 'Web bán sách',
  projectNameStatus: 'approved',
  currentProgressPercent: 30,
  progressStalledCount: 2,
  projectGithubUrl: 'https://github.com/an/books',
};

function reportForm(overrides = {}) {
  return {
    lessonKey: 'L03',
    progressPercent: 50,
    stage: 'Xây dựng sản phẩm',
    status: 'Đang làm',
    doneToday: '- Làm trang chủ\n- Làm giỏ hàng\n- Sửa lỗi',
    nextGoal: '- Thanh toán\n- Kiểm thử\n- Trang quản trị',
    difficulties: '',
    github: '',
    canva: '',
    slides: '',
    other: '',
    ...overrides,
  };
}

describe('student request envelope', () => {
  it('rejects unknown top-level and form fields', () => {
    const base = { action: 'record-lesson', classCode: 'WEB-1', studentId: 's1', studentName: 'An', form: { lessonId: 'l1' } };
    expect(parseStudentRequest(base).ok).toBe(true);
    expect(parseStudentRequest({ ...base, admin: true }).code).toBe('INVALID_INPUT');
    expect(parseStudentRequest({ ...base, form: { lessonId: 'l1', openedLessonIds: [] } }).code).toBe('INVALID_INPUT');
    expect(parseStudentRequest({ ...base, action: 'approve-proposal' }).code).toBe('INVALID_INPUT');
  });

  it('rejects path-like ids and requires an operation id only for reports', () => {
    expect(safeDocId('students/abc')).toBe('');
    expect(safeDocId('..')).toBe('');
    expect(safeDocId('__name__')).toBe('');
    expect(safeClassCode('A/B')).toBe('');
    const report = { action: 'submit-report', classCode: 'FINAL-1', studentId: 's1', studentName: 'An', form: reportForm() };
    expect(parseStudentRequest(report).code).toBe('INVALID_INPUT');
    expect(parseStudentRequest({ ...report, operationId: 'abc' }).code).toBe('INVALID_INPUT');
    expect(parseStudentRequest({ ...report, operationId: 'op-123456789' }).ok).toBe(true);
    expect(parseStudentRequest({
      action: 'record-lesson', classCode: 'X', studentId: 's1', studentName: 'An', operationId: 'op-123456789',
    }).ok).toBe(false);
  });
});

describe('report validation from the baseline rules', () => {
  it('accepts a valid report and rejects enum, type and range violations', () => {
    expect(readReportForm(reportForm()).ok).toBe(true);
    expect(readReportForm(reportForm({ stage: 'Ngủ' })).ok).toBe(false);
    expect(readReportForm(reportForm({ status: 'Xong' })).ok).toBe(false);
    expect(readReportForm(reportForm({ progressPercent: '50' })).ok).toBe(false);
    expect(readReportForm(reportForm({ progressPercent: 101 })).ok).toBe(false);
    expect(readReportForm(reportForm({ progressPercent: 50.5 })).ok).toBe(false);
    expect(readReportForm(reportForm({ doneToday: 'ngắn' })).ok).toBe(false);
    expect(readReportForm(reportForm({ nextGoal: 'x'.repeat(5001) })).ok).toBe(false);
    expect(readReportForm(reportForm({ lessonKey: 42 })).ok).toBe(false);
  });

  it('keeps the status rules for help and completion', () => {
    expect(readReportForm(reportForm({ status: 'Cần hỗ trợ', difficulties: 'khó' })).ok).toBe(false);
    expect(readReportForm(reportForm({ status: 'Cần hỗ trợ', difficulties: 'Em chưa nối được API' })).ok).toBe(true);
    expect(readReportForm(reportForm({ status: 'Hoàn thành', progressPercent: 90 })).ok).toBe(false);
    expect(readReportForm(reportForm({ status: 'Hoàn thành', progressPercent: 100 })).ok).toBe(true);
    expect(readReportForm(reportForm()).values.difficulties).toBe('Chưa có khó khăn gì');
  });

  it('normalizes links to https and rejects links on the wrong site', () => {
    expect(readReportForm(reportForm({ github: 'http://github.com/an/books' })).values.links.github)
      .toBe('https://github.com/an/books');
    expect(readReportForm(reportForm({ github: 'https://gitlab.com/an/books' })).ok).toBe(false);
    expect(readReportForm(reportForm({ slides: 'https://docs.google.com/document/d/1' })).ok).toBe(false);
    expect(readReportForm(reportForm({ other: 'javascript:alert(1)' })).ok).toBe(false);
  });

  it('allows only open final project classes, approved names and opened lessons', () => {
    const { values } = readReportForm(reportForm());
    expect(planReport({ student: approved, classData: openFinalClass, values }).ok).toBe(true);
    expect(planReport({ student: approved, classData: { ...openFinalClass, hidden: true }, values }).code).toBe('CLASS_CLOSED');
    expect(planReport({ student: approved, classData: { ...openFinalClass, status: 'archived' }, values }).code).toBe('CLASS_CLOSED');
    expect(planReport({ student: approved, classData: { ...openFinalClass, curriculumPhase: 'learning' }, values }).ok).toBe(false);
    expect(planReport({ student: approved, classData: { ...openFinalClass, finalMode: 'exam' }, values }).ok).toBe(false);
    expect(planReport({ student: { ...approved, projectNameStatus: 'pending' }, classData: openFinalClass, values }).code)
      .toBe('PROPOSAL_NOT_APPROVED');
    const future = readReportForm(reportForm({ lessonKey: 'L05' })).values;
    expect(planReport({ student: approved, classData: openFinalClass, values: future }).code).toBe('LESSON_LOCKED');
  });

  it('keeps the 20 second resend gap and stored links, and counts stalled progress', () => {
    const { values } = readReportForm(reportForm({ progressPercent: 30 }));
    const now = Date.parse('2026-12-12T13:00:00Z');
    const recent = { ...approved, lastReportedAt: new Date(now - 5_000) };
    const blocked = planReport({ student: recent, classData: openFinalClass, values, now });
    expect(blocked.status).toBe(429);
    expect(blocked.retryAfter).toBe(15);
    const plan = planReport({ student: approved, classData: openFinalClass, values, now });
    expect(plan.report.projectGithubUrl).toBe('https://github.com/an/books');
    expect(plan.stalled).toBe(3);
    expect(plan.report.submittedDateKey).toBe('2026-12-12');
  });

  it('uses the Vietnam calendar day for the report date', () => {
    expect(vietnamDateKey(new Date('2026-12-12T18:30:00Z'))).toBe('2026-12-13');
  });
});

describe('report idempotency', () => {
  const { values } = readReportForm(reportForm());
  const stored = {
    ...planReport({ student: approved, classData: openFinalClass, values }).report,
  };

  it('replays the same operation even inside the resend gap', () => {
    const justSent = { ...approved, lastReportedAt: new Date() };
    const replay = planReport({ student: justSent, classData: openFinalClass, values, existing: stored });
    expect(replay).toMatchObject({ ok: true, replay: true });
  });

  it('rejects the same operation id with different content', () => {
    const changed = readReportForm(reportForm({ progressPercent: 70 })).values;
    expect(planReport({ student: approved, classData: openFinalClass, values: changed, existing: stored }).code)
      .toBe('OPERATION_CONFLICT');
    expect(sameReportRequest(stored, { ...values, links: { ...values.links, github: 'https://github.com/x/y' } }))
      .toBe(false);
  });

  it('treats blank links as unchanged when comparing a replay', () => {
    expect(sameReportRequest(stored, values)).toBe(true);
  });
});

describe('proposal transitions', () => {
  const projectClass = { ...openFinalClass, curriculumPhase: 'learning' };
  const form = {
    projectName: 'Web bán sách',
    projectTopic: 'Bán sách cũ',
    projectProblemSolution: 'Học sinh cần chỗ đổi sách cũ',
    projectPlannedFeatures: 'Đăng sách, tìm sách, nhắn tin',
  };

  it('allows empty and rejected states only', () => {
    expect(planProposal({ student: { ...approved, projectNameStatus: '', projectName: '' }, classData: projectClass, form }).ok).toBe(true);
    expect(planProposal({ student: { ...approved, projectNameStatus: 'rejected' }, classData: projectClass, form }).ok).toBe(true);
    expect(planProposal({ student: { ...approved, projectNameStatus: 'pending' }, classData: projectClass, form }).code).toBe('PROPOSAL_PENDING');
    expect(planProposal({ student: approved, classData: projectClass, form }).code).toBe('PROPOSAL_APPROVED');
    expect(planProposal({ student: { ...approved, projectNameStatus: '', projectName: 'Tên cũ' }, classData: projectClass, form }).code)
      .toBe('PROPOSAL_PENDING');
  });

  it('rejects exam classes, closed classes and short fields', () => {
    const fresh = { ...approved, projectNameStatus: '', projectName: '' };
    expect(planProposal({ student: fresh, classData: { ...projectClass, finalMode: 'exam' }, form }).ok).toBe(false);
    expect(planProposal({ student: fresh, classData: { ...projectClass, hidden: true }, form }).code).toBe('CLASS_CLOSED');
    expect(planProposal({ student: fresh, classData: projectClass, form: { ...form, projectName: 'ab' } }).ok).toBe(false);
    expect(planProposal({ student: fresh, classData: projectClass, form: { ...form, projectTopic: 7 } }).ok).toBe(false);
  });
});

describe('link patch', () => {
  it('writes only the links that were filled or explicitly cleared', () => {
    const plan = planLinkPatch({
      classData: openFinalClass,
      form: { links: { github: '', canva: 'canva.com/design/abc' }, confirmClear: ['other'] },
    });
    expect(plan.patch).toEqual({
      projectCanvaUrl: 'https://canva.com/design/abc',
      projectOtherUrl: '',
    });
  });

  it('refuses an empty save, unknown keys and closed classes', () => {
    expect(planLinkPatch({ classData: openFinalClass, form: { links: { github: '' } } }).code).toBe('NO_CHANGES');
    expect(planLinkPatch({ classData: openFinalClass, form: { links: { website: 'https://a.b' } } }).ok).toBe(false);
    expect(planLinkPatch({ classData: { ...openFinalClass, status: 'completed' }, form: { links: { other: 'https://a.b' } } }).code)
      .toBe('CLASS_CLOSED');
  });
});

describe('lesson opened scope', () => {
  const lessons = lessonRowsFromProgram({
    lessons: [
      { id: 'a', sessionNumber: 1 },
      { sessionNumber: 2 },
      { id: 'c', sessionNumber: 3, archived: true },
      { id: 'd', sessionNumber: 6 },
    ],
  });
  const learningClass = { ...openFinalClass, curriculumPhase: 'learning', curriculumCurrentSession: 4 };

  it('derives the embedded lesson ids the same way as the client', () => {
    expect(lessons.map((row) => row.id)).toEqual(['a', 'lesson-2', 'c', 'd']);
  });

  it('records an opened lesson with the server session number and caps the list', () => {
    const student = { ...approved, openedLessonIds: Array.from({ length: 200 }, (_, i) => `old-${i}`) };
    const plan = planLessonOpened({ student, classData: learningClass, lessons, lessonId: 'lesson-2' });
    expect(plan.patch.lastOpenedSessionNumber).toBe(2);
    expect(plan.patch.openedLessonIds).toHaveLength(200);
    expect(plan.patch.openedLessonIds.at(-1)).toBe('lesson-2');
  });

  it('rejects archived, locked, unknown lessons and closed classes', () => {
    expect(planLessonOpened({ student: approved, classData: learningClass, lessons, lessonId: 'c' }).code).toBe('LESSON_NOT_FOUND');
    expect(planLessonOpened({ student: approved, classData: learningClass, lessons, lessonId: 'd' }).code).toBe('LESSON_LOCKED');
    expect(planLessonOpened({ student: approved, classData: learningClass, lessons, lessonId: 'zz' }).code).toBe('LESSON_NOT_FOUND');
    expect(planLessonOpened({ student: approved, classData: { ...learningClass, status: 'archived' }, lessons, lessonId: 'a' }).code)
      .toBe('CLASS_CLOSED');
  });
});
