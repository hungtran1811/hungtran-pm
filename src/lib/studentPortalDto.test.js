import { describe, expect, it } from 'vitest';
import {
  WORKSPACE_KEYS,
  applyLinkPatch,
  pickWorkspaceDto,
  publicClassDtoKeys,
  publicCourseHistoryKeys,
  toPublicClassDto,
  toPublicRosterStudent,
  toPublicWorkspaceDto,
} from './studentPortalDto.js';

describe('student portal DTOs', () => {
  it('returns only the class allowlist, including nested history', () => {
    const dto = toPublicClassDto({
      classCode: 'WEB-1',
      className: 'Web',
      status: 'active',
      hidden: false,
      studentAccessCode: 'SECRET',
      driveFolderId: 'folder',
      curriculumProgramId: 'web',
      curriculumPhase: 'learning',
      curriculumCurrentSession: 2,
      finalMode: 'project',
      courseHistory: [{
        programId: 'old',
        programName: 'Cũ',
        sessionsTaught: 4,
        totalSessions: 8,
        finalMode: 'project',
        startedAt: '2026-01-01T00:00:00.000Z',
        endedAt: '2026-02-01T00:00:00.000Z',
        privateNote: 'no',
      }],
    }, 'WEB-1');
    expect(Object.keys(dto).sort()).toEqual([...publicClassDtoKeys()].sort());
    expect(Object.keys(dto.courseHistory[0]).sort()).toEqual([...publicCourseHistoryKeys()].sort());
    expect(JSON.stringify(dto)).not.toContain('SECRET');
    expect(JSON.stringify(dto)).not.toContain('folder');
  });

  it('returns a roster row with only id and fullName', () => {
    expect(toPublicRosterStudent('s1', 'An')).toEqual({ id: 's1', fullName: 'An' });
  });

  it('returns the current-course workspace and drops history, reports and notes', () => {
    const dto = toPublicWorkspaceDto({
      id: 's1',
      fullName: 'An',
      projectName: 'SiteDaDuyet',
      projectNameStatus: 'approved',
      projectNameSubmission: '',
      projectTopic: 'ChuDe',
      projectProblemSolution: 'Van de',
      projectPlannedFeatures: 'Tinh nang',
      currentProgressPercent: 47,
      currentStage: 'Xây dựng sản phẩm',
      currentStatus: 'Đang làm',
      projectGithubUrl: 'https://github.com/example/repo',
      projectNameReviewNote: 'Ổn',
      currentDifficulties: 'khó',
      pastCourses: [{ programId: 'old' }],
      latestReportId: 'report-secret',
      lastReportedAt: '2026-01-01T00:00:00.000Z',
    });
    expect(Object.keys(dto).sort()).toEqual([...WORKSPACE_KEYS].sort());
    expect(dto).toMatchObject({
      id: 's1',
      fullName: 'An',
      projectName: 'SiteDaDuyet',
      projectNameStatus: 'approved',
      projectTopic: 'ChuDe',
      currentProgressPercent: 47,
      projectGithubUrl: 'https://github.com/example/repo',
    });
    const text = JSON.stringify(dto);
    for (const secret of ['report-secret', '2026-01-01', 'pastCourses', 'currentDifficulties', 'latestReportId']) {
      expect(text).not.toContain(secret);
    }
  });

  it('keeps only allowlisted workspace keys on the client', () => {
    expect(pickWorkspaceDto({
      id: 's1',
      fullName: 'An',
      projectName: 'SiteDaDuyet',
      projectNameStatus: 'approved',
      currentProgressPercent: 90,
      latestReportId: 'r1',
      pastCourses: [{ programId: 'old' }],
      canSubmitReport: true,
    })).toEqual({
      id: 's1',
      fullName: 'An',
      projectName: 'SiteDaDuyet',
      projectNameStatus: 'approved',
      currentProgressPercent: 90,
    });
    expect(pickWorkspaceDto(null)).toEqual({});
  });

  it('keeps stored links when a report sends blanks', () => {
    const next = applyLinkPatch(
      { projectGithubUrl: 'https://github.com/a/b' },
      { github: '', canva: 'https://www.canva.com/design/abc' },
    );
    expect(next.projectGithubUrl).toBe('https://github.com/a/b');
    expect(next.projectCanvaUrl).toBe('https://www.canva.com/design/abc');
  });

  it('clears a link only when that key is explicitly confirmed', () => {
    const next = applyLinkPatch(
      { projectGithubUrl: 'https://github.com/a/b' },
      { github: '' },
      ['github'],
    );
    expect(next.projectGithubUrl).toBe('');
  });
});