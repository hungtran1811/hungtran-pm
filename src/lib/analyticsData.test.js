import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../services/reports.service.js', () => ({
  listReportsByClass: vi.fn(),
}));

const { listReportsByClass } = await import('../services/reports.service.js');
const { loadAnalyticsByClass, studentsInClassCodes } = await import('./analyticsData.js');

beforeEach(() => {
  listReportsByClass.mockReset();
  listReportsByClass.mockResolvedValue([{ id: 'rp' }]);
});

describe('analytics reads', () => {
  it('keeps students that already belong to the requested class codes', () => {
    const rows = studentsInClassCodes([
      { id: 'in', classCode: 'WEB', active: true },
      { id: 'other', classCode: 'GAME', active: true },
      { id: 'inactive', classCode: 'WEB', active: false },
    ], ['WEB']);
    expect(rows.map((row) => row.id)).toEqual(['in']);
  });

  it('does not query anything when no class is in scope', async () => {
    const result = await loadAnalyticsByClass([]);
    expect(listReportsByClass).not.toHaveBeenCalled();
    expect(result).toEqual({ reportsByClass: {} });
  });

  it('loads one report query per class and no feedback data', async () => {
    const result = await loadAnalyticsByClass(['WEB', 'GAME']);
    expect(listReportsByClass).toHaveBeenCalledTimes(2);
    expect(listReportsByClass).toHaveBeenCalledWith('WEB', 100);
    expect(listReportsByClass).toHaveBeenCalledWith('GAME', 100);
    expect(result).toEqual({ reportsByClass: { WEB: [{ id: 'rp' }], GAME: [{ id: 'rp' }] } });
    expect(result).not.toHaveProperty('feedbacksByClass');
  });
});
