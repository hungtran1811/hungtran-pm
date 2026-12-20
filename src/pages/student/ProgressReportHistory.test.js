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
  it('shows a neutral note, never a sent or saved claim, and never queries reports', async () => {
    rememberReceipt('WEB1', 's1', { kind: 'report', at: '2026-03-01T08:00:00.000Z', lessonKey: 'B03' });
    for (const embedded of [true, false]) {
      await render({ embedded });
      const text = container.textContent;
      expect(text).toContain('Lịch sử báo cáo do giáo viên quản lý');
      for (const word of ['Đã gửi', 'đã gửi', 'Đã lưu', 'đã lưu', 'B03']) expect(text).not.toContain(word);
    }
    expect(reportReads.getReport).not.toHaveBeenCalled();
    expect(reportReads.listReportsByStudent).not.toHaveBeenCalled();
    expect(reportReads.subscribeReportsByStudent).not.toHaveBeenCalled();
  });
});
