// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const getCurriculumProgram = vi.hoisted(() => vi.fn(async () => ({
  id: 'scratch-basic',
  lessons: [{ id: 'lesson-1', sessionNumber: 1, title: 'Buổi 1', _slim: true }],
})));

vi.mock('../../ui/components/Toast.jsx', () => ({
  useToast: () => ({ error: vi.fn(), success: vi.fn() }),
}));

vi.mock('../../services/studentGate.service.js', () => ({
  resolveClassCode: vi.fn(),
  fetchClassContext: vi.fn(),
  fetchClassRoster: vi.fn(),
  fetchStudentWorkspace: vi.fn(async () => ({ student: null })),
}));

vi.mock('../../services/curriculum.service.js', () => ({
  getCurriculumProgram,
  subscribeCurriculumProgram: vi.fn(() => () => {}),
}));

vi.mock('../../services/knowledgeReports.service.js', () => ({
  getStudentFeedbackLessonIds: vi.fn(async () => []),
}));

vi.mock('../../services/spy.service.js', () => ({
  fetchSpySession: vi.fn(),
  subscribeSpySession: vi.fn(() => () => {}),
}));

vi.mock('./LessonsView.jsx', () => ({
  LessonsView: () => createElement('div', null, 'Bài cũ'),
}));

const { StudentCourseHistoryRoute } = await import('./StudentPortal.jsx');

let container;
let root;

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  getCurriculumProgram.mockClear();
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
});

describe('StudentCourseHistoryRoute', () => {
  it('loads a past course with the slim program index', async () => {
    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ['/c/WEB1/history/0'] },
          createElement(
            Routes,
            null,
            createElement(
              Route,
              {
                path: '/c/:classCode',
                element: createElement(Outlet, {
                  context: {
                    classCode: 'WEB1',
                    classDoc: {
                      classCode: 'WEB1',
                      courseHistory: [{ programId: 'scratch-basic', programName: 'Scratch', sessionsTaught: 1 }],
                    },
                    student: { id: 's1', fullName: 'An' },
                  },
                }),
              },
              createElement(Route, {
                path: 'history/:courseIndex',
                element: createElement(StudentCourseHistoryRoute),
              }),
            ),
          ),
        ),
      );
    });
    await act(async () => {
      await Promise.resolve();
    });

    expect(getCurriculumProgram).toHaveBeenCalledWith('scratch-basic', { full: false });
  });
});
