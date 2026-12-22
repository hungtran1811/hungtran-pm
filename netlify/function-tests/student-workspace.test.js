import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WORKSPACE_KEYS } from '../../src/lib/studentPortalDto.js';

const store = vi.hoisted(() => ({ students: {}, classes: {} }));

vi.mock('../functions/_lib/appCheck.js', () => ({ requireAppCheck: vi.fn(async () => ({ ok: true })) }));
vi.mock('../functions/_lib/firebaseAdmin.js', () => ({
  getAdminDb: () => ({
    collection: (name) => ({
      doc: (id) => ({
        get: async () => {
          const data = store[name]?.[id];
          return { id, exists: Boolean(data), data: () => data };
        },
      }),
    }),
  }),
}));
vi.mock('../functions/_lib/classRoster.js', () => ({
  loadVisibleClass: vi.fn(async (_db, raw) => {
    const data = store.classes[String(raw || '').trim().toUpperCase()];
    if (!data) return { ok: false, status: 404, error: 'Không tìm thấy lớp.' };
    if (data.hidden || data.status !== 'active') return { ok: false, status: 403, error: 'Lớp này không mở.' };
    return { ok: true, id: data.classCode, data, classCode: data.classCode };
  }),
}));

import { handler } from '../functions/student-workspace.js';

const SECRETS = [
  'DuAnBiMat',
  'ChuDeRieng',
  'GhiChuAdmin',
  'github.com/private',
  'report-secret',
  'Cần hỗ trợ',
  'GiaiDoanRieng',
  '"currentProgressPercent"',
];

function call(body, ip) {
  return handler({
    httpMethod: 'POST',
    headers: { 'x-nf-client-connection-ip': ip || `10.0.0.${Math.floor(Math.random() * 250)}` },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  store.classes = {
    WEB1: { classCode: 'WEB1', status: 'active', hidden: false, finalMode: 'project', curriculumPhase: 'final' },
    WEB2: { classCode: 'WEB2', status: 'active', hidden: false, finalMode: 'project', curriculumPhase: 'final' },
  };
  const privateFields = {
    active: true,
    projectName: 'DuAnBiMat',
    projectNameSubmission: 'DuAnBiMat',
    projectNameStatus: 'approved',
    projectTopic: 'ChuDeRieng',
    projectNameReviewNote: 'GhiChuAdmin',
    projectGithubUrl: 'https://github.com/private/repo',
    currentProgressPercent: 73,
    currentStage: 'GiaiDoanRieng',
    currentStatus: 'Cần hỗ trợ',
    latestReportId: 'report-secret',
  };
  store.students = {
    a: { fullName: 'An', classId: 'WEB1', ...privateFields },
    b: { fullName: 'Binh', classId: 'WEB2', ...privateFields },
  };
});

describe('student-workspace authorization and response allowlist', () => {
  it('returns only the workspace allowlist for a valid student', async () => {
    const res = await call({ classCode: 'WEB1', studentId: 'a' });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(Object.keys(body)).toEqual(['student']);
    expect(Object.keys(body.student).sort()).toEqual([...WORKSPACE_KEYS].sort());
    for (const secret of SECRETS) expect(res.body).not.toContain(secret);
  });

  it('returns no project step or capability flag, identical for every proposal state', async () => {
    const states = {
      ap: { projectNameStatus: 'approved', projectName: 'X1' },
      pe: { projectNameStatus: 'pending', projectNameSubmission: 'X2' },
      re: { projectNameStatus: 'rejected', projectNameReviewNote: 'X3' },
      le: { projectName: 'Legacy app' },
      no: {},
    };
    const shapes = new Set();
    for (const [id, state] of Object.entries(states)) {
      store.students[id] = { fullName: 'Same Name', classId: 'WEB1', active: true, ...state };
      const res = await call({ classCode: 'WEB1', studentId: id });
      expect(res.statusCode).toBe(200);
      for (const word of ['projectStep', 'canSubmit', 'approved', 'pending', 'rejected', 'propose', 'X1', 'X2', 'X3', 'Legacy']) {
        expect(res.body).not.toContain(word);
      }
      const { student } = JSON.parse(res.body);
      expect(student).toEqual({ id, fullName: 'Same Name' });
      shapes.add(JSON.stringify({ ...student, id: '' }));
    }
    expect(shapes.size).toBe(1);
  });

  it('denies a studentId from another class (IDOR)', async () => {
    const res = await call({ classCode: 'WEB1', studentId: 'b' });
    expect(res.statusCode).toBe(403);
    for (const secret of SECRETS) expect(res.body).not.toContain(secret);
  });

  it('denies missing, unknown, and tampered identifiers without leaking data', async () => {
    const cases = [
      [{}, 404],
      [{ classCode: 'WEB1' }, 403],
      [{ classCode: 'WEB1', studentId: 'nope' }, 403],
      [{ classCode: 'NOPE', studentId: 'a' }, 404],
      [{ classCode: 'WEB1', studentId: 'a', role: 'admin', fields: ['projectName'] }, 200],
    ];
    for (const [body, status] of cases) {
      const res = await call(body);
      expect(res.statusCode, JSON.stringify(body)).toBe(status);
      for (const secret of SECRETS) expect(res.body).not.toContain(secret);
    }
  });

  it('rejects non-POST requests', async () => {
    const res = await handler({ httpMethod: 'GET', headers: {}, queryStringParameters: { classCode: 'WEB1', studentId: 'a' } });
    expect(res.statusCode).toBe(405);
  });
});
