import { describe, expect, it } from 'vitest';
import { hasStaleReportsTab, progressReportsPath, toProgressReportsParams } from './reportsUrl.js';

describe('reportsUrl', () => {
  it('flags only non-progress tab values as stale', () => {
    expect(hasStaleReportsTab(new URLSearchParams('tab=feedback'))).toBe(true);
    expect(hasStaleReportsTab(new URLSearchParams('tab=submissions'))).toBe(true);
    expect(hasStaleReportsTab(new URLSearchParams('tab=progress'))).toBe(false);
    expect(hasStaleReportsTab(new URLSearchParams('class=WEB1'))).toBe(false);
  });

  it('rewrites the tab to progress and keeps the other filters', () => {
    const params = toProgressReportsParams('?tab=feedback&class=WEB1&lesson=L02');
    expect(params.get('tab')).toBe('progress');
    expect(params.get('class')).toBe('WEB1');
    expect(params.get('lesson')).toBe('L02');
    expect(params.getAll('tab')).toEqual(['progress']);
  });

  it('builds the legacy feedback redirect target', () => {
    expect(progressReportsPath('')).toBe('/admin/reports?tab=progress');
    expect(progressReportsPath('?class=WEB1&tab=feedback')).toBe('/admin/reports?class=WEB1&tab=progress');
  });
});
