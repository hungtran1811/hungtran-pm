import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = vi.hoisted(() => ({ students: {}, reports: {}, classes: {}, writes: [], failUpdate: false, failTransaction: false }));

vi.mock('../functions/_lib/appCheck.js', () => ({ requireAppCheck: vi.fn(async () => ({ ok: true })) }));
vi.mock('../functions/_lib/functionLog.js', () => ({ logFunctionError: vi.fn() }));
vi.mock('../functions/_lib/firebaseAdmin.js', () => {
  const ref = (col, id) => ({
    col,
    id,
    get: async () => ({ id, exists: Boolean(store[col][id]), data: () => store[col][id] }),
    update: async (patch) => {
      if (store.failUpdate) throw new Error('DEADLINE_EXCEEDED');
      store.writes.push({ col, id, patch });
      store[col][id] = { ...store[col][id], ...patch };
    },
  });
  return {
    getAdminDb: () => ({
      collection: (col) => ({ doc: (id) => ref(col, id) }),
      runTransaction: async (fn) => {
        if (store.failTransaction) throw new Error('ABORTED');
        return fn({
          get: (target) => target.get(),
          set: (target, data) => {
            store.writes.push({ col: target.col, id: target.id, patch: data });
            store[target.col][target.id] = data;
          },
          update: (target, patch) => {
            store.writes.push({ col: target.col, id: target.id, patch });
            store[target.col][target.id] = { ...store[target.col][target.id], ...patch };
          },
        });
      },
    }),
  };
});
vi.mock('../functions/_lib/classRoster.js', () => ({
  loadVisibleClass: vi.fn(async (_db, raw) => {
    const data = store.classes[String(raw || '').trim()];
    if (!data) return { ok: false, status: 404, error: 'Không tìm thấy lớp.' };
    return { ok: true, id: data.classCode, data, classCode: data.classCode };
  }),
}));
vi.mock('../functions/_lib/submissionValidate.js', () => ({
  loadActiveStudent: vi.fn(async (_db, id) => (store.students[id] ? { id, ...store.students[id] } : null)),
  studentBelongsToClass: (student, classCode) => student.classId === classCode,
}));

import { handler } from '../functions/student-action.js';

function expectWriteError(res) {
  expect(res.statusCode).toBe(500);
  expect(JSON.parse(res.body)).toEqual({ error: 'Không lưu được thao tác.' });
}

const STATES = {
  approved: { projectNameStatus: 'approved', projectName: 'TenDaDuyet', projectNameSubmission: 'TenDaDuyet' },
  pending: { projectNameStatus: 'pending', projectNameSubmission: 'TenDangCho' },
  rejected: { projectNameStatus: 'rejected', projectNameSubmission: 'TenBiLoai', projectNameReviewNote: 'LyDoRieng' },
  legacy: { projectName: 'Legacy app' },
  none: {},
};

const PROPOSAL = {
  projectName: 'Website thư viện',
  projectTopic: 'Quản lý sách',
  projectProblemSolution: 'Lớp khó tìm sách, web giúp tra nhanh.',
  projectPlannedFeatures: 'Tìm sách, mượn sách, trả sách.',
};

function call(body) {
  return handler({
    httpMethod: 'POST',
    headers: { 'x-nf-client-connection-ip': `10.1.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` },
    body: JSON.stringify(body),
  });
}

const REPORT_FORM = { lessonKey: 'L13', progressPercent: 40, stage: 'Xây dựng sản phẩm', status: 'Đang làm', doneToday: 'Làm xong trang chủ', nextGoal: 'Làm trang đăng nhập' };

beforeEach(() => {
  process.env.STUDENT_ACTION_MIN_RESPONSE_MS = '0';
  store.writes = [];
  store.failUpdate = false;
  store.failTransaction = false;
  store.reports = {};
  store.classes = {
    WEB1: { classCode: 'WEB1', status: 'active', hidden: false, finalMode: 'project', curriculumPhase: 'final' },
    LEARN: { classCode: 'LEARN', status: 'active', hidden: false, finalMode: 'project', curriculumPhase: 'learning' },
  };
  store.students = Object.fromEntries(Object.entries(STATES).map(([id, state]) => [
    id,
    { fullName: `Hoc Sinh ${id}`, classId: 'WEB1', active: true, currentProgressPercent: 10, ...state },
  ]));
  store.students.learner = { fullName: 'Hoc Sinh learner', classId: 'LEARN', active: true, currentProgressPercent: 10 };
});

