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
import { STUDENT_REQUEST_RECEIVED } from '../../src/lib/studentPortalDto.js';

// Nothing in a proposal or report answer may claim or hint that data was stored.
const STORED_CLAIMS = ['saved', 'persisted', 'createdId', 'reportId', 'receipt', 'replay', 'success', 'Đã gửi', 'Đã lưu', 'thành công'];

function expectNeutral(res) {
  expect(res.statusCode).toBe(200);
  expect(JSON.parse(res.body)).toEqual({ message: STUDENT_REQUEST_RECEIVED });
  for (const word of STORED_CLAIMS) expect(res.body).not.toContain(word);
}

// A failed write is an error, never the neutral answer of an accepted request.
function expectWriteError(res) {
  expect(res.statusCode).toBe(500);
  expect(JSON.parse(res.body)).toEqual({ error: 'Không lưu được thao tác.' });
  expect(res.body).not.toContain(STUDENT_REQUEST_RECEIVED);
  for (const word of [...STORED_CLAIMS, 'message']) expect(res.body).not.toContain(word);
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

function normalized(res) {
  const body = JSON.parse(res.body);
  if (body.receipt?.at) body.receipt.at = '';
  return JSON.stringify({ status: res.statusCode, body });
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
      expectNeutral(res);
      answers.add(normalized(res));
    }
    expect(answers.size).toBe(1);
    expect([...answers][0]).toContain('"status":200');
  });

  it('never overwrites an approved, legacy, or pending proposal', async () => {
    for (const id of ['approved', 'legacy', 'pending']) {
      const before = { ...store.students[id] };
      await call({ action: 'submit-proposal', classCode: 'WEB1', studentId: id, studentName: `Hoc Sinh ${id}`, form: PROPOSAL });
      expect(store.students[id]).toEqual(before);
    }
    expect(store.writes.filter((row) => ['approved', 'legacy', 'pending'].includes(row.id))).toEqual([]);
  });

  it('stores the proposal only for rejected and new students, as on main', async () => {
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

  it('answers submit-report identically but stores it only for an approved project name', async () => {
    const answers = new Set();
    for (const id of Object.keys(STATES)) {
      const res = await call({
        action: 'submit-report',
        classCode: 'WEB1',
        studentId: id,
        studentName: `Hoc Sinh ${id}`,
        operationId: `op-${id}-12345`,
        form: REPORT_FORM,
      });
      for (const word of ['approved', 'pending', 'duyệt', 'TenDaDuyet']) expect(res.body).not.toContain(word);
      expectNeutral(res);
      answers.add(normalized(res));
    }
    expect(answers.size).toBe(1);
    expect([...answers][0]).toContain('"status":200');
    expect(Object.values(store.reports).map((row) => row.studentId)).toEqual(['approved']);
    expect(store.writes.filter((row) => row.col === 'students').map((row) => row.id)).toEqual(['approved']);
  });

  it('answers a reused report operation like a first one, even with different content', async () => {
    const send = (id, form) => call({
      action: 'submit-report', classCode: 'WEB1', studentId: id, studentName: `Hoc Sinh ${id}`, operationId: 'op-reused-12345', form,
    });
    const answers = new Set();
    for (const id of ['approved', 'none']) {
      for (const form of [REPORT_FORM, REPORT_FORM, { ...REPORT_FORM, doneToday: 'Nội dung khác hẳn lần đầu' }]) {
        const res = await send(id, form);
        expectNeutral(res);
        answers.add(normalized(res));
      }
    }
    expect(answers.size).toBe(1);
    const stored = Object.values(store.reports);
    expect(stored).toHaveLength(1);
    expect(stored[0].doneToday).toBe(REPORT_FORM.doneToday);
  });

  it('pads proposal and report answers to the same floor whether or not anything is written', async () => {
    process.env.STUDENT_ACTION_MIN_RESPONSE_MS = '60';
    const timed = async (body) => {
      const started = Date.now();
      await call(body);
      return Date.now() - started;
    };
    const durations = [
      await timed({ action: 'submit-proposal', classCode: 'WEB1', studentId: 'pending', studentName: 'Hoc Sinh pending', form: PROPOSAL }),
      await timed({ action: 'submit-proposal', classCode: 'WEB1', studentId: 'none', studentName: 'Hoc Sinh none', form: PROPOSAL }),
      await timed({ action: 'submit-report', classCode: 'WEB1', studentId: 'none', studentName: 'Hoc Sinh none', operationId: 'op-pad-none-1', form: REPORT_FORM }),
      await timed({ action: 'submit-report', classCode: 'WEB1', studentId: 'approved', studentName: 'Hoc Sinh approved', operationId: 'op-pad-ok-1', form: REPORT_FORM }),
    ];
    for (const ms of durations) expect(ms).toBeGreaterThanOrEqual(55);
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
    for (const id of ['approved', 'none']) {
      const res = await call({
        action: 'submit-report', classCode: 'WEB1', studentId: id, studentName: `Hoc Sinh ${id}`, operationId: `op-fail-${id}-1`, form: REPORT_FORM,
      });
      expectWriteError(res);
    }
    expect(store.reports).toEqual({});
    expect(store.students).toEqual(before);
    expect(store.writes).toEqual([]);
  });

  it('pads the 500 answers to the same floor as accepted requests', async () => {
    process.env.STUDENT_ACTION_MIN_RESPONSE_MS = '60';
    store.failUpdate = true;
    store.failTransaction = true;
    const timed = async (body) => {
      const started = Date.now();
      const res = await call(body);
      expect(res.statusCode).toBe(500);
      return Date.now() - started;
    };
    const durations = [
      await timed({ action: 'submit-proposal', classCode: 'WEB1', studentId: 'none', studentName: 'Hoc Sinh none', form: PROPOSAL }),
      await timed({ action: 'submit-report', classCode: 'WEB1', studentId: 'approved', studentName: 'Hoc Sinh approved', operationId: 'op-fail-pad-1', form: REPORT_FORM }),
    ];
    for (const ms of durations) expect(ms).toBeGreaterThanOrEqual(55);
  });
});
