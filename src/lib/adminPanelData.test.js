import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./adminDataCache.js', () => ({
  fetchAdminBaseData: vi.fn(),
  invalidateAdminDataCache: vi.fn(),
  peekAdminBaseData: vi.fn(),
}));

vi.mock('../services/curriculum.service.js', () => ({
  invalidateCurriculumProgramsCache: vi.fn(),
}));

vi.mock('../services/submissions.service.js', () => ({
  listLatestSubmissionsByClassLesson: vi.fn(),
}));

vi.mock('../services/reports.service.js', () => ({
  loadLatestReportsForStudents: vi.fn(async () => new Map([['s1', { id: 'r1' }]])),
}));

vi.mock('../services/classes.service.js', () => ({
  listClasses: vi.fn(),
}));

const { fetchAdminBaseData, peekAdminBaseData } = await import('./adminDataCache.js');
const { listLatestSubmissionsByClassLesson } = await import('../services/submissions.service.js');
const { loadLatestReportsForStudents } = await import('../services/reports.service.js');
const adminPanelData = await import('./adminPanelData.js');
const {
  invalidateAdminSnapshots,
  loadDashboardOpsSnapshot,
  loadAdminClasses,
  loadReportsPanelSnapshot,
  peekDashboardOpsSnapshot,
} = adminPanelData;

const oldClass = { classCode: 'OLD', status: 'active', curriculumCurrentSession: 1 };
const newClass = { classCode: 'NEW', status: 'active', curriculumCurrentSession: 1 };

beforeEach(() => {
  invalidateAdminSnapshots();
  fetchAdminBaseData.mockReset();
  peekAdminBaseData.mockReset();
  listLatestSubmissionsByClassLesson.mockReset();
  loadLatestReportsForStudents.mockClear();
  listLatestSubmissionsByClassLesson.mockResolvedValue([]);
});

describe('admin snapshot races', () => {
  it('keeps the later dashboard refresh when the older submission read finishes last', async () => {
    const slowBase = deferred();
    const fastBase = deferred();
    const slowSubs = deferred();
    const fastSubs = deferred();
    fetchAdminBaseData
      .mockReturnValueOnce(slowBase.promise)
      .mockReturnValueOnce(fastBase.promise);
    listLatestSubmissionsByClassLesson.mockImplementation((code) => (
      code === 'OLD' ? slowSubs.promise : fastSubs.promise
    ));

    const first = loadDashboardOpsSnapshot({ force: true });
    const second = loadDashboardOpsSnapshot({ force: true });
    fastBase.resolve({ classes: [newClass], students: [], discarded: false });
    fastSubs.resolve([{ id: 'new-file' }]);
    const newer = await second;
    slowBase.resolve({ classes: [oldClass], students: [], discarded: false });
    slowSubs.resolve([{ id: 'old-file' }]);
    const older = await first;

    expect(older.discarded).toBe(true);
    expect(newer.discarded).toBeFalsy();
    expect(newer.submissionsByClass.NEW).toEqual([{ id: 'new-file' }]);
    expect(newer.submissionsByClass.OLD).toBeUndefined();

    fetchAdminBaseData.mockResolvedValue({ classes: [newClass], students: [], discarded: false });
    const callsBeforeWarm = listLatestSubmissionsByClassLesson.mock.calls.length;
    const warm = await loadDashboardOpsSnapshot();
    expect(warm.fromCache).toBe(true);
    expect(warm.submissionsByClass.NEW).toEqual([{ id: 'new-file' }]);
    expect(listLatestSubmissionsByClassLesson.mock.calls.length).toBe(callsBeforeWarm);
  });

  it('does not cache dashboard rows that finish after invalidation', async () => {
    const gate = deferred();
    fetchAdminBaseData.mockReturnValue(gate.promise);
    const pending = loadDashboardOpsSnapshot({ force: true });
    invalidateAdminSnapshots();
    gate.resolve({ classes: [newClass], students: [{ id: 's1' }], discarded: false });
    await expect(pending).resolves.toMatchObject({ discarded: true });
    expect(listLatestSubmissionsByClassLesson).not.toHaveBeenCalled();

    fetchAdminBaseData.mockResolvedValue({
      classes: [newClass],
      students: [{ id: 'fresh' }],
      discarded: false,
    });
    const fresh = await loadDashboardOpsSnapshot({ force: true });
    expect(fresh.discarded).toBeFalsy();
    expect(fresh.students).toEqual([{ id: 'fresh' }]);
  });

  it('does not keep a failed dashboard read as an empty success', async () => {
    fetchAdminBaseData.mockRejectedValueOnce(new Error('offline'));
    await expect(loadDashboardOpsSnapshot()).rejects.toThrow('offline');
    fetchAdminBaseData.mockResolvedValue({ classes: [newClass], students: [], discarded: false });
    const fresh = await loadDashboardOpsSnapshot();
    expect(fresh.classes[0].classCode).toBe('NEW');
    expect(listLatestSubmissionsByClassLesson).toHaveBeenCalledTimes(1);
  });

  it('drops a report snapshot that is invalidated before it can be stored', async () => {
    const gate = deferred();
    fetchAdminBaseData.mockReturnValue(gate.promise);
    const pending = loadReportsPanelSnapshot(['OLD']);
    invalidateAdminSnapshots();
    gate.resolve({
      classes: [oldClass],
      students: [{ id: 's1', classCode: 'OLD', active: true }],
      discarded: false,
    });
    await expect(pending).resolves.toMatchObject({ discarded: true });
    expect(loadLatestReportsForStudents).not.toHaveBeenCalled();
  });

  it('no longer exposes knowledge feedback loaders', () => {
    expect(adminPanelData).not.toHaveProperty('loadFeedbackByClassCodes');
    expect(adminPanelData).not.toHaveProperty('loadFeedbackPanelSnapshot');
    expect(adminPanelData).not.toHaveProperty('FEEDBACK_CACHE_TTL_MS');
  });

  it('loads admin classes from the shared base cache', async () => {
    fetchAdminBaseData.mockResolvedValue({ classes: [newClass], students: [], discarded: false });
    await expect(loadAdminClasses()).resolves.toEqual([newClass]);
    expect(fetchAdminBaseData).toHaveBeenCalledTimes(1);
  });

  it('peeks a warm dashboard snapshot without refetching', async () => {
    fetchAdminBaseData.mockResolvedValue({ classes: [newClass], students: [{ id: 's1' }], discarded: false });
    await loadDashboardOpsSnapshot({ force: true });
    peekAdminBaseData.mockReturnValue({
      classes: [newClass],
      students: [{ id: 's1' }],
      fetchedAt: Date.now(),
    });
    expect(peekDashboardOpsSnapshot()).toMatchObject({
      classes: [newClass],
      fromCache: true,
    });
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
