// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));
const gate = vi.hoisted(() => ({
  resolveClassCode: vi.fn(),
  fetchClassContext: vi.fn(),
  fetchClassRoster: vi.fn(),
  fetchStudentWorkspace: vi.fn(async () => ({ student: null })),
}));

vi.mock('../../ui/components/Toast.jsx', () => ({
  useToast: () => toast,
}));

vi.mock('../../services/studentGate.service.js', () => gate);

const classLive = vi.hoisted(() => ({ listeners: [] }));
vi.mock('../../services/classes.service.js', () => ({
  subscribeClass: vi.fn((code, onData, onError) => {
    const entry = { code, onData, onError, active: true };
    classLive.listeners.push(entry);
    return () => {
      entry.active = false;
    };
  }),
}));

vi.mock('../../services/curriculum.service.js', () => ({
  getCurriculumProgram: vi.fn(),
  subscribeCurriculumProgram: vi.fn(() => () => {}),
}));

vi.mock('../../services/knowledgeReports.service.js', () => ({
  getStudentFeedbackLessonIds: vi.fn(async () => []),
}));

vi.mock('../../services/spy.service.js', () => ({
  fetchSpySession: vi.fn(async () => ({
    id: 'session-1',
    classCode: 'WEB1',
    presentStudentIds: ['s1', 's2'],
    status: 'lobby',
  })),
  subscribeSpySession: vi.fn(() => () => {}),
}));

const { StudentPortalPage, StudentPhaseHome } = await import('./StudentPortal.jsx');
const { pickGamePointers } = await import('../../features/student-portal/hooks/useStudentClassRoster.js');
const spyService = await import('../../services/spy.service.js');

function classDoc(code, session = 1) {
  return {
    id: code,
    classCode: code,
    className: `Lớp ${code}`,
    status: 'active',
    curriculumCurrentSession: session,
    curriculumPhase: 'learning',
    finalMode: 'project',
    courseHistory: [],
  };
}

function student(id, fullName) {
  return { id, fullName };
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const pending = [];

function PortalHarness() {
  const navigate = useNavigate();
  return createElement(
    'div',
    null,
    createElement('button', { type: 'button', onClick: () => navigate('/c/WEB1?spy=session-1') }, 'Vào game'),
    createElement('button', { type: 'button', onClick: () => navigate('/c/WEB1') }, 'Thoát game'),
    createElement('button', { type: 'button', onClick: () => navigate('/c/WEB2') }, 'Đổi lớp'),
    createElement(
      Routes,
      null,
      createElement(
        Route,
        { path: '/c/:classCode', element: createElement(StudentPortalPage) },
        createElement(Route, { index: true, element: createElement(StudentPhaseHome) }),
      ),
    ),
  );
}

let container;
let root;

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.clear();
  pending.length = 0;
  classLive.listeners.length = 0;
  toast.error.mockClear();
  gate.fetchClassContext.mockImplementation((code) => {
    const job = deferred();
    job.kind = 'class';
    job.code = code;
    pending.push(job);
    return job.promise;
  });
  gate.fetchClassRoster.mockImplementation((code) => {
    const job = deferred();
    job.kind = 'roster';
    job.code = code;
    pending.push(job);
    return job.promise;
  });
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
});

async function renderPortal() {
  await act(async () => {
    root.render(
      createElement(MemoryRouter, { initialEntries: ['/c/WEB1'] }, createElement(PortalHarness)),
    );
  });
}

async function resolveNext(kind, value) {
  const index = pending.findIndex((job) => job.kind === kind && !job.done);
  const job = pending[index];
  job.done = true;
  await act(async () => {
    job.resolve(value);
    await job.promise;
  });
}

function clickButton(label) {
  const button = [...container.querySelectorAll('button')].find((node) => node.textContent.includes(label));
  if (!button) throw new Error(`Không thấy nút ${label}`);
  return act(async () => {
    button.click();
  });
}

