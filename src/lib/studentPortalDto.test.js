import { describe, expect, it } from 'vitest';
import {
  WORKSPACE_KEYS,
  applyLinkPatch,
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

  it('returns a workspace without links, notes, or past courses', () => {
    const dto = toPublicWorkspaceDto({
      id: 's1',
      fullName: 'An',
      projectName: 'Site',
      projectNameStatus: 'approved',
      projectNameSubmission: 'Site',
      currentProgressPercent: 40,
      currentStage: 'Làm',
      currentStatus: 'Đang làm',
      projectGithubUrl: 'https://github.com/secret/repo',
      projectNameReviewNote: 'riêng',
      currentDifficulties: 'khó',
      pastCourses: [{ programId: 'old' }],
      latestReportId: 'r1',
    }, { status: 'active', hidden: false, finalMode: 'project', curriculumPhase: 'final' });
    expect(Object.keys(dto).sort()).toEqual([...WORKSPACE_KEYS].sort());
    expect(JSON.stringify(dto)).not.toContain('github.com');
    expect(JSON.stringify(dto)).not.toContain('riêng');
    expect(dto.canSubmitReport).toBe(true);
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
