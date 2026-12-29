import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeFirestore, postEvent } from '../functions/_lib/fakeFirestore.testutil.js';

let db;
vi.mock('../functions/_lib/firebaseAdmin.js', () => ({ getAdminDb: () => db }));

const { handler } = await import('../functions/student-action.js');
const { resetRateLimits } = await import('../functions/_lib/rateLimit.js');
const { clearProgramLessonCache } = await import('../functions/_lib/studentCommands.js');

function seed() {
  return {
    'classes/FINAL-1': {
      classCode: 'FINAL-1',
      className: 'Final',
      status: 'active',
      hidden: false,
      curriculumPhase: 'final',
      finalMode: 'project',
      curriculumCurrentSession: 4,
      curriculumProgramId: 'web',
    },
    'classes/HIDDEN-1': { classCode: 'HIDDEN-1', status: 'active', hidden: true, curriculumPhase: 'final' },
    'curriculumPrograms/web': {
      active: true,
      lessonsStorage: 'subcollection',
      lessonIndex: [
        { id: 'l1', sessionNumber: 1 },
        { id: 'l2', sessionNumber: 2 },
        { id: 'l9', sessionNumber: 9 },
      ],
    },
    'students/s1': {
      fullName: 'An Nguyen',
      classId: 'FINAL-1',
      classCode: 'FINAL-1',
      active: true,
      projectName: 'Web bán sách',
      projectNameStatus: 'approved',
      currentProgressPercent: 20,
      progressStalledCount: 0,
      projectGithubUrl: 'https://github.com/an/books',
      projectCanvaUrl: '',
      projectSlidesUrl: '',
      projectOtherUrl: '',
      lastReportedAt: null,
      openedLessonIds: [],
    },
    'students/s2': {
      fullName: 'Binh Tran',
      classId: 'FINAL-1',
      active: true,
      projectName: '',
      projectNameStatus: 'rejected',
      projectNameReviewNote: 'Tên chưa rõ',
    },
    'students/gone': { fullName: 'Cu Le', classId: 'FINAL-1', active: false },
  };
}

function reportBody(overrides = {}) {
  return {
    action: 'submit-report',
    operationId: 'op-retry-0001',
    classCode: 'FINAL-1',
    studentId: 's1',
    studentName: 'An Nguyen',
    form: {
      lessonKey: 'L03',
      progressPercent: 55,
      stage: 'Xây dựng sản phẩm',
      status: 'Đang làm',
      doneToday: '- Làm trang chủ\n- Làm giỏ hàng\n- Sửa lỗi',
      nextGoal: '- Thanh toán\n- Kiểm thử\n- Trang quản trị',
      difficulties: '',
      github: '',
      canva: '',
      slides: '',
      other: '',
    },
    ...overrides,
  };
}

async function call(body, ip) {
  const res = await handler(postEvent(body, ip));
  return { status: res.statusCode, headers: res.headers, body: JSON.parse(res.body) };
}

beforeEach(() => {
  db = createFakeFirestore(seed());
  resetRateLimits();
  clearProgramLessonCache();
});

describe('student-action report idempotency', () => {
  it('creates one report when the same operation arrives twice at once', async () => {
    const [first, second] = await Promise.all([call(reportBody()), call(reportBody())]);
    expect([first.status, second.status]).toEqual([200, 200]);
    expect([first.body.replay, second.body.replay].sort()).toEqual([false, true]);
    expect(db.paths('reports/')).toHaveLength(1);
    const student = db.data('students/s1');
    expect(student.latestReportId).toBe('op_s1_op-retry-0001');
    expect(student.currentProgressPercent).toBe(55);
  });

  it('answers a retry after a lost response without a second report', async () => {
    expect((await call(reportBody())).status).toBe(200);
    const reportedAt = db.data('students/s1').lastReportedAt;
    const retry = await call(reportBody());
    expect(retry.status).toBe(200);
    expect(retry.body.replay).toBe(true);
    expect(db.paths('reports/')).toHaveLength(1);
    expect(db.data('students/s1').lastReportedAt).toEqual(reportedAt);
  });

  it('rejects the same operation id with changed content', async () => {
    await call(reportBody());
    const changed = await call(reportBody({ form: { ...reportBody().form, progressPercent: 90 } }));
    expect(changed.status).toBe(409);
    expect(changed.body.code).toBe('OPERATION_CONFLICT');
    expect(db.paths('reports/')).toHaveLength(1);
  });

  it('keeps the 20 second gap for a new operation and sends Retry-After', async () => {
    await call(reportBody());
    const next = await call(reportBody({ operationId: 'op-retry-0002' }));
    expect(next.status).toBe(429);
    expect(next.body.code).toBe('RATE_LIMITED');
    expect(Number(next.headers['Retry-After'])).toBeGreaterThan(0);
  });

  it('keeps the stored GitHub link when the report leaves it blank', async () => {
    await call(reportBody({ form: { ...reportBody().form, canva: 'https://www.canva.com/design/x' } }));
    const student = db.data('students/s1');
    expect(student.projectGithubUrl).toBe('https://github.com/an/books');
    expect(student.projectCanvaUrl).toBe('https://www.canva.com/design/x');
  });
});

