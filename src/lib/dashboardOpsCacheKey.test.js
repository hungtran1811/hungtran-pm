import { describe, expect, it } from 'vitest';
import { dashboardOpsCacheKey } from './adminPanelData.js';

describe('dashboardOpsCacheKey', () => {
  it('changes when the current session changes', () => {
    const before = dashboardOpsCacheKey([
      { status: 'active', classCode: 'WEB', curriculumCurrentSession: 8 },
    ]);
    const after = dashboardOpsCacheKey([
      { status: 'active', classCode: 'WEB', curriculumCurrentSession: 9 },
    ]);
    expect(before).not.toBe(after);
    expect(after).toBe('WEB:9');
  });

  it('ignores classes that are not active', () => {
    expect(dashboardOpsCacheKey([
      { status: 'completed', classCode: 'OLD', curriculumCurrentSession: 3 },
      { status: 'active', classCode: 'PY', curriculumCurrentSession: 1 },
    ])).toBe('PY:1');
  });
});