describe('StudentPortal roster', () => {
  it('does not call an empty class empty while the roster is loading', async () => {
    await renderPortal();
    expect(container.textContent).toContain('Đang tải lớp học');
    await resolveNext('class', { class: classDoc('WEB1') });
    expect(container.textContent).toContain('Đang tải danh sách học sinh');
    expect(container.textContent).not.toContain('Chưa có học sinh');
    await resolveNext('roster', { students: [student('s1', 'An Minh')] });
    expect(container.textContent).toContain('An Minh');
    expect(container.textContent).not.toContain('Chưa có học sinh');
  });

  it('keeps the roster when entering and leaving a game', async () => {
    await renderPortal();
    await resolveNext('class', { class: classDoc('WEB1') });
    await resolveNext('roster', { students: [student('s1', 'An Minh'), student('s2', 'Bảo Nam')] });
    const calls = gate.fetchClassRoster.mock.calls.length;
    await clickButton('Vào game');
    expect(container.textContent).toContain('An Minh');
    expect(container.textContent).toContain('Bảo Nam');
    await clickButton('Thoát game');
    expect(container.textContent).toContain('An Minh');
    expect(gate.fetchClassRoster).toHaveBeenCalledTimes(calls);
  });

  it('does not clear the roster when class context is refreshed', async () => {
    await renderPortal();
    await resolveNext('class', { class: classDoc('WEB1', 3) });
    await resolveNext('roster', { students: [student('s1', 'An Minh')] });
    const calls = gate.fetchClassRoster.mock.calls.length;
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(gate.fetchClassRoster.mock.calls.length).toBe(calls);
    expect(container.textContent).toContain('An Minh');
  });

  it('loads the new class roster and ignores a stale callback', async () => {
    await renderPortal();
    await resolveNext('class', { class: classDoc('WEB1') });
    const stale = pending.find((job) => job.kind === 'roster' && !job.done);
    stale.done = true;
    await clickButton('Đổi lớp');
    await act(async () => {
      stale.resolve({ students: [student('s1', 'An Minh')] });
      await Promise.resolve();
    });
    expect(container.textContent).not.toContain('An Minh');
    await resolveNext('class', { class: classDoc('WEB2') });
    expect(container.textContent).toContain('Đang tải danh sách học sinh');
    expect(container.textContent).not.toContain('Chưa có học sinh');
    await resolveNext('roster', { students: [] });
    expect(container.textContent).toContain('Chưa có học sinh');
    expect(container.textContent).toContain('Lớp WEB2');
  });

  it('shows a roster error and retries without treating it as an empty class', async () => {
    await renderPortal();
    await resolveNext('class', { class: classDoc('WEB1') });
    const failed = pending.find((job) => job.kind === 'roster' && !job.done);
    failed.done = true;
    const caught = failed.promise.catch(() => {});
    failed.reject(new Error('Mất kết nối roster'));
    await act(async () => {
      await caught;
    });
    expect(container.textContent).toContain('Không tải được danh sách học sinh');
    expect(container.textContent).toContain('Mất kết nối roster');
    expect(container.textContent).not.toContain('Chưa có học sinh');
    await clickButton('Thử lại');
    await resolveNext('class', { class: classDoc('WEB1') });
    await resolveNext('roster', { students: [student('s1', 'An Minh')] });
    expect(container.textContent).toContain('An Minh');
    expect(container.textContent).not.toContain('Không tải được danh sách học sinh');
  });

  it('picks a name, switches student, and still lists the class after leaving', async () => {
    await renderPortal();
    await resolveNext('class', { class: classDoc('WEB1') });
    await resolveNext('roster', { students: [student('s1', 'An Minh'), student('s2', 'Bảo Nam')] });
    await clickButton('An Minh');
    expect(container.textContent).toContain('Xin chào, An Minh!');
    await clickButton('Đổi tên');
    expect(container.textContent).toContain('Bảo Nam');
    await clickButton('Bảo Nam');
    expect(container.textContent).toContain('Xin chào, Bảo Nam!');
  });

  it('follows the live Spy pointer without keeping any other field of the class document', async () => {
    await renderPortal();
    await resolveNext('class', { class: classDoc('WEB1') });
    await resolveNext('roster', { students: [student('s1', 'An Minh')] });
    const live = classLive.listeners.filter((entry) => entry.active && entry.code === 'WEB1').at(-1);
    expect(live).toBeTruthy();
    spyService.subscribeSpySession.mockClear();
    await act(async () => {
      live.onData({
        classCode: 'WEB1',
        className: 'Tên lớp từ tài liệu sống',
        studentAccessCode: 'SECRET-LIVE',
        activeSpySessionId: 'session-1',
      });
    });
    await vi.waitFor(() => {
      expect(spyService.subscribeSpySession).toHaveBeenCalledWith('session-1', expect.any(Function), expect.any(Function));
    });
    expect(container.textContent).toContain('Lớp WEB1');
    expect(container.textContent).not.toContain('Tên lớp từ tài liệu sống');
    expect(container.innerHTML).not.toContain('SECRET-LIVE');
  });

  it('keeps only class-level game session ids from the live class document', () => {
    expect(pickGamePointers({
      classCode: 'WEB1',
      studentAccessCode: 'SECRET',
      driveFolderId: 'folder',
      studentCount: 30,
      activeSpySessionId: 'spy-1',
      activeShowdownSessionId: { nested: true },
    })).toEqual({ activeSpySessionId: 'spy-1', activeShowdownSessionId: null });
    expect(pickGamePointers(null)).toEqual({ activeSpySessionId: null, activeShowdownSessionId: null });
  });
});