describe('student-action scope and validation', () => {
  it('denies hidden classes, inactive students and a name that is not on the roster', async () => {
    const hidden = await call(reportBody({ classCode: 'HIDDEN-1' }));
    expect(hidden.status).toBe(403);
    const gone = await call(reportBody({ studentId: 'gone', studentName: 'Cu Le' }));
    expect(gone.body.code).toBe('STUDENT_NOT_FOUND');
    const wrongName = await call(reportBody({ studentName: 'Binh Tran' }));
    expect(wrongName.body.code).toBe('STUDENT_NOT_FOUND');
    expect(db.paths('reports/')).toHaveLength(0);
  });

  it('rejects unknown fields and oversized bodies before touching data', async () => {
    const extra = await call({ ...reportBody(), isAdmin: true });
    expect(extra.status).toBe(400);
    const huge = await call(reportBody({ form: { ...reportBody().form, doneToday: 'x'.repeat(70_000) } }));
    expect(huge.status).toBe(413);
    expect(db.stats.writes).toBe(0);
  });

  it('keeps both fields when two tabs save different links at the same time', async () => {
    const base = { action: 'update-links', classCode: 'FINAL-1', studentId: 's1', studentName: 'An Nguyen' };
    await Promise.all([
      call({ ...base, form: { links: { canva: 'https://www.canva.com/design/a', github: '' } } }),
      call({ ...base, form: { links: { other: 'https://demo.example.com', github: '' } } }),
    ]);
    const student = db.data('students/s1');
    expect(student.projectCanvaUrl).toBe('https://www.canva.com/design/a');
    expect(student.projectOtherUrl).toBe('https://demo.example.com/');
    expect(student.projectGithubUrl).toBe('https://github.com/an/books');
  });

  it('accepts a resubmitted proposal after rejection and refuses one after approval', async () => {
    const form = {
      projectName: 'App đổi sách',
      projectTopic: 'Đổi sách cũ',
      projectProblemSolution: 'Học sinh cần chỗ đổi sách cũ',
      projectPlannedFeatures: 'Đăng sách, tìm sách, nhắn tin',
    };
    const ok = await call({ action: 'submit-proposal', classCode: 'FINAL-1', studentId: 's2', studentName: 'Binh Tran', form });
    expect(ok.status).toBe(200);
    expect(db.data('students/s2')).toMatchObject({ projectNameStatus: 'pending', projectNameReviewNote: '' });
    const again = await call({ action: 'submit-proposal', classCode: 'FINAL-1', studentId: 's2', studentName: 'Binh Tran', form });
    expect(again.status).toBe(409);
    const approvedStudent = await call({ action: 'submit-proposal', classCode: 'FINAL-1', studentId: 's1', studentName: 'An Nguyen', form });
    expect(approvedStudent.body.code).toBe('PROPOSAL_APPROVED');
    expect(db.data('students/s1').projectNameStatus).toBe('approved');
  });

  it('records only lessons that belong to the class program and are opened', async () => {
    const base = { action: 'record-lesson', classCode: 'FINAL-1', studentId: 's1', studentName: 'An Nguyen' };
    expect((await call({ ...base, form: { lessonId: 'l2' } })).status).toBe(200);
    expect(db.data('students/s1')).toMatchObject({ lastOpenedLessonId: 'l2', lastOpenedSessionNumber: 2 });
    expect((await call({ ...base, form: { lessonId: 'l9' } })).body.code).toBe('LESSON_LOCKED');
    expect((await call({ ...base, form: { lessonId: 'other-program' } })).body.code).toBe('LESSON_NOT_FOUND');
  });

  it('limits one student per action and tells the client when to retry', async () => {
    const base = { action: 'record-lesson', classCode: 'FINAL-1', studentId: 's1', studentName: 'An Nguyen' };
    let last;
    for (let i = 0; i < 41; i += 1) last = await call({ ...base, form: { lessonId: 'l1' } });
    expect(last.status).toBe(429);
    expect(Number(last.headers['Retry-After'])).toBeGreaterThan(0);
  });
});
