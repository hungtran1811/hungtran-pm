import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeFirestore, postEvent } from '../functions/_lib/fakeFirestore.testutil.js';
import { WORKSPACE_KEYS, publicClassDtoKeys } from '../../src/lib/studentPortalDto.js';

let db;
vi.mock('../functions/_lib/firebaseAdmin.js', () => ({ getAdminDb: () => db }));

const { handler } = await import('../functions/student-workspace.js');
const { resetRateLimits } = await import('../functions/_lib/rateLimit.js');

beforeEach(() => {
  resetRateLimits();
  db = createFakeFirestore({
    'classes/WEB-1': {
      classCode: 'WEB-1',
      status: 'active',
      hidden: false,
      studentAccessCode: 'WEB12',
      driveFolderId: 'folder-secret',
      curriculumPhase: 'learning',
    },
    'classes/OLD-1': { classCode: 'OLD-1', status: 'archived', hidden: true },
    'students/s1': {
      fullName: 'An',
      classId: 'WEB-1',
      active: true,
      projectNameReviewNote: 'riêng',
      projectGithubUrl: 'https://github.com/private/repo',
      pastCourses: [{ programId: 'old' }],
      currentDifficulties: 'riêng',
      latestReportId: 'r1',
    },
    'students/off': { fullName: 'Off', classId: 'WEB-1', active: false },
  });
});

async function call(body) {
  const res = await handler(postEvent(body));
  return { status: res.statusCode, body: JSON.parse(res.body) };
}

describe('student-workspace', () => {
  it('returns the class and student allowlists in one response', async () => {
    const res = await call({ classCode: 'WEB-1', studentId: 's1' });
    expect(res.status).toBe(200);
    expect(Object.keys(res.body).sort()).toEqual(['class', 'student']);
    expect(Object.keys(res.body.class).sort()).toEqual([...publicClassDtoKeys()].sort());
    expect(Object.keys(res.body.student).sort()).toEqual([...WORKSPACE_KEYS].sort());
    const text = JSON.stringify(res.body);
    for (const secret of ['WEB12', 'folder-secret', 'riêng', 'github.com/private', 'pastCourses', 'r1']) {
      expect(text).not.toContain(secret);
    }
  });

  it('reports a removed student and a closed class with codes the portal can act on', async () => {
    expect((await call({ classCode: 'WEB-1', studentId: 'off' })).body.code).toBe('STUDENT_NOT_FOUND');
    expect((await call({ classCode: 'OLD-1', studentId: 's1' })).body.code).toBe('CLASS_CLOSED');
  });

  it('rejects path-like student ids', async () => {
    expect((await call({ classCode: 'WEB-1', studentId: 'x/reports/y' })).status).toBe(400);
    expect((await call({ classCode: 'WEB-1', studentId: '../s1' })).status).toBe(400);
  });
});
