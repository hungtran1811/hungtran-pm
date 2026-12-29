import { describe, expect, it } from 'vitest';
import {
  ADMIN_FILE_STATUS,
  ADMIN_REPORT_STATUS,
  LESSON_ACTIVITY_STATUS,
  buildLessonCoverage,
  buildStudentAdminSummary,
  deriveFileStatus,
  deriveReportStatus,
} from './adminReporting.js';

describe('admin reporting view models', () => {
  it('distinguishes missing, stale, submitted, not applicable and unknown reports', () => {
    expect(deriveReportStatus({ applicable: true, report: null })).toBe(ADMIN_REPORT_STATUS.missing);
    expect(deriveReportStatus({ applicable: false })).toBe(ADMIN_REPORT_STATUS.notApplicable);
    expect(deriveReportStatus({ applicable: true, sourceAvailable: false })).toBe(ADMIN_REPORT_STATUS.unknown);
    expect(deriveReportStatus({
      applicable: true,
      expectedLessonKey: 'L03',
      report: { lessonKey: 'L02' },
    })).toBe(ADMIN_REPORT_STATUS.stale);
    expect(deriveReportStatus({
      applicable: true,
      expectedLessonKey: 'L03',
      report: { lessonKey: 'L03' },
    })).toBe(ADMIN_REPORT_STATUS.submitted);
  });

  it('matches files to the selected lesson and preserves unknown source state', () => {
    expect(deriveFileStatus({ applicable: true, expectedLessonKey: 'L03', files: [] }))
      .toBe(ADMIN_FILE_STATUS.missing);
    expect(deriveFileStatus({
      applicable: true,
      expectedLessonKey: 'L03',
      files: [{ lessonKey: 'L03' }],
    })).toBe(ADMIN_FILE_STATUS.submitted);
    expect(deriveFileStatus({ applicable: false, files: [{ lessonKey: 'L03' }] }))
      .toBe(ADMIN_FILE_STATUS.notApplicable);
    expect(deriveFileStatus({ applicable: true, sourceAvailable: false }))
      .toBe(ADMIN_FILE_STATUS.unknown);
  });

  it('reports lesson activity as opened coverage instead of completion', () => {
    const result = buildLessonCoverage(
      { openedLessonIds: ['l1'], lastOpenedLessonId: 'l1', lastOpenedSessionNumber: 1 },
      {
        totalSessionCount: 3,
        lessons: [
          { id: 'l1', sessionNumber: 1 },
          { id: 'l2', sessionNumber: 2 },
          { id: 'l3', sessionNumber: 3 },
        ],
      },
    );
    expect(result.status).toBe(LESSON_ACTIVITY_STATUS.known);
    expect(result.totalLessons).toBe(3);
    expect(result.openedLessons).toBe(1);
    expect(result.coveragePercent).toBe(33);
  });

  it('marks missing lesson indexes as unknown coverage', () => {
    expect(buildLessonCoverage({ openedLessonIds: ['l1'] }, { totalSessionCount: 3 }).coveragePercent)
      .toBeNull();
  });

  it('combines existing student fields with report and file statuses', () => {
    const summary = buildStudentAdminSummary({
      student: {
        id: 's1',
        fullName: 'An',
        classCode: 'P1',
        currentStatus: 'Đang làm',
        currentProgressPercent: 40,
        openedLessonIds: ['l1'],
      },
      classDoc: {
        classCode: 'P1',
        curriculumPhase: 'final',
        finalMode: 'project',
        curriculumCurrentSession: 1,
      },
      program: { id: 'p', lessons: [{ id: 'l1', content: 'x' }] },
      reports: [{ lessonKey: 'L01', submittedAt: new Date('2026-12-28T08:00:00Z') }],
      driveFiles: [{ lessonKey: 'L01' }],
      driveEnabled: true,
    });
    expect(summary.reportStatus).toBe(ADMIN_REPORT_STATUS.submitted);
    expect(summary.fileStatus).toBe(ADMIN_FILE_STATUS.submitted);
    expect(summary.lessonCoverage.coveragePercent).toBe(100);
    expect(summary.currentProgressPercent).toBe(40);
  });
});
