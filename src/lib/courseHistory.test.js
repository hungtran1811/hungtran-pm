import { describe, expect, it } from 'vitest';
import {
  courseWindowContains,
  filterRecordsByCourse,
  planCourseSwitch,
  studentCourseResetValues,
} from './courseHistory.js';

const now = new Date('2026-11-23T12:00:00Z');
const earlier = new Date('2026-06-01T00:00:00Z');

describe('planCourseSwitch', () => {
  it('records the finished course and resets each active student', () => {
    const plan = planCourseSwitch({
      classData: {
        status: 'active',
        curriculumProgramId: 'scratch-basic',
        curriculumCurrentSession: 8,
        finalMode: 'project',
        currentCourseStartedAt: earlier,
        courseHistory: [],
      },
      students: [
        {
          id: 's1',
          active: true,
          projectName: 'Mèo',
          currentProgressPercent: 40,
          projectGithubUrl: 'https://github.com/example/cat',
        },
        { id: 's2', active: false, projectName: 'Ẩn' },
      ],
      nextProgram: { id: 'gamemaker-basic', finalMode: 'project' },
      previousProgramName: 'Scratch Basic',
      previousTotalSessions: 14,
      now,
    });

    expect(plan.ok).toBe(true);
    expect(plan.early).toBe(true);
    expect(plan.classPatch).toMatchObject({
      curriculumProgramId: 'gamemaker-basic',
      curriculumPhase: 'learning',
      curriculumCurrentSession: 0,
      currentCourseStartedAt: now,
    });
    expect(plan.classPatch.courseHistory).toEqual([
      expect.objectContaining({
        programId: 'scratch-basic',
        programName: 'Scratch Basic',
        sessionsTaught: 8,
        totalSessions: 14,
        endedAt: now,
      }),
    ]);
    expect(plan.studentPatches).toHaveLength(1);
    expect(plan.studentPatches[0]).toMatchObject({
      id: 's1',
      projectName: '',
      currentProgressPercent: 0,
      latestReportId: '',
      openedLessonIds: [],
    });
    expect(plan.studentPatches[0].pastCourses[0]).toMatchObject({
      programId: 'scratch-basic',
      projectName: 'Mèo',
      progressPercent: 40,
      links: { github: 'https://github.com/example/cat' },
    });
  });

  it('resets students with the shared reset values and fresh arrays', () => {
    const plan = planCourseSwitch({
      classData: { status: 'active', curriculumProgramId: 'web' },
      students: [{ id: 'a' }, { id: 'b' }],
      nextProgram: { id: 'next' },
      now,
    });
    const { pastCourses: _past, id: _id, ...reset } = plan.studentPatches[0];

    expect(reset).toEqual(studentCourseResetValues());
    expect(plan.studentPatches[0].openedLessonIds).not.toBe(plan.studentPatches[1].openedLessonIds);
  });

  it('rejects the same program and a class that is not active', () => {
    expect(planCourseSwitch({
      classData: { status: 'active', curriculumProgramId: 'web' },
      nextProgram: { id: 'web' },
      now,
    }).ok).toBe(false);
    expect(planCourseSwitch({
      classData: { status: 'completed', curriculumProgramId: 'web' },
      nextProgram: { id: 'next' },
      now,
    }).ok).toBe(false);
  });
});

describe('course windows', () => {
  const classDoc = {
    currentCourseStartedAt: now,
    courseHistory: [{ startedAt: earlier, endedAt: now }],
  };

  it('keeps only records inside the selected course', () => {
    const records = [
      { id: 'old', submittedAt: new Date('2026-07-01T00:00:00Z') },
      { id: 'new', submittedAt: new Date('2026-11-23T13:00:00Z') },
    ];
    expect(filterRecordsByCourse(records, classDoc, 'current', (item) => item.submittedAt).map((item) => item.id))
      .toEqual(['new']);
    expect(filterRecordsByCourse(records, classDoc, '0', (item) => item.submittedAt).map((item) => item.id))
      .toEqual(['old']);
    expect(courseWindowContains(new Date('2026-08-01T00:00:00Z'), earlier, now)).toBe(true);
    expect(courseWindowContains(now, earlier, now)).toBe(false);
  });

  it('keeps current-course records visible when history has no start marker', () => {
    const records = [
      { id: 'old', submittedAt: new Date('2026-05-01T00:00:00Z') },
      { id: 'new', submittedAt: new Date('2026-07-01T00:00:00Z') },
    ];
    const ended = new Date('2026-06-01T00:00:00Z');
    expect(filterRecordsByCourse(records, {
      currentCourseStartedAt: null,
      courseHistory: [{ programId: 'old', endedAt: ended }],
    }, 'current', (item) => item.submittedAt).map((item) => item.id)).toEqual(['new']);
    expect(filterRecordsByCourse(records, {
      currentCourseStartedAt: null,
      courseHistory: [{ programId: 'old' }, { programId: 'older' }],
    }, 'current', (item) => item.submittedAt)).toEqual(records);
    expect(filterRecordsByCourse(records, {
      currentCourseStartedAt: null,
      courseHistory: [{ programId: 'old' }],
    }, '9', (item) => item.submittedAt)).toEqual([]);
    expect(filterRecordsByCourse(records, { courseHistory: [] }, 'current', (item) => item.submittedAt))
      .toEqual(records);
  });
});
