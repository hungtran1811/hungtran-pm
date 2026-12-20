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

const classDoc = { classCode: 'PXL', curriculumCurrentSession: 13, curriculumPhase: 'final', finalMode: 'project' };
const program = {
  lessons: [{ sessionNumber: 13, title: 'Demo' }],
};
const student = {
  id: 's1',
  fullName: 'An',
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

  it('renders the same form whatever the proposal state, without naming the project', async () => {
    const variants = [
      {},
      { projectNameStatus: 'pending', projectNameSubmission: 'Tên bí mật', projectName: '' },
      { projectNameStatus: 'rejected', projectNameReviewNote: 'Lý do riêng', projectName: '' },
      { projectNameStatus: '', projectName: '' },
    ];
    const snapshots = [];
    for (const extra of variants) {
      await renderForm(extra);
      expect(container.querySelector('form')).not.toBeNull();
      snapshots.push(container.textContent);
    }
    expect(new Set(snapshots).size).toBe(1);
    expect(snapshots[0]).toContain('Báo cáo chỉ được ghi nhận khi tên dự án của em đã được giáo viên duyệt');
    for (const word of ['Tên bí mật', 'Lý do riêng', 'chờ duyệt', 'được duyệt', 'Chưa thể báo cáo']) {
      expect(snapshots[0]).not.toContain(word);
    }
  });

  it('answers a submission neutrally, keeps the text, and stores no device receipt', async () => {
    await renderForm();
    const [done, next] = container.querySelectorAll('textarea');
    const type = async (area, value) => {
      await act(async () => {
        Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(area, value);
        area.dispatchEvent(new Event('input', { bubbles: true }));
      });
    };
    const submit = async () => {
      await act(async () => {
        container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      });
    };
    await type(done, '- Làm trang chủ cho dự án\n- Thêm menu điều hướng\n- Sửa lỗi giao diện');
    await type(next, '- Làm trang đăng nhập mới\n- Kiểm thử form đăng ký\n- Viết hướng dẫn');
    await submit();
    expect(submitProgressReport).toHaveBeenCalledTimes(1);
    const text = container.textContent;
    expect(text).toContain('Yêu cầu đã được tiếp nhận để kiểm tra');
    for (const word of ['Đã gửi', 'đã gửi', 'Đã lưu', 'đã lưu', 'thành công']) expect(text).not.toContain(word);
    expect(done.value).toContain('Làm trang chủ');
    expect(Object.keys(localStorage).filter((key) => key.startsWith('hungtran-receipt:'))).toEqual([]);

    await submit();
    const [first, second] = submitProgressReport.mock.calls.map(([args]) => args.form.operationId);
    expect(second).toBe(first);
    await type(done, '- Làm trang chủ cho dự án\n- Thêm menu điều hướng\n- Sửa lỗi giao diện điện thoại');
    await submit();
    expect(submitProgressReport.mock.calls[2][0].form.operationId).not.toBe(first);
  });

  it('closes the report form only by class phase', async () => {
    await act(async () => {
      root.render(
        createElement(
          ToastProvider,
          null,
          createElement(ProgressReportView, {
            classDoc: { ...classDoc, curriculumPhase: 'learning' },
            program,
            student,
          }),
        ),
      );
    });
    expect(container.textContent).toContain('Chưa thể báo cáo tiến độ');
    expect(container.textContent).toContain('giai đoạn sản phẩm cuối khóa');
    expect(container.querySelector('form')).toBeNull();
  });
});
