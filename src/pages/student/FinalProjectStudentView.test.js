// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./ProgressReportView.jsx', () => ({
  ProgressReportView: () => createElement('div', { 'data-report': 'form' }, 'Form báo cáo'),
}));
vi.mock('./DriveSubmitPage.jsx', () => ({
  DriveSubmitPage: () => createElement('div', { 'data-submit': 'form' }, 'Form nộp file'),
}));
vi.mock('./ProjectProductLinks.jsx', () => ({
  ProjectProductLinks: () => createElement('div', { 'data-links': 'form' }, 'Liên kết'),
  ProjectLinksReadonly: () => null,
}));
vi.mock('./ProgressReportHistory.jsx', () => ({
  ProgressReportHistory: () =>
    createElement('details', null, createElement('summary', null, 'Đã gửi 0 báo cáo')),
}));
vi.mock('./ProjectSubmissionGuide.jsx', () => ({
  GUIDE_SECTIONS: { overview: 'overview' },
  ProjectSubmissionGuide: () => createElement('div', null, 'Hướng dẫn'),
}));

import { FinalProjectStudentView } from './FinalProjectStudentView.jsx';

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
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
});

const classDoc = { curriculumCurrentSession: 13, finalMode: 'project' };
const program = {
  lessons: [{ sessionNumber: 13, title: 'Slidedeck, Demo & Luyện tập thuyết trình sản phẩm' }],
};
const student = {
  id: 's1',
  projectName: 'Game demo',
  projectNameStatus: 'approved',
  currentStage: 'Xây dựng sản phẩm',
  currentProgressPercent: 40,
};

async function renderView(override = student) {
  await act(async () => {
    root.render(
      createElement(FinalProjectStudentView, {
        classDoc,
        program,
        student: override,
      }),
    );
  });
}

describe('FinalProjectStudentView work tab', () => {
  it('shows the lesson once and keeps report, submit, and links visible together', async () => {
    await renderView();
    const lessonMentions = container.textContent.match(/Buổi 13/g) || [];
    expect(lessonMentions).toHaveLength(1);
    expect(container.querySelector('[data-report="form"]')).not.toBeNull();
    expect(container.querySelector('[data-submit="form"]')).not.toBeNull();
    expect(container.querySelector('[data-submit="form"]')?.closest('.hidden')).toBeNull();
    expect(container.querySelector('[data-links="form"]')).not.toBeNull();
    expect(container.textContent).toContain('Viết báo cáo');
    expect(container.textContent).toContain('Nộp file & liên kết');
  });

  it('never renders project name, stage, progress, or approval state even if they reach the component', async () => {
    await renderView();
    const text = container.textContent;
    expect(text).not.toContain('Game demo');
    expect(text).not.toContain('Xây dựng sản phẩm');
    expect(text).not.toContain('40%');
    expect(text).not.toContain('được duyệt');
    const approvedText = text;
    await renderView({ id: 's1', projectNameStatus: 'pending', projectNameSubmission: 'TenCho' });
    expect(container.textContent).toBe(approvedText);
    await renderView({ id: 's1' });
    expect(container.textContent).toBe(approvedText);
  });

  it('does not hide submit behind a Nộp file tab', async () => {
    await renderView();
    const tabLabels = [...container.querySelectorAll('button')].map((el) => el.textContent);
    expect(tabLabels.some((text) => text.includes('Nộp file'))).toBe(false);
    expect(tabLabels.some((text) => text.includes('Viết báo cáo'))).toBe(false);
  });

  it('does not show a separate Quy trình tab', async () => {
    await renderView();
    const tabLabels = [...container.querySelectorAll('button')].map((el) => el.textContent);
    expect(tabLabels.some((text) => text.includes('Quy trình'))).toBe(false);
    expect(tabLabels.some((text) => text.includes('Hướng dẫn'))).toBe(true);
  });
});
