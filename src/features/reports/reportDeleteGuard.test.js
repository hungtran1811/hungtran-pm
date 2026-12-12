import { describe, expect, it } from 'vitest';
import { deleteScopeStillMatches, reportDeleteBlockReason } from './reportDeleteGuard.js';

describe('report delete guard', () => {
  it('blocks an unknown course and a truncated report list', () => {
    expect(reportDeleteBlockReason({ scopeStatus: 'unknown', type: 'report' })).toBe('unknown-course');
    expect(reportDeleteBlockReason({ scopeStatus: 'current', truncated: true, type: 'lesson' })).toBe('truncated');
    expect(reportDeleteBlockReason({ scopeStatus: 'current', truncated: true, type: 'file' })).toBe('');
  });

  it('rejects confirm after the class, course, or lesson changes', () => {
    const pending = { classCode: 'A', courseKey: 'current', lessonKey: 'L09' };
    expect(deleteScopeStillMatches(pending, pending)).toBe(true);
    expect(deleteScopeStillMatches(pending, { ...pending, courseKey: '0' })).toBe(false);
  });
});
