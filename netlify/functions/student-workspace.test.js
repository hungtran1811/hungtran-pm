import { describe, expect, it } from 'vitest';
import { safeReport, safeStudent } from './student-workspace.js';

function snapshot(data, id = 'student-1') {
  return { id, data: () => data };
}

describe('student-workspace DTO', () => {
  it('returns current student fields without past course history', () => {
    const result = safeStudent(snapshot({
      fullName: 'An Nguyen',
      active: true,
      classId: 'WEB1',
      pastCourses: [{ projectName: 'Old project', links: { github: 'https://old.example' } }],
      currentProgressPercent: 40,
      projectGithubUrl: 'https://new.example',
    }));

    expect(result).toMatchObject({
      id: 'student-1',
      fullName: 'An Nguyen',
      currentProgressPercent: 40,
      projectGithubUrl: 'https://new.example',
    });
    expect(result).not.toHaveProperty('pastCourses');
  });

  it('returns report data scoped to the current class response', () => {
    const result = safeReport(snapshot({
      classCode: 'WEB1',
      studentId: 'student-1',
      projectName: 'New project',
      progressPercent: 55,
      submittedAt: { toDate: () => new Date('2026-12-21T00:00:00Z') },
    }, 'report-1'));

    expect(result).toMatchObject({
      id: 'report-1',
      classCode: 'WEB1',
      studentId: 'student-1',
      progressPercent: 55,
      submittedAt: '2026-12-21T00:00:00.000Z',
    });
  });
});
