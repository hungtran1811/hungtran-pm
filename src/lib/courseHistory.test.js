import { describe, expect, it } from 'vitest';
import {
  classifyCourseScope,
  courseWindowContains,
  filterRecordsByCourse,
} from './courseHistory.js';

const now = new Date('2026-11-23T12:00:00Z');
const earlier = new Date('2026-06-01T00:00:00Z');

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

  it('does not treat a missing course boundary as every record', () => {
    const records = [{ id: 'old' }, { id: 'new' }];
    const manyCourses = {
      currentCourseStartedAt: null,
      courseHistory: [{ programId: 'old' }, { programId: 'older' }],
    };
    expect(filterRecordsByCourse(records, manyCourses, 'current', (item) => item.submittedAt)).toEqual([]);
    expect(filterRecordsByCourse(records, manyCourses, '9', (item) => item.submittedAt)).toEqual([]);
    expect(filterRecordsByCourse(records, { courseHistory: [] }, 'current', (item) => item.submittedAt))
      .toEqual(records);
  });

  it('can keep records visible when the course boundary is unknown', () => {
    const records = [{ id: 'old' }, { id: 'new' }];
    const classDoc = {
      currentCourseStartedAt: null,
      courseHistory: [{ programId: 'old' }],
    };
    expect(filterRecordsByCourse(records, classDoc, 'current', (item) => item.submittedAt, {
      fallbackOnUnknown: true,
    })).toEqual(records);
  });

  it('infers the current read window from the previous course end', () => {
    const previousEnd = new Date('2026-12-22T10:39:15.199Z');
    const records = [
      { id: 'old', submittedAt: new Date('2026-12-21T10:00:00Z') },
      { id: 'current', submittedAt: new Date('2026-12-27T13:45:00Z') },
    ];
    const classDoc = {
      currentCourseStartedAt: null,
      courseHistory: [{ endedAt: previousEnd }],
    };
    const scope = classifyCourseScope(classDoc, 'current');
    expect(scope).toMatchObject({ status: 'current', reliable: false, inferred: true });
    expect(filterRecordsByCourse(records, classDoc, 'current', (item) => item.submittedAt))
      .toEqual([records[1]]);
  });
});
