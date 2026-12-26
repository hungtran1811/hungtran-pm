// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { StudentPhaseHome } from './StudentPortal.jsx';

const classDoc = {
  classCode: 'WEB1',
  className: 'Web Basic',
  curriculumPhase: 'final',
  curriculumCurrentSession: 10,
  finalMode: 'project',
};
const program = { name: 'Web Basic', totalSessionCount: 14, finalMode: 'project' };
const approvedStudent = {
  id: 's1',
  fullName: 'Gia Bảo',
  projectName: 'BếpGọn',
  projectNameStatus: 'approved',
  projectTopic: 'Nấu ăn tại nhà',
  currentStage: 'Xây dựng sản phẩm',
  currentProgressPercent: 46,
};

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

async function renderHome(student) {
  const context = { classCode: 'WEB1', classDoc, program, student };
  await act(async () => {
    root.render(
      createElement(
        MemoryRouter,
        { initialEntries: ['/c/WEB1'] },
        createElement(
          Routes,
          null,
          createElement(
            Route,
            { path: '/c/WEB1', element: createElement(Outlet, { context }) },
            createElement(Route, { index: true, element: createElement(StudentPhaseHome) }),
          ),
        ),
      ),
    );
  });
  return container.textContent;
}

describe('StudentPhaseHome', () => {
  it('shows the approved project and current progress', async () => {
    const text = await renderHome(approvedStudent);
    expect(text).toContain('Xin chào, Gia Bảo!');
    expect(container.querySelector('.student-hero-orbit')).not.toBeNull();
    expect(text).toContain('10/14');
    expect(text).toContain('46%');
    expect(text).toContain('BếpGọn');
    expect(text).toContain('Nấu ăn tại nhà');
    expect(text).toContain('Hành trình học tập');
    expect(text).toContain('Xem tài liệu buổi hiện tại');
    expect(text).toContain('Cập nhật sản phẩm');
    expect(text).not.toContain('Trò chơi');
  });

  it('does not flash 0% progress while workspace data is still loading', async () => {
    const context = {
      classCode: 'WEB1',
      classDoc,
      program,
      student: { id: 's1', fullName: 'Gia Bảo' },
      workspaceReady: false,
    };
    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ['/c/WEB1'] },
          createElement(
            Routes,
            null,
            createElement(
              Route,
              { path: '/c/WEB1', element: createElement(Outlet, { context }) },
              createElement(Route, { index: true, element: createElement(StudentPhaseHome) }),
            ),
          ),
        ),
      );
    });
    expect(container.textContent).toContain('Xin chào, Gia Bảo!');
    expect(container.textContent).not.toContain('0%');
    expect(container.textContent).not.toContain('46%');
  });

  it('does not show another student proposal while this student is waiting', async () => {
    const text = await renderHome({
      id: 's1',
      fullName: 'Gia Bảo',
      projectNameStatus: 'pending',
      projectNameSubmission: 'TenCho',
    });
    expect(text).toContain('Xin chào, Gia Bảo!');
    expect(text).not.toContain('BếpGọn');
    expect(text).not.toContain('Đã duyệt');
  });
});
