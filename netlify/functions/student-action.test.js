import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = vi.hoisted(() => ({ students: {}, reports: {}, classes: {}, writes: [] }));

vi.mock('./_lib/appCheck.js', () => ({ requireAppCheck: vi.fn(async () => ({ ok: true })) }));
vi.mock('./_lib/firebaseAdmin.js', () => {
  const ref = (col, id) => ({
    col,
    id,
    get: async () => ({ id, exists: Boolean(store[col][id]), data: () => store[col][id] }),
    update: async (patch) => {
      store.writes.push({ col, id, patch });
      store[col][id] = { ...store[col][id], ...patch };
    },
  });
  return {
    getAdminDb: () => ({
      collection: (col) => ({ doc: (id) => ref(col, id) }),
      runTransaction: async (fn) => fn({
        get: (target) => target.get(),
        set: (target, data) => {
          store.writes.push({ col: target.col, id: target.id, patch: data });
          store[target.col][target.id] = data;
        },
        update: (target, patch) => {
          store.writes.push({ col: target.col, id: target.id, patch });
          store[target.col][target.id] = { ...store[target.col][target.id], ...patch };
        },
      }),
    }),
  };
});
vi.mock('./_lib/classRoster.js', () => ({
  loadVisibleClass: vi.fn(async (_db, raw) => {
    const data = store.classes[String(raw || '').trim()];
    if (!data) return { ok: false, status: 404, error: 'Không tìm thấy lớp.' };
    return { ok: true, id: data.classCode, data, classCode: data.classCode };
  }),
}));
vi.mock('./_lib/submissionValidate.js', () => ({
  loadActiveStudent: vi.fn(async (_db, id) => (store.students[id] ? { id, ...store.students[id] } : null)),
  studentBelongsToClass: (student, classCode) => student.classId === classCode,
}));

import { handler } from './student-action.js';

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

function normalized(res) {
  const body = JSON.parse(res.body);
  if (body.receipt?.at) body.receipt.at = '';
  return JSON.stringify({ status: res.statusCode, body });
}

beforeEach(() => {
  store.writes = [];
  store.reports = {};
  store.classes = {
    WEB1: { classCode: 'WEB1', status: 'active', hidden: false, finalMode: 'project', curriculumPhase: 'final' },
  };
  store.students = Object.fromEntries(Object.entries(STATES).map(([id, state]) => [
    id,
    { fullName: `Hoc Sinh ${id}`, classId: 'WEB1', active: true, currentProgressPercent: 10, ...state },
  ]));
});

describe('student-action does not reveal proposal state', () => {
  it('answers submit-proposal identically for every proposal state', async () => {
    const answers = new Set();
    for (const id of Object.keys(STATES)) {
      const res = await call({ action: 'submit-proposal', classCode: 'WEB1', studentId: id, studentName: `Hoc Sinh ${id}`, form: PROPOSAL });
      for (const word of ['approved', 'pending', 'rejected', 'duyệt', 'TenDaDuyet', 'TenDangCho', 'LyDoRieng', 'Legacy']) {
        expect(res.body).not.toContain(word);
      }
      answers.add(normalized(res));
    }
    expect(answers.size).toBe(1);
    expect([...answers][0]).toContain('"status":200');
  });

  it('never overwrites an approved or legacy project name', async () => {
    for (const id of ['approved', 'legacy']) {
      const before = { ...store.students[id] };
      await call({ action: 'submit-proposal', classCode: 'WEB1', studentId: id, studentName: `Hoc Sinh ${id}`, form: PROPOSAL });
      expect(store.students[id]).toEqual(before);
    }
    expect(store.writes.filter((row) => ['approved', 'legacy'].includes(row.id))).toEqual([]);
  });

  it('stores the proposal for pending, rejected, and new students', async () => {
    for (const id of ['pending', 'rejected', 'none']) {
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

  it('accepts submit-report identically for every proposal state', async () => {
    const answers = new Set();
    for (const id of Object.keys(STATES)) {
      const res = await call({
        action: 'submit-report',
        classCode: 'WEB1',
        studentId: id,
        studentName: `Hoc Sinh ${id}`,
        operationId: `op-${id}-12345`,
        form: { lessonKey: 'L13', progressPercent: 40, stage: 'Xây dựng sản phẩm', status: 'Đang làm', doneToday: 'Làm xong trang chủ', nextGoal: 'Làm trang đăng nhập' },
      });
      for (const word of ['approved', 'pending', 'duyệt', 'TenDaDuyet']) expect(res.body).not.toContain(word);
      answers.add(normalized(res));
    }
    expect(answers.size).toBe(1);
    expect([...answers][0]).toContain('"status":200');
    expect(Object.keys(store.reports)).toHaveLength(Object.keys(STATES).length);
  });
});
