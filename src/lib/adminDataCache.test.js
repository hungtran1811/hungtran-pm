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
});
