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
  'report-secret',
  'past-course-secret',
  'KhoKhanRieng',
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
    pastCourses: [{ programId: 'past-course-secret' }],
    currentDifficulties: 'KhoKhanRieng',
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
    expect(body.student).toMatchObject({
      id: 'a',
      fullName: 'An',
      projectName: 'DuAnBiMat',
      projectNameStatus: 'approved',
      projectTopic: 'ChuDeRieng',
      currentProgressPercent: 73,
    });
    for (const secret of SECRETS) expect(res.body).not.toContain(secret);
  });

  it('returns the signed-in student proposal state and content', async () => {
    store.students.pe = {
      fullName: 'Same Name',
      classId: 'WEB1',
      active: true,
      projectNameStatus: 'pending',
      projectNameSubmission: 'TenCho',
      projectTopic: 'ChuDeCho',
    };
    const res = await call({ classCode: 'WEB1', studentId: 'pe' });
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body).student).toMatchObject({
      projectNameStatus: 'pending',
      projectNameSubmission: 'TenCho',
      projectTopic: 'ChuDeCho',
    });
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
      [{ classCode: 'WEB1', studentId: 'a', role: 'admin', fields: ['latestReportId'] }, 200],
    ];
    for (const [body, status] of cases) {
      const res = await call(body);
      expect(res.statusCode, JSON.stringify(body)).toBe(status);
      if (status !== 200) {
        expect(res.body).not.toContain('DuAnBiMat');
        expect(res.body).not.toContain('ChuDeRieng');
      }
      for (const secret of SECRETS) expect(res.body).not.toContain(secret);
    }
  });

  it('rejects non-POST requests', async () => {
    const res = await handler({ httpMethod: 'GET', headers: {}, queryStringParameters: { classCode: 'WEB1', studentId: 'a' } });
    expect(res.statusCode).toBe(405);
  });
});
