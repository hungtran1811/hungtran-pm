// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));
const gate = vi.hoisted(() => ({
  resolveClassCode: vi.fn(),
  fetchClassContext: vi.fn(),
  fetchClassRoster: vi.fn(),
  fetchStudentWorkspace: vi.fn(),
}));

vi.mock('../../../ui/components/Toast.jsx', () => ({ useToast: () => toast }));
vi.mock('../../../services/studentGate.service.js', () => gate);
vi.mock('../../../services/curriculum.service.js', () => ({ subscribeCurriculumProgram: vi.fn(() => () => {}) }));
vi.mock('../../../services/knowledgeReports.service.js', () => ({ getStudentFeedbackLessonIds: vi.fn(async () => []) }));

const { useStudentClassRoster } = await import('./useStudentClassRoster.js');

let visibility = 'visible';
let container;
let root;
let latest;
const navigate = vi.fn();

function Harness() {
  latest = useStudentClassRoster({ classCode: 'WEB1', navigate });
  return createElement('output', null, JSON.stringify({
    student: latest.selectedStudent,
    status: latest.workspaceStatus,
  }));
}

function workspace(studentId, extra = {}) {
  return {
    class: { classCode: 'WEB1', className: 'Web' },
    student: { id: studentId, fullName: studentId, projectNameStatus: '', currentProgressPercent: 0, ...extra },
  };
}

async function flush() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

async function advance(ms) {
  await act(async () => {
    vi.advanceTimersByTime(ms);
  });
  await flush();
}

function rendered() {
  return JSON.parse(container.textContent);
}

beforeEach(async () => {
  vi.useFakeTimers();
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  visibility = 'visible';
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });
  localStorage.clear();
  localStorage.setItem('student:WEB1', 's1');
  Object.values(gate).forEach((fn) => fn.mockReset());
  toast.error.mockClear();
  gate.fetchClassContext.mockResolvedValue({ class: { classCode: 'WEB1', className: 'Web' } });
  gate.fetchClassRoster.mockResolvedValue({ students: [{ id: 's1', fullName: 'An' }, { id: 's2', fullName: 'Binh' }] });
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.useRealTimers();
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
});

async function mount() {
  await act(async () => {
    root.render(createElement(Harness));
  });
  await flush();
  await flush();
}

describe('workspace refresh policy', () => {
  it('does not reload class or roster when navigate changes on route changes', async () => {
    gate.fetchStudentWorkspace.mockImplementation(async (code, id) => workspace(id));
    function UnstableNavigate() {
      latest = useStudentClassRoster({ classCode: 'WEB1', navigate: () => {} });
      return createElement('output', null, JSON.stringify({ student: latest.selectedStudent, status: latest.workspaceStatus }));
    }
    await act(async () => {
      root.render(createElement(UnstableNavigate));
    });
    await flush();
    await flush();
    await act(async () => {
      root.render(createElement(UnstableNavigate));
    });
    await flush();
    expect(gate.fetchClassContext).toHaveBeenCalledTimes(1);
    expect(gate.fetchClassRoster).toHaveBeenCalledTimes(1);
  });

  it('loads once, waits about a minute, and does not poll a hidden tab', async () => {
    gate.fetchStudentWorkspace.mockImplementation(async (code, id) => workspace(id));
    await mount();
    expect(gate.fetchStudentWorkspace).toHaveBeenCalledTimes(1);
    expect(rendered().status).toBe('ready');
    await advance(40_000);
    expect(gate.fetchStudentWorkspace).toHaveBeenCalledTimes(1);
    await advance(40_000);
    expect(gate.fetchStudentWorkspace).toHaveBeenCalledTimes(2);
    visibility = 'hidden';
    await act(async () => document.dispatchEvent(new Event('visibilitychange')));
    await advance(10 * 60_000);
    expect(gate.fetchStudentWorkspace).toHaveBeenCalledTimes(2);
    visibility = 'visible';
    await act(async () => document.dispatchEvent(new Event('visibilitychange')));
    await flush();
    expect(gate.fetchStudentWorkspace).toHaveBeenCalledTimes(3);
  });

  it('still loads once when the portal opens in a hidden tab, then pauses polling', async () => {
    visibility = 'hidden';
    gate.fetchStudentWorkspace.mockImplementation(async (code, id) => workspace(id));
    await mount();
    expect(gate.fetchStudentWorkspace).toHaveBeenCalledTimes(1);
    expect(rendered().status).toBe('ready');
    await advance(10 * 60_000);
    expect(gate.fetchStudentWorkspace).toHaveBeenCalledTimes(1);
    latest.refreshWorkspace();
    await flush();
    expect(gate.fetchStudentWorkspace).toHaveBeenCalledTimes(2);
  });

  it('waits for Retry-After after a 429 and keeps the last good data', async () => {
    gate.fetchStudentWorkspace
      .mockResolvedValueOnce(workspace('s1', { currentProgressPercent: 40 }))
      .mockRejectedValueOnce(Object.assign(new Error('bận'), { status: 429, code: 'RATE_LIMITED', retryAfter: 300 }))
      .mockResolvedValue(workspace('s1', { currentProgressPercent: 45 }));
    await mount();
    await advance(75_000);
    expect(gate.fetchStudentWorkspace).toHaveBeenCalledTimes(2);
    expect(rendered().student.currentProgressPercent).toBe(40);
    await advance(250_000);
    expect(gate.fetchStudentWorkspace).toHaveBeenCalledTimes(2);
    await advance(60_000);
    expect(gate.fetchStudentWorkspace).toHaveBeenCalledTimes(3);
    expect(rendered().student.currentProgressPercent).toBe(45);
  });

  it('ignores a late answer for the previous student after switching names', async () => {
    let releaseOld;
    gate.fetchStudentWorkspace.mockImplementation((code, id) => {
      if (id === 's1') {
        return new Promise((resolve) => {
          releaseOld = () => resolve(workspace('s1', { projectNameStatus: 'approved', projectName: 'Cũ' }));
        });
      }
      return Promise.resolve(workspace('s2'));
    });
    await mount();
    await act(async () => latest.selectStudent({ id: 's2', fullName: 'Binh' }));
    await flush();
    await act(async () => releaseOld());
    await flush();
    const shown = rendered().student;
    expect(shown.id).toBe('s2');
    expect(shown.projectName).toBeUndefined();
    expect(shown.projectNameStatus).toBe('');
  });

  it('drops a remembered name the server no longer has, but keeps it on network errors', async () => {
    gate.fetchStudentWorkspace.mockRejectedValueOnce(Object.assign(new Error('mạng'), { code: 'NETWORK' }));
    await mount();
    expect(localStorage.getItem('student:WEB1')).toBe('s1');
    expect(rendered().status).toBe('error');
    gate.fetchStudentWorkspace.mockRejectedValueOnce(Object.assign(new Error('mất'), { status: 403, code: 'STUDENT_NOT_FOUND' }));
    await act(async () => latest.refreshWorkspace());
    await flush();
    await flush();
    expect(localStorage.getItem('student:WEB1')).toBeNull();
    expect(gate.fetchClassRoster).toHaveBeenCalledTimes(2);
  });
});