describe('student-action proposal and report writes', () => {
  it('stores a proposal only in the final project phase', async () => {
    const blocked = await call({
      action: 'submit-proposal',
      classCode: 'LEARN',
      studentId: 'learner',
      studentName: 'Hoc Sinh learner',
      form: PROPOSAL,
    });
    expect(blocked.statusCode).toBe(403);
    expect(JSON.parse(blocked.body).error).toContain('giai đoạn làm sản phẩm');
    expect(store.students.learner.projectNameStatus).toBeUndefined();

    const res = await call({
      action: 'submit-proposal',
      classCode: 'WEB1',
      studentId: 'none',
      studentName: 'Hoc Sinh none',
      form: PROPOSAL,
    });
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body).message).toBe('Đã gửi đề xuất dự án.');
    expect(store.students.none.projectNameStatus).toBe('pending');
  });

  it('never overwrites an approved, legacy, or pending proposal', async () => {
    for (const id of ['approved', 'legacy', 'pending']) {
      const before = { ...store.students[id] };
      const res = await call({ action: 'submit-proposal', classCode: 'WEB1', studentId: id, studentName: `Hoc Sinh ${id}`, form: PROPOSAL });
      expect(res.statusCode).toBe(409);
      expect(store.students[id]).toEqual(before);
    }
    expect(store.writes.filter((row) => ['approved', 'legacy', 'pending'].includes(row.id))).toEqual([]);
  });

  it('stores the proposal for rejected and new students', async () => {
    for (const id of ['rejected', 'none']) {
      await call({ action: 'submit-proposal', classCode: 'WEB1', studentId: id, studentName: `Hoc Sinh ${id}`, form: PROPOSAL });
      expect(store.students[id].projectNameStatus).toBe('pending');
      expect(store.students[id].projectNameSubmission).toBe('Website thư viện');
      expect(store.students[id].projectNameReviewNote).toBe('');
    }
  });

  it('returns the same validation error whatever the proposal state', async () => {
    const answers = new Set();
    for (const id of Object.keys(STATES)) {
      const res = await call({
        action: 'submit-proposal',
        classCode: 'WEB1',
        studentId: id,
        studentName: `Hoc Sinh ${id}`,
        form: { ...PROPOSAL, projectName: 'x' },
      });
      expect(res.statusCode).toBe(400);
      answers.add(res.body);
    }
    expect(answers.size).toBe(1);
  });

  it('stores a report only for an approved project name and rejects the others clearly', async () => {
    for (const id of Object.keys(STATES)) {
      const res = await call({
        action: 'submit-report',
        classCode: 'WEB1',
        studentId: id,
        studentName: `Hoc Sinh ${id}`,
        operationId: `op-${id}-12345`,
        form: REPORT_FORM,
      });
      if (id === 'approved') {
        expect(res.statusCode).toBe(200);
        expect(JSON.parse(res.body).message).toBe('Đã gửi báo cáo.');
      } else {
        expect(res.statusCode).toBe(403);
        expect(JSON.parse(res.body).error).toContain('chưa được duyệt');
      }
    }
    expect(Object.values(store.reports).map((row) => row.studentId)).toEqual(['approved']);
    expect(store.writes.filter((row) => row.col === 'students').map((row) => row.id)).toEqual(['approved']);
  });

  it('keeps the first stored report when the same operation is reused', async () => {
    const send = (form) => call({
      action: 'submit-report',
      classCode: 'WEB1',
      studentId: 'approved',
      studentName: 'Hoc Sinh approved',
      operationId: 'op-reused-12345',
      form,
    });
    expect((await send(REPORT_FORM)).statusCode).toBe(200);
    expect((await send({ ...REPORT_FORM, doneToday: 'Nội dung khác hẳn lần đầu' })).statusCode).toBe(200);
    const stored = Object.values(store.reports);
    expect(stored).toHaveLength(1);
    expect(stored[0].doneToday).toBe(REPORT_FORM.doneToday);
  });
});

describe('student-action reports a failed write as an error', () => {
  it('W1: answers 500 and stores nothing when the proposal update fails', async () => {
    store.failUpdate = true;
    for (const id of ['rejected', 'none']) {
      const before = { ...store.students[id] };
      const res = await call({ action: 'submit-proposal', classCode: 'WEB1', studentId: id, studentName: `Hoc Sinh ${id}`, form: PROPOSAL });
      expectWriteError(res);
      expect(store.students[id]).toEqual(before);
    }
    expect(store.writes).toEqual([]);
  });

  it('W2: answers 500 and stores no report or student snapshot when the transaction fails', async () => {
    store.failTransaction = true;
    const before = JSON.parse(JSON.stringify(store.students));
    const res = await call({
      action: 'submit-report',
      classCode: 'WEB1',
      studentId: 'approved',
      studentName: 'Hoc Sinh approved',
      operationId: 'op-fail-approved-1',
      form: REPORT_FORM,
    });
    expectWriteError(res);
    expect(store.reports).toEqual({});
    expect(store.students).toEqual(before);
    expect(store.writes).toEqual([]);
  });
});
