import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../services/classes.service.js', () => ({
  listClasses: vi.fn(),
  isOperationalClassStatus: (status) => status === 'active' || status === 'completed',
}));

vi.mock('../services/students.service.js', () => ({
  listStudentsByClassCodes: vi.fn(),
}));

const { listClasses } = await import('../services/classes.service.js');
const { listStudentsByClassCodes } = await import('../services/students.service.js');
const { fetchAdminBaseData, invalidateAdminDataCache } = await import('./adminDataCache.js');

const activeClass = { classCode: 'WEB', status: 'active' };

beforeEach(() => {
  invalidateAdminDataCache();
  listClasses.mockReset();
  listStudentsByClassCodes.mockReset();
  listClasses.mockResolvedValue([activeClass]);
  listStudentsByClassCodes.mockImplementation(async (_codes, { activeOnly }) => (
    activeOnly ? [{ id: 'active' }] : [{ id: 'active' }, { id: 'inactive' }]
  ));
});

describe('fetchAdminBaseData', () => {
  it('keeps active-only and all-student results apart', async () => {
    const active = await fetchAdminBaseData({ activeStudentsOnly: true });
    const all = await fetchAdminBaseData({ activeStudentsOnly: false });
    expect(active.students.map((student) => student.id)).toEqual(['active']);
    expect(all.students.map((student) => student.id)).toEqual(['active', 'inactive']);
    expect(listStudentsByClassCodes).toHaveBeenCalledTimes(2);
  });

  it('shares one in-flight request for the same key', async () => {
    let release;
    listClasses.mockReturnValue(new Promise((resolve) => {
      release = () => resolve([activeClass]);
    }));
    const first = fetchAdminBaseData();
    const second = fetchAdminBaseData();
    release();
    const [left, right] = await Promise.all([first, second]);
    expect(left).toBe(right);
    expect(listClasses).toHaveBeenCalledTimes(1);
  });

  it('does not keep a failed read', async () => {
    listClasses.mockRejectedValueOnce(new Error('offline'));
    await expect(fetchAdminBaseData()).rejects.toThrow('offline');
    listClasses.mockResolvedValue([activeClass]);
    const fresh = await fetchAdminBaseData();
    expect(fresh.classes).toEqual([activeClass]);
    expect(listClasses).toHaveBeenCalledTimes(2);
  });

  it('drops cached rows after logout invalidation', async () => {
    await fetchAdminBaseData();
    invalidateAdminDataCache();
    await fetchAdminBaseData();
    expect(listClasses).toHaveBeenCalledTimes(2);
  });

  it('does not store a result that finishes after invalidation', async () => {
    const gate = deferred();
    listClasses.mockReturnValue(gate.promise);
    const pending = fetchAdminBaseData();
    invalidateAdminDataCache();
    gate.resolve([activeClass]);
    await pending;
    await fetchAdminBaseData();
    expect(listClasses).toHaveBeenCalledTimes(2);
  });

  it('does not store a result that finishes after logout invalidation', async () => {
    const gate = deferred();
    listClasses.mockReturnValue(gate.promise);
    const pending = fetchAdminBaseData();
    invalidateAdminDataCache();
    gate.resolve([activeClass]);
    await pending;
    const callsAfterLogout = listClasses.mock.calls.length;
    await fetchAdminBaseData();
    expect(listClasses.mock.calls.length).toBe(callsAfterLogout + 1);
  });

  it('keeps the newer force refresh when an older request finishes last', async () => {
    const older = deferred();
    const newer = deferred();
    listClasses
      .mockReturnValueOnce(older.promise)
      .mockReturnValueOnce(newer.promise);
    const first = fetchAdminBaseData();
    const second = fetchAdminBaseData({ force: true });
    newer.resolve([{ classCode: 'NEW', status: 'active' }]);
    await second;
    older.resolve([{ classCode: 'OLD', status: 'active' }]);
    const late = await first;
    expect(late.discarded).toBe(true);
    expect(late.classes[0].classCode).toBe('OLD');
    const cached = await fetchAdminBaseData();
    expect(cached.discarded).toBe(false);
    expect(cached.classes[0].classCode).toBe('NEW');
    expect(listClasses).toHaveBeenCalledTimes(2);
  });

  it('uses the later result when requests finish out of order', async () => {
    const older = deferred();
    const newer = deferred();
    listClasses
      .mockReturnValueOnce(older.promise)
      .mockReturnValueOnce(newer.promise);
    const first = fetchAdminBaseData();
    const second = fetchAdminBaseData({ force: true });
    older.resolve([{ classCode: 'OLD', status: 'active' }]);
    newer.resolve([{ classCode: 'NEW', status: 'active' }]);
    await first;
    await second;
    const cached = await fetchAdminBaseData();
    expect(cached.classes[0].classCode).toBe('NEW');
    expect(listClasses).toHaveBeenCalledTimes(2);
  });

  it('retries after a failed read without keeping the error', async () => {
    const failed = deferred();
    listClasses
      .mockReturnValueOnce(failed.promise)
      .mockResolvedValueOnce([{ classCode: 'RETRY', status: 'active' }]);
    const first = fetchAdminBaseData();
    const retry = fetchAdminBaseData({ force: true });
    failed.reject(new Error('offline'));
    await expect(first).rejects.toThrow('offline');
    await expect(retry).resolves.toMatchObject({
      classes: [{ classCode: 'RETRY', status: 'active' }],
    });
    const cached = await fetchAdminBaseData();
    expect(cached.classes[0].classCode).toBe('RETRY');
    expect(listClasses).toHaveBeenCalledTimes(2);
  });

  it('keeps active and all caches distinct while both requests are in flight', async () => {
    const activeGate = deferred();
    const allGate = deferred();
    listClasses
      .mockReturnValueOnce(activeGate.promise)
      .mockReturnValueOnce(allGate.promise);
    const activeReq = fetchAdminBaseData({ activeStudentsOnly: true });
    const allReq = fetchAdminBaseData({ activeStudentsOnly: false });
    allGate.resolve([activeClass]);
    activeGate.resolve([activeClass]);
    const [active, all] = await Promise.all([activeReq, allReq]);
    expect(active.students.map((student) => student.id)).toEqual(['active']);
    expect(all.students.map((student) => student.id)).toEqual(['active', 'inactive']);
    const cachedActive = await fetchAdminBaseData({ activeStudentsOnly: true });
    const cachedAll = await fetchAdminBaseData({ activeStudentsOnly: false });
    expect(cachedActive.students.map((student) => student.id)).toEqual(['active']);
    expect(cachedAll.students.map((student) => student.id)).toEqual(['active', 'inactive']);
    expect(listClasses).toHaveBeenCalledTimes(2);
  });
});

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}
