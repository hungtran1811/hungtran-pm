import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { consumeRateLimit, PORTAL_LIMITS, resetRateLimits } from './rateLimit.js';
import {
  REFRESH_AWAITING_MS,
  REFRESH_BASE_MS,
  nextRefreshDelay,
} from '../../../src/features/student-portal/refreshPolicy.js';

const WINDOW_MS = 10 * 60 * 1000;
const IP = '203.0.113.7';

/**
 * Replays the portal request policy for one shared school IP over one
 * 10 minute window: entry, picker, workspace polling, focus refreshes,
 * lesson opens and a report. Returns the number of 429 answers.
 */
function simulateClass(students, { awaitingShare = 0.5, focusRefreshes = 4, reloads = 1 } = {}) {
  const limits = PORTAL_LIMITS;
  const events = [];
  for (let s = 0; s < students; s += 1) {
    const start = (s * 7_000) % 120_000;
    const studentId = `s${s}`;
    for (let r = 0; r <= reloads; r += 1) {
      const at = start + r * 240_000;
      events.push({ at, key: 'class-resolve', limit: limits.classResolve.ip });
      events.push({ at, key: 'class-context', limit: limits.classContext.ip });
      events.push({ at, key: 'class-roster', limit: limits.classRoster.ip });
    }
    const awaiting = s < students * awaitingShare;
    const interval = awaiting ? REFRESH_AWAITING_MS : REFRESH_BASE_MS;
    for (let at = start; at < WINDOW_MS; at += interval * 0.8) {
      events.push({ at, key: 'student-workspace', limit: limits.workspace.ip, studentId, studentLimit: limits.workspace.student });
    }
    for (let f = 0; f < focusRefreshes; f += 1) {
      events.push({ at: start + 30_000 + f * 120_000, key: 'student-workspace', limit: limits.workspace.ip, studentId, studentLimit: limits.workspace.student });
    }
    for (let l = 0; l < 12; l += 1) {
      events.push({ at: start + l * 45_000, key: 'student-action', limit: limits.action.ip, studentId, action: 'record-lesson' });
    }
    events.push({ at: start + 300_000, key: 'student-action', limit: limits.action.ip, studentId, action: 'submit-report' });
  }
  events.sort((a, b) => a.at - b.at);
  let denied = 0;
  const base = Date.parse('2026-12-15T01:00:00Z');
  for (const event of events) {
    vi.setSystemTime(base + event.at);
    let allowed = consumeRateLimit(`${event.key}:ip:${IP}`, { max: event.limit }).allowed;
    if (allowed && event.studentLimit) {
      allowed = consumeRateLimit(`${event.key}:student:${event.studentId}`, { max: event.studentLimit }).allowed;
    }
    if (allowed && event.action) {
      allowed = consumeRateLimit(`student-action:${event.action}:${event.studentId}`, {
        max: limits.action.student[event.action],
      }).allowed;
    }
    if (!allowed) denied += 1;
  }
  return { denied, requests: events.length };
}

beforeEach(() => {
  vi.useFakeTimers();
  resetRateLimits();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('shared school IP budget', () => {
  it('shows the V0.2 policy would have rate limited a class of 20', () => {
    const v02 = { context: 40, roster: 40, workspace: 60, action: 40 };
    const events = [];
    for (let s = 0; s < 20; s += 1) {
      const start = (s * 7_000) % 120_000;
      events.push({ at: start, key: 'class-context', limit: v02.context });
      events.push({ at: start, key: 'class-roster', limit: v02.roster });
      for (let at = start; at < WINDOW_MS; at += 30_000) {
        events.push({ at, key: 'class-context', limit: v02.context });
        events.push({ at, key: 'student-workspace', limit: v02.workspace });
      }
      for (let l = 0; l < 12; l += 1) {
        events.push({ at: start + l * 45_000, key: 'student-action', limit: v02.action });
      }
    }
    events.sort((a, b) => a.at - b.at);
    const base = Date.parse('2026-12-15T01:00:00Z');
    let denied = 0;
    for (const event of events) {
      vi.setSystemTime(base + event.at);
      if (!consumeRateLimit(`v02:${event.key}:ip:${IP}`, { max: event.limit }).allowed) denied += 1;
    }
    expect(denied).toBeGreaterThan(events.length / 2);
  });

  it.each([2, 5, 10, 20])('serves %i students on one IP without a 429', (students) => {
    expect(simulateClass(students).denied).toBe(0);
  });

  it('still serves two classes of 20 behind the same IP with every student awaiting review', () => {
    expect(simulateClass(40, { awaitingShare: 1 }).denied).toBe(0);
  });

  it('slows a client that keeps guessing class codes', () => {
    let denied = 0;
    for (let i = 0; i < 60; i += 1) {
      const miss = consumeRateLimit(`class-context:miss:${IP}`, { max: PORTAL_LIMITS.classContext.miss });
      if (!miss.allowed) denied += 1;
    }
    expect(denied).toBe(60 - PORTAL_LIMITS.classContext.miss);
  });

  it('polls slower after errors and never before Retry-After', () => {
    const steady = nextRefreshDelay({ random: () => 0.5 });
    expect(steady).toBe(REFRESH_BASE_MS);
    expect(nextRefreshDelay({ awaitingReview: true, random: () => 0.5 })).toBe(REFRESH_AWAITING_MS);
    expect(nextRefreshDelay({ failures: 2, random: () => 0.5 })).toBe(REFRESH_BASE_MS * 4);
    expect(nextRefreshDelay({ failures: 9, random: () => 0.5 })).toBe(10 * 60_000);
    expect(nextRefreshDelay({ retryAfterSeconds: 300, random: () => 0.5 })).toBe(300_000);
  });
});
