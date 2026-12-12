import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../services/knowledgeReports.service.js', () => ({
  listKnowledgeReportsByClass: vi.fn(),
}));

vi.mock('../services/reports.service.js', () => ({
  listReportsByClass: vi.fn(),
}));

const { listKnowledgeReportsByClass } = await import('../services/knowledgeReports.service.js');
const { listReportsByClass } = await import('../services/reports.service.js');
const { loadAnalyticsByClass, studentsInClassCodes } = await import('./analyticsData.js');

beforeEach(() => {
  listKnowledgeReportsByClass.mockReset();
  listReportsByClass.mockReset();
  listKnowledgeReportsByClass.mockResolvedValue([{ id: 'fb' }]);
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

  it('does not query progress reports when the page only needs feedback', async () => {
    const result = await loadAnalyticsByClass(['WEB', 'GAME'], {
      includeFeedback: true,
      includeReports: false,
    });
    expect(listReportsByClass).not.toHaveBeenCalled();
    expect(result.reportsByClass).toEqual({ WEB: [], GAME: [] });
  });

  it('still loads one report query per class when reports are requested', async () => {
    await loadAnalyticsByClass(['WEB', 'GAME']);
    expect(listReportsByClass).toHaveBeenCalledTimes(2);
    expect(listReportsByClass).toHaveBeenCalledWith('WEB', 100);
    expect(listReportsByClass).toHaveBeenCalledWith('GAME', 100);
  });
});
