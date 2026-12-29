// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ProgressReportHistory } from './ProgressReportHistory.jsx';
import { rememberReceipt } from '../../lib/studentDeviceReceipts.js';

let container;
let root;

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.clear();
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
});

describe('ProgressReportHistory from device receipts', () => {
  it('shows only this course and updates when a new receipt is saved', async () => {
    rememberReceipt('FINAL-1', 's1', { kind: 'report', at: '2026-05-01T01:00:00.000Z', lessonKey: 'L02', progressPercent: 10 });
    rememberReceipt('FINAL-1', 's1', { kind: 'file', at: '2026-12-01T01:00:00.000Z', lessonKey: 'L03' });
    await act(async () => {
      root.render(createElement(ProgressReportHistory, {
        classCode: 'FINAL-1',
        studentId: 's1',
        since: new Date('2026-11-01T00:00:00.000Z'),
      }));
    });
    expect(container.textContent).toContain('Chưa có biên lai trên máy này');
    await act(async () => {
      rememberReceipt('FINAL-1', 's1', {
        kind: 'report',
        at: '2026-12-02T01:00:00.000Z',
        lessonKey: 'L03',
        progressPercent: 60,
        status: 'Đang làm',
        stage: 'Xây dựng sản phẩm',
      });
    });
    expect(container.textContent).toContain('Báo cáo đã gửi từ máy này (1)');
    expect(container.textContent).toContain('60%');
    expect(container.textContent).toContain('Giáo viên giữ toàn bộ báo cáo');
  });

  it('does not show receipts from another student on the same device', async () => {
    rememberReceipt('FINAL-1', 's2', { kind: 'report', at: '2026-12-02T01:00:00.000Z', lessonKey: 'L03', progressPercent: 90 });
    await act(async () => {
      root.render(createElement(ProgressReportHistory, { classCode: 'FINAL-1', studentId: 's1', embedded: true }));
    });
    expect(container.textContent).not.toContain('90%');
  });
});
