import { describe, expect, it } from 'vitest';
import { DEFAULT_DIFFICULTIES } from '../constants/index.js';
import { classComparisonRows, studentStatusDistribution } from './classAnalytics.js';

describe('class analytics status', () => {
  it('counts stored statuses instead of the exam display label', () => {
    const rows = studentStatusDistribution([
      { currentStatus: 'Đang làm' },
      { currentStatus: 'Chưa bắt đầu' },
      { currentStatus: 'Cần hỗ trợ' },
    ]);
    expect(rows.find((row) => row.label === 'Đang làm')?.count).toBe(1);
    expect(rows.find((row) => row.label === 'Chưa bắt đầu')?.count).toBe(1);
    expect(rows.find((row) => row.label === 'Đang học')).toBeUndefined();
  });

  it('does not mark the default difficulty sentence as needing support', () => {
    const rows = classComparisonRows(
      [{ classCode: 'A', className: 'A', status: 'active', curriculumPhase: 'learning' }],
      [{ id: 's1', active: true, classCode: 'A', currentStatus: 'Đang làm', currentDifficulties: DEFAULT_DIFFICULTIES }],
    );
    expect(rows[0].badge.id).toBe('ok');
    expect(rows[0].needSupport).toBe(0);
  });
});
