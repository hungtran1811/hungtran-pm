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

  it('keeps class-level game pointers so the portal can still offer Spy/Showdown entry', () => {
    const dto = toPublicClassDto({ classCode: 'WEB-1', activeSpySessionId: 'spy-1', activeShowdownSessionId: 'show-1' });
    expect(dto.activeSpySessionId).toBe('spy-1');
    expect(dto.activeShowdownSessionId).toBe('show-1');
    const empty = toPublicClassDto({ classCode: 'WEB-1', activeSpySessionId: { nested: true } });
    expect(empty.activeSpySessionId).toBeNull();
    expect(empty.activeShowdownSessionId).toBeNull();
  });

  it('returns a roster row with only id and fullName', () => {
    expect(toPublicRosterStudent('s1', 'An')).toEqual({ id: 's1', fullName: 'An' });
  });

  it('returns a workspace without project, progress, report, link, file, or note data', () => {
    const dto = toPublicWorkspaceDto({
      id: 's1',
      fullName: 'An',
      projectName: 'SiteBiMat',
      projectNameStatus: 'approved',
      projectNameSubmission: 'SiteBiMat',
      projectTopic: 'ChuDeRieng',
      currentProgressPercent: 47,
      currentStage: 'GiaiDoanRieng',
      currentStatus: 'Cần hỗ trợ',
      projectGithubUrl: 'https://github.com/secret/repo',
      projectNameReviewNote: 'riêng',
      currentDifficulties: 'khó',
      pastCourses: [{ programId: 'old' }],
      latestReportId: 'report-secret',
      lastReportedAt: '2026-01-01T00:00:00.000Z',
    });
    expect(WORKSPACE_KEYS).toEqual(['id', 'fullName']);
    expect(dto).toEqual({ id: 's1', fullName: 'An' });
    const text = JSON.stringify(dto);
    for (const secret of ['SiteBiMat', 'ChuDeRieng', '47', 'GiaiDoanRieng', 'Cần hỗ trợ', 'github.com', 'riêng', 'report-secret', '2026-01-01', 'approved', 'projectStep', 'canSubmit']) {
      expect(text).not.toContain(secret);
    }
  });

  it('returns the same workspace whatever the proposal state', () => {
    const states = [
      { projectNameStatus: 'approved', projectName: 'A' },
      { projectNameStatus: 'pending', projectNameSubmission: 'B' },
      { projectNameStatus: 'rejected', projectNameReviewNote: 'C' },
      { projectName: 'Legacy app' },
      {},
    ];
    const outputs = states.map((state) => JSON.stringify(toPublicWorkspaceDto({ id: 's1', fullName: 'An', ...state })));
    expect(new Set(outputs).size).toBe(1);
  });

  it('keeps only allowlisted workspace keys on the client', () => {
    expect(pickWorkspaceDto({
      id: 's1',
      fullName: 'An',
      projectStep: 'pending',
      canSubmitProposal: true,
      canSubmitReport: false,
      canSubmitFiles: true,
      projectName: 'leak',
      currentProgressPercent: 90,
      latestReportId: 'r1',
    })).toEqual({ id: 's1', fullName: 'An' });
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
