// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';

const gate = vi.hoisted(() => ({ postStudentAction: vi.fn() }));
vi.mock('./studentGate.service.js', () => gate);
vi.mock('../config/activeFirestore.js', () => ({ appDb: () => ({}) }));
vi.mock('firebase/firestore', () => ({
  collection: vi.fn(), deleteField: vi.fn(), doc: vi.fn(), documentId: vi.fn(), getDoc: vi.fn(),
  getDocs: vi.fn(), limit: vi.fn(), onSnapshot: vi.fn(), orderBy: vi.fn(), query: vi.fn(),
  serverTimestamp: vi.fn(), where: vi.fn(), writeBatch: vi.fn(),
}));

const { reportOperationId, submitProgressReport } = await import('./reports.service.js');
const { readReceipts } = await import('../lib/studentDeviceReceipts.js');

const student = { id: 's1', fullName: 'An' };
const classDoc = { classCode: 'FINAL-1' };
const form = {
  lessonKey: 'L03',
  progressPercent: 50,
  stage: 'Xây dựng sản phẩm',
  status: 'Đang làm',
  doneToday: '- a\n- b\n- c dài hơn mười ký tự',
  nextGoal: '- a\n- b\n- c dài hơn mười ký tự',
  difficulties: '',
  projectGithubUrl: '',
  projectCanvaUrl: '',
  projectSlidesUrl: '',
  projectOtherUrl: '',
};

beforeEach(() => {
  gate.postStudentAction.mockReset();
  localStorage.clear();
});

describe('report operation ids', () => {
  it('reuses the id for the same draft and changes it when the draft changes', () => {
    const first = reportOperationId('k', 'draft-a');
    expect(reportOperationId('k', 'draft-a')).toBe(first);
    expect(reportOperationId('k', 'draft-b')).not.toBe(first);
    expect(first).toMatch(/^[A-Za-z0-9_-]{8,80}$/);
  });

  it('retries a failed send with the same operation id, then starts fresh after success', async () => {
    gate.postStudentAction
      .mockRejectedValueOnce(Object.assign(new Error('mất mạng'), { code: 'NETWORK' }))
      .mockResolvedValueOnce({ replay: true, receipt: { kind: 'report', at: '2026-12-12T01:00:00.000Z', lessonKey: 'L03' } })
      .mockResolvedValueOnce({ replay: false, receipt: { kind: 'report', at: '2026-12-12T01:05:00.000Z', lessonKey: 'L03' } });
    await expect(submitProgressReport({ student, classDoc, form })).rejects.toThrow('mất mạng');
    const retry = await submitProgressReport({ student, classDoc, form });
    expect(retry.replay).toBe(true);
    const [firstCall, retryCall] = gate.postStudentAction.mock.calls.map(([body]) => body.operationId);
    expect(retryCall).toBe(firstCall);
    await submitProgressReport({ student, classDoc, form });
    expect(gate.postStudentAction.mock.calls[2][0].operationId).not.toBe(firstCall);
  });

  it('drops the id after a conflict so the next send is a new report', async () => {
    gate.postStudentAction
      .mockRejectedValueOnce(Object.assign(new Error('xung đột'), { code: 'OPERATION_CONFLICT' }))
      .mockResolvedValueOnce({ receipt: { kind: 'report', at: '2026-12-12T01:00:00.000Z', lessonKey: 'L03' } });
    await expect(submitProgressReport({ student, classDoc, form })).rejects.toThrow('xung đột');
    await submitProgressReport({ student, classDoc, form });
    const ids = gate.postStudentAction.mock.calls.map(([body]) => body.operationId);
    expect(ids[1]).not.toBe(ids[0]);
  });

  it('keeps only a small receipt on the device', async () => {
    gate.postStudentAction.mockResolvedValueOnce({
      receipt: { kind: 'report', at: '2026-12-12T01:00:00.000Z', lessonKey: 'L03', summary: 'ok' },
    });
    await submitProgressReport({ student, classDoc, form: { ...form, projectGithubUrl: 'https://github.com/a/b' } });
    const [receipt] = readReceipts('FINAL-1', 's1');
    expect(receipt).toMatchObject({ kind: 'report', lessonKey: 'L03', progressPercent: 50, status: 'Đang làm' });
    expect(JSON.stringify(receipt)).not.toContain('github');
    expect(JSON.stringify(receipt)).not.toContain('mười ký tự');
  });
});
