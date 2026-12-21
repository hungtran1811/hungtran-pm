// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));

vi.mock('../../ui/components/Toast.jsx', () => ({
  useToast: () => toast,
}));

vi.mock('../../services/classes.service.js', () => ({
  subscribeClass: vi.fn(),
}));

vi.mock('../../services/students.service.js', () => ({
  subscribeActiveStudentsByClass: vi.fn(),
  subscribeStudent: vi.fn(() => () => {}),
}));

vi.mock('../../services/curriculum.service.js', () => ({
  getCurriculumProgram: vi.fn(),
  subscribeCurriculumProgram: vi.fn(() => () => {}),
}));

vi.mock('../../services/studentGate.service.js', () => ({
  resolveClassCode: vi.fn(),
  fetchStudentWorkspace: vi.fn(async (_classCode, studentId) => ({
    student: { id: studentId, fullName: studentId === 's2' ? '\u0042\u1ea3o Nam' : 'An Minh', active: true, classCode: 'WEB1' },
    reports: [],
  })),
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

const { subscribeClass } = await import('../../services/classes.service.js');
const { subscribeActiveStudentsByClass } = await import('../../services/students.service.js');
const { StudentPortalPage, StudentPhaseHome } = await import('./StudentPortal.jsx');

const classListeners = new Map();
const rosters = [];

function classDoc(code, session = 1) {
  return {
    classCode: code,
    className: `Lớp ${code}`,
    status: 'active',
    hidden: false,
    curriculumCurrentSession: session,
  };
}

function student(id, fullName) {
  return { id, fullName, active: true, classCode: 'WEB1' };
}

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
  classListeners.clear();
  rosters.length = 0;
  toast.error.mockClear();
  subscribeClass.mockImplementation((code, onData) => {
    classListeners.set(code, onData);
    return () => {
      if (classListeners.get(code) === onData) classListeners.delete(code);
    };
  });
  subscribeActiveStudentsByClass.mockImplementation((code, onData, onError) => {
    const entry = { code, onData, onError, unsub: vi.fn() };
    rosters.push(entry);
    return () => entry.unsub();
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

async function emitClass(code, session) {
  await act(async () => {
    classListeners.get(code)(classDoc(code, session));
  });
}

async function emitRoster(rows, index = rosters.length - 1) {
  await act(async () => {
    rosters[index].onData(rows);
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
    await emitClass('WEB1');
    expect(container.textContent).toContain('Đang tải danh sách học sinh');
    expect(container.textContent).not.toContain('Chưa có học sinh');
    await emitRoster([student('s1', 'An Minh')]);
    expect(container.textContent).toContain('An Minh');
    expect(container.textContent).not.toContain('Chưa có học sinh');
  });

  it('keeps the roster when entering and leaving a game', async () => {
    await renderPortal();
    await emitClass('WEB1');
    await emitRoster([student('s1', 'An Minh'), student('s2', 'Bảo Nam')]);
    const calls = subscribeActiveStudentsByClass.mock.calls.length;

    await clickButton('Vào game');
    expect(container.textContent).toContain('An Minh');
    expect(container.textContent).toContain('Bảo Nam');

    await clickButton('Thoát game');
    expect(container.textContent).toContain('An Minh');
    expect(subscribeActiveStudentsByClass).toHaveBeenCalledTimes(calls);
  });

  it('does not resubscribe the roster when the class session changes', async () => {
    await renderPortal();
    await emitClass('WEB1', 3);
    await emitRoster([student('s1', 'An Minh')]);
    const calls = subscribeActiveStudentsByClass.mock.calls.length;
    await emitClass('WEB1', 4);
    expect(subscribeActiveStudentsByClass).toHaveBeenCalledTimes(calls);
    expect(container.textContent).toContain('An Minh');
  });

  it('loads the new class roster and ignores a stale callback', async () => {
    await renderPortal();
    await emitClass('WEB1');
    await emitRoster([student('s1', 'An Minh')]);
    const previous = rosters[0];

    await clickButton('Đổi lớp');
    expect(previous.unsub).toHaveBeenCalled();
    await act(async () => {
      previous.onData([student('s1', 'An Minh')]);
    });
    expect(container.textContent).not.toContain('An Minh');

    await emitClass('WEB2');
    expect(container.textContent).toContain('Đang tải danh sách học sinh');
    expect(container.textContent).not.toContain('Chưa có học sinh');
    await emitRoster([]);
    expect(container.textContent).toContain('Chưa có học sinh');
    expect(container.textContent).toContain('Lớp WEB2');
  });

  it('shows a roster error and retries without treating it as an empty class', async () => {
    await renderPortal();
    await emitClass('WEB1');
    await act(async () => {
      rosters[0].onError(new Error('Mất kết nối roster'));
    });
    expect(container.textContent).toContain('Không tải được danh sách học sinh');
    expect(container.textContent).toContain('Mất kết nối roster');
    expect(container.textContent).not.toContain('Chưa có học sinh');

    await clickButton('Thử lại');
    expect(rosters).toHaveLength(2);
    await emitRoster([student('s1', 'An Minh')]);
    expect(container.textContent).toContain('An Minh');
    expect(container.textContent).not.toContain('Không tải được danh sách học sinh');
  });

  it('picks a name, switches student, and still lists the class after leaving', async () => {
    await renderPortal();
    await emitClass('WEB1');
    await emitRoster([student('s1', 'An Minh'), student('s2', 'Bảo Nam')]);
    await clickButton('An Minh');
    expect(container.textContent).toContain('Xin chào, An Minh!');
    await clickButton('Đổi tên');
    expect(container.textContent).toContain('Bảo Nam');
    await clickButton('Bảo Nam');
    expect(container.textContent).toContain('Xin chào, Bảo Nam!');
  });
});
