// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const reportReads = vi.hoisted(() => ({
  getReport: vi.fn(),
  listReportsByStudent: vi.fn(),
  subscribeReportsByStudent: vi.fn(),
}));
vi.mock('../../services/reports.service.js', () => reportReads);

import { rememberReceipt } from '../../lib/studentDeviceReceipts.js';
import { ProgressReportHistory } from './ProgressReportHistory.jsx';

let container;
let root;

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  localStorage.clear();
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
});

async function render(props) {
  await act(async () => {
    root.render(createElement(ProgressReportHistory, { classCode: 'WEB1', studentId: 's1', ...props }));
  });
}

describe('ProgressReportHistory', () => {
  it('shows only this device receipts and never queries reports', async () => {
    rememberReceipt('WEB1', 's1', { kind: 'report', at: '2026-03-01T08:00:00.000Z', lessonKey: 'B03' });
    rememberReceipt('WEB1', 's1', { kind: 'file', at: '2026-03-01T09:00:00.000Z', lessonKey: 'B03' });
    rememberReceipt('WEB1', 's2', { kind: 'report', at: '2026-03-02T08:00:00.000Z', lessonKey: 'B04' });
    await render({ embedded: true });
    expect(container.textContent).toContain('Máy này đã gửi 1 báo cáo');
    expect(container.textContent).toContain('Chỉ hiện báo cáo gửi từ máy này');
    expect(container.textContent).not.toContain('B04');
    expect(reportReads.getReport).not.toHaveBeenCalled();
    expect(reportReads.listReportsByStudent).not.toHaveBeenCalled();
    expect(reportReads.subscribeReportsByStudent).not.toHaveBeenCalled();
  });

  it('refreshes when a new receipt is stored', async () => {
    await render({});
    expect(container.textContent).toContain('Chưa có báo cáo gửi từ máy này');
    await act(async () => {
      rememberReceipt('WEB1', 's1', { kind: 'report', lessonKey: 'B05' });
    });
    expect(container.textContent).toContain('Báo cáo đã gửi từ máy này (1)');
  });

  it('hides receipts from before the current course started', async () => {
    rememberReceipt('WEB1', 's1', { kind: 'report', at: '2025-01-01T00:00:00.000Z', lessonKey: 'B01' });
    await render({ embedded: true, since: '2026-01-01T00:00:00.000Z' });
    expect(container.textContent).toContain('Chưa có báo cáo gửi từ máy này');
  });
});
