// @vitest-environment happy-dom
import { act, createElement, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useMiniGameAttendance } from './useMiniGameAttendance.js';

vi.mock('../../../ui/components/Toast.jsx', () => ({
  useToast: () => ({ error: vi.fn(), success: vi.fn() }),
}));

vi.mock('../../../services/students.service.js', () => ({
  listActiveStudentsByClass: vi.fn(),
}));

vi.mock('../../../services/minigameAttendance.service.js', () => ({
  fetchMinigameAttendance: vi.fn(),
  saveMinigameAttendance: vi.fn(async () => {}),
  subscribeMinigameAttendance: vi.fn(() => () => {}),
}));

const { listActiveStudentsByClass } = await import('../../../services/students.service.js');
const { fetchMinigameAttendance } = await import('../../../services/minigameAttendance.service.js');

function Harness() {
  const [classCode, setClassCode] = useState('A');
  const { rosterPresentIds } = useMiniGameAttendance(classCode);
  return createElement(
    'div',
    null,
    createElement('output', null, [...rosterPresentIds].join(',')),
    createElement('button', { type: 'button', onClick: () => setClassCode('B') }, 'switch'),
  );
}

describe('useMiniGameAttendance', () => {
  let root;
  let host;

  afterEach(() => {
    act(() => root?.unmount());
    host?.remove();
    sessionStorage.clear();
    vi.clearAllMocks();
  });

  it('keeps an explicit empty server roster instead of session storage', async () => {
    sessionStorage.setItem('minigame-present:A', JSON.stringify(['a1']));
    listActiveStudentsByClass.mockResolvedValue([{ id: 'a1', fullName: 'An' }]);
    fetchMinigameAttendance.mockResolvedValue({ presentStudentIds: [] });
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
    await act(async () => {
      root.render(createElement(Harness));
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect(host.querySelector('output').textContent).toBe('');
  });

  it('ignores a slow roster from the class that was just left', async () => {
    let releaseA;
    listActiveStudentsByClass.mockImplementation((code) => {
      if (code === 'A') {
        return new Promise((resolve) => {
          releaseA = () => resolve([{ id: 'a1', fullName: 'An' }]);
        });
      }
      return Promise.resolve([{ id: 'b1', fullName: 'Binh' }]);
    });
    fetchMinigameAttendance.mockImplementation(async (code) => (
      code === 'B' ? { presentStudentIds: ['b1'] } : { presentStudentIds: ['a1'] }
    ));
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
    await act(async () => {
      root.render(createElement(Harness));
    });
    await act(async () => {
      host.querySelector('button').click();
    });
    await act(async () => {
      await Promise.resolve();
    });
    await act(async () => {
      releaseA();
      await Promise.resolve();
    });
    expect(host.querySelector('output').textContent).toBe('b1');
  });
});
