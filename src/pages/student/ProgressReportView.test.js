// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../../ui/components/Toast.jsx';

const submitProgressReport = vi.fn(async () => 'report-1');

vi.mock('../../services/reports.service.js', () => ({
  listReportsByStudent: vi.fn(async () => []),
  submitProgressReport: (...args) => submitProgressReport(...args),
}));

vi.mock('./ProgressReportHistory.jsx', () => ({
  ProgressReportHistory: () => createElement('div', null, 'Lịch sử'),
}));

vi.mock('./ProjectExtrasPanel.jsx', () => ({
  ProjectExtrasPanel: () => null,
}));

import { ProgressReportView } from './ProgressReportView.jsx';

let container;
let root;

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  submitProgressReport.mockClear();
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
});

const classDoc = { classCode: 'PXL', curriculumCurrentSession: 13, finalMode: 'project' };
const program = {
  lessons: [{ sessionNumber: 13, title: 'Demo' }],
};
const student = {
  id: 's1',
  fullName: 'An',
  projectStep: 'approved',
  projectName: 'Nộp bài lớp',
  projectNameStatus: 'approved',
  currentStage: 'Xây dựng sản phẩm',
  currentStatus: 'Đang làm',
  currentProgressPercent: 40,
  projectGithubUrl: 'https://github.com/private/repo',
};

async function renderForm(extraStudent = {}) {
  await act(async () => {
    root.render(
      createElement(
        ToastProvider,
        null,
        createElement(ProgressReportView, {
          classDoc,
          program,
          student: { ...student, ...extraStudent },
        }),
      ),
    );
  });
}

function listboxButton(label) {
  return [...container.querySelectorAll('button[aria-haspopup="listbox"]')].find(
    (el) => el.getAttribute('aria-label') === label,
  );
}

describe('ProgressReportView original pickers', () => {
  it('shows stage, status, range, and simple placeholders without prefilling stored progress', async () => {
    await renderForm();
    const stageTrigger = listboxButton('Giai đoạn');
    const statusTrigger = listboxButton('Trạng thái');
    expect(stageTrigger?.textContent).toContain('Phân tích vấn đề');
    expect(statusTrigger?.textContent).toContain('Chưa bắt đầu');
    const range = container.querySelector('input[type="range"][aria-label="Tiến độ sản phẩm"]');
    expect(range?.value).toBe('0');
    expect(container.textContent).not.toContain('Nộp bài lớp');
    expect(container.innerHTML).not.toContain('github.com/private');
    const areas = [...container.querySelectorAll('textarea')];
    expect(areas[0].placeholder).toContain('ít nhất 3 gạch đầu dòng');
    expect(areas[1].placeholder).toContain('ít nhất 3 gạch đầu dòng');
  });

  it('shows a colored option for each stage when opened', async () => {
    await renderForm();
    const stageTrigger = listboxButton('Giai đoạn');
    await act(async () => {
      stageTrigger.click();
    });
    const kiemThu = [...container.querySelectorAll('[role="option"]')].find(
      (el) => el.textContent.includes('Kiểm thử sản phẩm'),
    );
    expect(kiemThu?.className).toContain('bg-warn-bg');
    await act(async () => {
      kiemThu.click();
    });
    expect(stageTrigger.textContent).toContain('Kiểm thử sản phẩm');
    expect(stageTrigger.className).toContain('bg-warn-bg');
  });

  it('blocks reports while the proposal is pending without naming the project', async () => {
    await renderForm({ projectStep: 'pending', projectNameStatus: 'pending', projectNameSubmission: 'Tên bí mật' });
    expect(container.textContent).toContain('Chưa thể báo cáo tiến độ');
    expect(container.textContent).not.toContain('Tên bí mật');
    expect(container.querySelector('form')).toBeNull();
  });
});
