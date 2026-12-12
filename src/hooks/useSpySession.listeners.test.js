// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useSpySession } from './useSpySession.js';

const sessionHandlers = [];
const participantSubs = [];

vi.mock('../services/spy.service.js', () => ({
  subscribeSpySession: vi.fn((sessionId, onData) => {
    sessionHandlers.push({ sessionId, onData });
    onData({
      id: sessionId,
      status: 'lobby',
      mode: 'classic',
      presentStudentIds: ['b', 'a'],
      speakerIndex: 0,
    });
    return vi.fn();
  }),
  subscribeSpyParticipantsByIds: vi.fn((sessionId, ids, onData) => {
    const unsub = vi.fn();
    participantSubs.push({ sessionId, ids: [...ids], onData, unsub });
    onData(ids.map((id) => ({ id, studentName: id })));
    return unsub;
  }),
  subscribeSpyParticipants: vi.fn(() => vi.fn()),
  subscribeSpyVotes: vi.fn(() => vi.fn()),
  subscribeCrewTaskProgress: vi.fn(() => vi.fn()),
  syncSpyClassPointer: vi.fn(async () => {}),
  getSpySessionResults: vi.fn(async () => null),
  getCurrentSpeaker: () => null,
  getActiveParticipants: (rows) => rows,
  tallySpyVotes: () => ({ tally: [], topCandidates: [], topCount: 0 }),
}));

const { subscribeSpyParticipantsByIds } = await import('../services/spy.service.js');

function Probe({ sessionId }) {
  const { participants } = useSpySession(sessionId);
  return createElement('output', null, participants.map((row) => row.studentName).join(','));
}

describe('useSpySession listeners', () => {
  let root;
  let host;

  afterEach(() => {
    act(() => root?.unmount());
    host?.remove();
    sessionHandlers.length = 0;
    participantSubs.length = 0;
    subscribeSpyParticipantsByIds.mockClear();
  });

  it('does not resubscribe participants when an unrelated session field changes', async () => {
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
    await act(async () => {
      root.render(createElement(Probe, { sessionId: 's1' }));
    });
    expect(subscribeSpyParticipantsByIds).toHaveBeenCalledTimes(1);

    await act(async () => {
      sessionHandlers[0].onData({
        id: 's1',
        status: 'lobby',
        mode: 'classic',
        presentStudentIds: ['a', 'b'],
        speakerIndex: 4,
      });
    });
    expect(subscribeSpyParticipantsByIds).toHaveBeenCalledTimes(1);
  });

  it('drops a late participant callback after the session changes', async () => {
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
    await act(async () => {
      root.render(createElement(Probe, { sessionId: 's1' }));
    });
    const stale = participantSubs[0];
    await act(async () => {
      root.render(createElement(Probe, { sessionId: 's2' }));
    });
    expect(stale.unsub).toHaveBeenCalled();
    await act(async () => {
      stale.onData([{ id: 'stale', studentName: 'STALE' }]);
    });
    expect(host.textContent).not.toContain('STALE');
    expect(host.textContent).toContain('a');
  });

  it('opens one participant subscription for a 20-person roster', async () => {
    const ids = Array.from({ length: 20 }, (_, index) => `p${index + 1}`);
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
    await act(async () => {
      root.render(createElement(Probe, { sessionId: 's20' }));
    });
    await act(async () => {
      sessionHandlers.find((row) => row.sessionId === 's20').onData({
        id: 's20',
        status: 'lobby',
        mode: 'classic',
        presentStudentIds: ids,
        speakerIndex: 1,
      });
    });
    const matching = participantSubs.filter((row) => row.sessionId === 's20' && row.ids.length === 20);
    expect(matching).toHaveLength(1);
  });

  it('resubscribes when the present roster changes and unsubscribes on unmount', async () => {
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
    await act(async () => {
      root.render(createElement(Probe, { sessionId: 's1' }));
    });
    await act(async () => {
      sessionHandlers[0].onData({
        id: 's1',
        status: 'lobby',
        mode: 'classic',
        presentStudentIds: ['a', 'c'],
        speakerIndex: 0,
      });
    });
    expect(subscribeSpyParticipantsByIds).toHaveBeenCalledTimes(2);
    expect(participantSubs[1].ids).toEqual(['a', 'c']);
    const latest = participantSubs[1].unsub;
    await act(async () => {
      root.unmount();
    });
    root = null;
    expect(latest).toHaveBeenCalled();
  });
});
