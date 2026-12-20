// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RECEIPTS_EVENT, readReceipts, receiptKey, rememberReceipt } from './studentDeviceReceipts.js';

afterEach(() => {
  localStorage.clear();
});

describe('student device receipts', () => {
  it('stores only kind, time, lesson, and summary', () => {
    rememberReceipt('WEB1', 's1', {
      kind: 'file',
      at: '2026-03-01T08:00:00.000Z',
      lessonKey: 'B03',
      summary: 'Đã nộp bài',
      fileNames: ['bai-rieng.zip'],
      attempt: 2,
      progressPercent: 70,
      stage: 'Xây dựng sản phẩm',
      driveFileId: 'drive-secret',
    });
    const raw = localStorage.getItem(receiptKey('WEB1', 's1'));
    expect(JSON.parse(raw)).toEqual([
      { kind: 'file', at: '2026-03-01T08:00:00.000Z', lessonKey: 'B03', summary: 'Đã nộp bài' },
    ]);
    for (const secret of ['bai-rieng.zip', '70', 'Xây dựng', 'drive-secret']) {
      expect(raw).not.toContain(secret);
    }
  });

  it('drops private fields from receipts written by older versions', () => {
    localStorage.setItem(
      receiptKey('WEB1', 's1'),
      JSON.stringify([{ kind: 'file', at: 'x', lessonKey: 'B01', fileNames: ['old.zip'], attempt: 3 }, null]),
    );
    expect(readReceipts('WEB1', 's1')).toEqual([{ kind: 'file', at: 'x', lessonKey: 'B01', summary: '' }]);
  });

  it('keeps receipts separate per class and student and notifies listeners', () => {
    const listener = vi.fn();
    window.addEventListener(RECEIPTS_EVENT, listener);
    rememberReceipt('WEB1', 's1', { kind: 'report', lessonKey: 'B02' });
    window.removeEventListener(RECEIPTS_EVENT, listener);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(readReceipts('WEB1', 's2')).toEqual([]);
    expect(readReceipts('WEB2', 's1')).toEqual([]);
  });
});
