import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  UP_LEVEL_PREVIEW_VERSION,
  planUpLevel,
  proposeTargetCourseRunId,
  resolveCurrentCourseRunId,
  resolveHistoryCourseRunIds,
} from './upLevelPlanner.js';

const started = new Date('2026-06-01T00:00:00Z');
const older = new Date('2026-01-05T00:00:00Z');

function sourceClass(overrides = {}) {
  return {
    classCode: 'WEB1',
    className: 'Lớp Web 1',
    status: 'active',
    hidden: false,
    curriculumProgramId: 'web-basic',
    curriculumCurrentSession: 14,
    currentCourseStartedAt: started,
    createdAt: older,
    courseHistory: [],
    nextClassCode: '',
    ...overrides,
  };
}

const webBasic = { id: 'web-basic', name: 'Web cơ bản', totalSessionCount: 14, active: true };
const webAdvanced = { id: 'web-advanced', name: 'Web nâng cao', totalSessionCount: 14, active: true, finalMode: 'project' };

function students() {
  return [
    {
      id: 's2',
      fullName: 'Binh',
      classId: 'WEB1',
      active: true,
      currentProgressPercent: 80,
      projectGithubUrl: 'https://github.com/example/binh',
    },
    { id: 's1', fullName: 'An', classId: 'WEB1', active: true, currentProgressPercent: 60 },
    { id: 's3', fullName: 'Chi', classId: 'WEB1', active: false, currentProgressPercent: 30 },
  ];
}

function input(overrides = {}) {
  return {
    sourceClass: sourceClass(),
    sourceProgram: webBasic,
    target: { classCode: 'WEB2', className: 'Lớp Web 2', programId: 'web-advanced' },
    targetProgram: webAdvanced,
    students: students(),
    existingClasses: [sourceClass(), { classCode: 'PY1', status: 'active' }],
    history: {
      reports: [
        { id: 'r-old', classId: 'WEB1', classCode: 'WEB1', submittedAt: new Date('2026-03-01T00:00:00Z') },
        { id: 'r-new', classId: 'WEB1', classCode: 'WEB1', submittedAt: new Date('2026-07-01T00:00:00Z') },
        { id: 'r-other', classId: 'PY1', classCode: 'PY1', submittedAt: new Date('2026-07-01T00:00:00Z') },
      ],
      submissions: [
        { id: 'f1', classCode: 'WEB1', driveFileId: 'drive-a', submittedAt: new Date('2026-07-02T00:00:00Z') },
        { id: 'f2', classCode: 'WEB1', driveFileId: 'drive-b', submittedAt: new Date('2026-07-03T00:00:00Z') },
        { id: 'f3', classCode: 'WEB1', driveFileId: 'drive-b', submittedAt: new Date('2026-07-04T00:00:00Z') },
      ],
    },
    ...overrides,
  };
}

function codes(list) {
  return list.map((item) => item.code);
}

describe('planUpLevel', () => {
  it('returns a successful preview for a valid active source class', () => {
    const preview = planUpLevel(input());

    expect(preview.ok).toBe(true);
    expect(preview.version).toBe(UP_LEVEL_PREVIEW_VERSION);
    expect(preview.blockers).toEqual([]);
    expect(preview.operation).toMatchObject({ sourceClassCode: 'WEB1', targetClassCode: 'WEB2' });
    expect(preview.operation.sourceCourseRunId).toMatch(/^cr-legacy-[0-9a-f]{14}$/);
    expect(preview.operation.targetCourseRunId).toMatch(/^cr-[0-9a-f]{14}$/);
    expect(preview.operation.operationId).toBe(`uplevel-${preview.operation.sourceCourseRunId}`);
    expect(preview.source).toMatchObject({
      classCode: 'WEB1',
      status: 'active',
      programId: 'web-basic',
      currentSession: 14,
      totalSessions: 14,
      studentCount: 3,
    });
  });

  it('selects every active student by default', () => {
    const { selection } = planUpLevel(input());

    expect(selection.mode).toBe('all-active');
    expect(selection.selectedStudentIds).toEqual(['s1', 's2']);
    expect(selection.selectedCount).toBe(2);
  });

  it('excludes inactive students from the default selection and reports them', () => {
    const preview = planUpLevel(input());

    expect(preview.selection.inactiveStudentIds).toEqual(['s3']);
    expect(preview.selection.excludedStudentIds).toEqual(['s3']);
    expect(preview.selection).toMatchObject({ inactiveCount: 1, excludedCount: 1 });
    const kept = preview.warnings.find((item) => item.code === 'INACTIVE_STUDENTS_KEPT');
    expect(kept).toMatchObject({ severity: 'info', details: { studentIds: ['s3'] } });
  });

  it('gives inactive students no reset plan and blocks selecting them explicitly', () => {
    const preview = planUpLevel(input());

    expect(preview.resetPlan.activeStudentIds).toEqual(['s1', 's2']);
    expect(preview.resetPlan.activeStudentIds).not.toContain('s3');
    expect(preview.resetPlan.inactiveStudentIds).toEqual(['s3']);
    expect(preview.resetPlan.inactivePolicy).toBe('keep-source-state');
    expect(preview.affectedCollections.find((item) => item.collection === 'students').documentCount).toBe(2);

    const explicit = planUpLevel(input({ selectedStudentIds: ['s1', 's3'] }));
    expect(explicit.ok).toBe(false);
    expect(codes(explicit.blockers)).toContain('SELECTION_INCLUDES_INACTIVE');
    expect(explicit.resetPlan.activeStudentIds).toEqual(['s1']);
  });

  it('supports an explicit active selection without changing the default', () => {
    const preview = planUpLevel(input({ selectedStudentIds: ['s2'] }));

    expect(preview.ok).toBe(true);
    expect(preview.selection).toMatchObject({
      mode: 'explicit-active',
      selectedStudentIds: ['s2'],
      excludedStudentIds: ['s1', 's3'],
      selectedCount: 1,
      excludedCount: 2,
    });
    expect(codes(planUpLevel(input({ selectedStudentIds: ['ghost'] })).blockers)).toContain('SELECTION_UNKNOWN_STUDENT');
  });

  it('resolves the same source courseRunId on repeated calls', () => {
    const first = resolveCurrentCourseRunId(sourceClass());
    const second = resolveCurrentCourseRunId(sourceClass({ currentCourseStartedAt: new Date(started.getTime()) }));
    const fromTimestampShape = resolveCurrentCourseRunId(
      sourceClass({ currentCourseStartedAt: { seconds: started.getTime() / 1000, nanoseconds: 0 } }),
    );

    expect(first.courseRunId).toBe(second.courseRunId);
    expect(first.courseRunId).toBe(fromTimestampShape.courseRunId);
    expect(first.courseRunId).toBe(resolveCurrentCourseRunId(sourceClass({ classCode: 'web1' })).courseRunId);
    expect(planUpLevel(input()).operation.sourceCourseRunId).toBe(planUpLevel(input()).operation.sourceCourseRunId);
    expect(resolveCurrentCourseRunId(sourceClass({ currentCourseRunId: 'cr-stored-1' }))).toEqual({
      courseRunId: 'cr-stored-1',
      source: 'stored',
      basis: 'currentCourseRunId',
    });
  });

  it('never derives a courseRunId from the current time', () => {
    const realNow = Date.now;
    try {
      Date.now = () => 1;
      const early = planUpLevel(input());
      Date.now = () => 9_999_999_999_999;
      const late = planUpLevel(input());
      expect(early.operation).toEqual(late.operation);
    } finally {
      Date.now = realNow;
    }
  });

  it('gives legacy course history a deterministic fallback courseRunId', () => {
    const classDoc = sourceClass({
      courseHistory: [
        { programId: 'scratch-basic', startedAt: older, endedAt: started, sessionsTaught: 14 },
        { programId: 'manual', endedAt: started, sessionsTaught: 8 },
        { programId: 'manual', endedAt: started, sessionsTaught: 8 },
        { programId: 'gm', courseRunId: 'cr-stored-gm', endedAt: started },
      ],
    });
    const runs = resolveHistoryCourseRunIds(classDoc);

    expect(runs.map((run) => run.source)).toEqual(['legacy-fallback', 'legacy-fallback', 'legacy-fallback', 'stored']);
    expect(runs[3].courseRunId).toBe('cr-stored-gm');
    expect(runs[0].reliableBounds).toBe(true);
    expect(runs[1].reliableBounds).toBe(false);
    expect(new Set(runs.map((run) => run.courseRunId)).size).toBe(4);
    expect(resolveHistoryCourseRunIds(classDoc)).toEqual(runs);

    const withoutFirst = resolveHistoryCourseRunIds({ ...classDoc, courseHistory: classDoc.courseHistory.slice(1) });
    expect(withoutFirst.map((run) => run.courseRunId)).toEqual(runs.slice(1).map((run) => run.courseRunId));
  });

  it('gives a legacy class without a course start a stable id from stored fields', () => {
    const legacy = sourceClass({ currentCourseStartedAt: null });
    const first = resolveCurrentCourseRunId(legacy);

    expect(first).toMatchObject({ source: 'legacy-fallback', basis: 'createdAt' });
    expect(resolveCurrentCourseRunId(legacy)).toEqual(first);
    expect(resolveCurrentCourseRunId(sourceClass({ currentCourseStartedAt: null, createdAt: null })).basis).toBe('classCode');
  });

  it('blocks a target class code that already exists, ignoring case', () => {
    const preview = planUpLevel(
      input({ existingClasses: [sourceClass(), { classCode: 'web2', status: 'archived' }] }),
    );

    expect(preview.ok).toBe(false);
    expect(preview.blockers.find((item) => item.code === 'TARGET_CODE_COLLISION')).toMatchObject({
      details: { classCodes: ['web2'] },
    });
    expect(codes(planUpLevel(input({ target: { classCode: 'web1', programId: 'web-advanced' } })).blockers))
      .toContain('TARGET_SAME_AS_SOURCE');
    expect(codes(planUpLevel(input({ target: { classCode: '  ', programId: 'web-advanced' } })).blockers))
      .toContain('TARGET_CODE_MISSING');
    expect(codes(planUpLevel(input({ target: { classCode: 'A/B', programId: 'web-advanced' } })).blockers))
      .toContain('TARGET_CODE_INVALID');
  });

  it('blocks a missing or inactive target program', () => {
    expect(codes(planUpLevel(input({ targetProgram: null })).blockers)).toContain('TARGET_PROGRAM_MISSING');
    expect(codes(planUpLevel(input({ target: { classCode: 'WEB2', className: 'x' } })).blockers))
      .toContain('TARGET_PROGRAM_MISSING');
    expect(codes(planUpLevel(input({ targetProgram: { ...webAdvanced, id: 'other' } })).blockers))
      .toContain('TARGET_PROGRAM_MISSING');
    expect(codes(planUpLevel(input({ targetProgram: { ...webAdvanced, active: false } })).blockers))
      .toContain('TARGET_PROGRAM_INACTIVE');
  });

  it('blocks a completed or archived source class', () => {
    for (const status of ['completed', 'archived']) {
      const preview = planUpLevel(input({ sourceClass: sourceClass({ status }) }));
      expect(preview.ok).toBe(false);
      expect(preview.blockers.find((item) => item.code === 'SOURCE_NOT_ACTIVE')).toMatchObject({ details: { status } });
    }
    expect(codes(planUpLevel(input({ sourceClass: null })).blockers)).toContain('SOURCE_MISSING');
  });

  it('blocks a source class that is not eligible for the approved workflow', () => {
    expect(codes(planUpLevel(input({ sourceClass: sourceClass({ hidden: true }) })).blockers)).toContain('SOURCE_HIDDEN');
    expect(codes(planUpLevel(input({ sourceClass: sourceClass({ nextClassCode: 'WEB2' }) })).blockers))
      .toContain('SOURCE_ALREADY_UPLEVELED');
    expect(codes(planUpLevel(input({ sourceClass: sourceClass({ curriculumProgramId: '' }) })).blockers))
      .toContain('SOURCE_PROGRAM_MISSING');
    expect(codes(planUpLevel(input({ students: [] })).blockers)).toContain('NO_SELECTED_STUDENTS');
  });

  it('marks historical reports, links, submissions and files as preserved and Admin-only', () => {
    const preview = planUpLevel(input());

    for (const key of ['reports', 'projectLinks', 'submissions', 'files']) {
      expect(preview.archive[key]).toMatchObject({
        sourceScope: 'source-course-run',
        access: 'admin-only',
        preserved: true,
        sourceCourseRunId: preview.operation.sourceCourseRunId,
      });
    }
    expect(preview.archive.reports).toMatchObject({ recordCount: 2, countReliable: true });
    expect(preview.archive.submissions).toMatchObject({ recordCount: 3, countReliable: true });
    expect(preview.archive.files).toMatchObject({ recordCount: 2, countReliable: true });
    expect(preview.archive.projectLinks).toMatchObject({ recordCount: 1, countReliable: true });
  });

  it('counts only records inside the current course window when the class has history', () => {
    const preview = planUpLevel(
      input({
        sourceClass: sourceClass({
          courseHistory: [{ programId: 'scratch-basic', startedAt: older, endedAt: started, sessionsTaught: 14 }],
        }),
      }),
    );

    expect(preview.archive.reports).toMatchObject({ recordCount: 1, countReliable: true });
    expect(preview.source.historyCourseRuns).toHaveLength(1);
  });

  it('does not guess history counts when the current course window is unknown', () => {
    const preview = planUpLevel(
      input({ sourceClass: sourceClass({ currentCourseStartedAt: null, courseHistory: [{ programId: 'old' }] }) }),
    );

    expect(codes(preview.warnings)).toContain('SOURCE_COURSE_WINDOW_UNRELIABLE');
    expect(preview.archive.reports).toMatchObject({ recordCount: null, countReliable: false, preserved: true });
    expect(preview.archive.files).toMatchObject({ recordCount: null, countReliable: false });
  });

  it('counts current-course records from the latest history end when the class start is missing', () => {
    const preview = planUpLevel(
      input({
        sourceClass: sourceClass({
          currentCourseStartedAt: null,
          courseHistory: [{ programId: 'scratch-basic', endedAt: started, sessionsTaught: 14 }],
        }),
      }),
    );

    expect(preview.archive.reports).toMatchObject({ recordCount: 1, countReliable: true });
    expect(codes(preview.warnings)).not.toContain('SOURCE_COURSE_WINDOW_UNRELIABLE');
  });

  it('starts target progress at zero and lists the fields that reset', () => {
    const preview = planUpLevel(input());

    expect(preview.target).toMatchObject({
      classCode: 'WEB2',
      programId: 'web-advanced',
      className: 'Lớp Web 2',
      initialSession: 0,
      initialProgressPercent: 0,
      initialRecords: { reports: 0, projectLinks: 0, submissions: 0, files: 0 },
    });
    expect(preview.resetPlan.resetValues).toMatchObject({ currentProgressPercent: 0, latestReportId: '', openedLessonIds: [] });
    expect(preview.resetPlan.resetFields).toEqual(
      expect.arrayContaining(['currentProgressPercent', 'projectGithubUrl', 'lastReportedAt', 'lastOpenedAt']),
    );
    expect(preview.resetPlan.preservedFields).toEqual(expect.arrayContaining(['id', 'fullName', 'pastCourses']));
    expect(preview.resetPlan.mirrorFields).toEqual([
      { field: 'classId', value: 'WEB2' },
      { field: 'classCode', value: 'WEB2' },
    ]);
  });

  it('is deterministic for identical input regardless of student order', () => {
    const first = planUpLevel(input());
    const second = planUpLevel(input({ students: students().reverse() }));

    expect(second).toEqual(first);
    expect(planUpLevel(input({ target: { classCode: 'WEB3', className: 'Lớp Web 2', programId: 'web-advanced' } }))
      .operation.requestHash).not.toBe(first.operation.requestHash);
    expect(planUpLevel(input({ selectedStudentIds: ['s1'] })).operation.requestHash).not.toBe(first.operation.requestHash);
    expect(proposeTargetCourseRunId({
      targetClassCode: 'web2',
      targetProgramId: 'web-advanced',
      sourceCourseRunId: first.operation.sourceCourseRunId,
    })).toBe(first.operation.targetCourseRunId);
  });

  it('always reports that no write will occur and does not mutate its input', () => {
    const data = input();
    const snapshot = JSON.stringify(data);
    const blocked = planUpLevel(input({ sourceClass: sourceClass({ status: 'archived' }) }));

    expect(planUpLevel(data).writesWillOccur).toBe(false);
    expect(blocked.writesWillOccur).toBe(false);
    expect(JSON.stringify(data)).toBe(snapshot);
    expect(planUpLevel(data).affectedCollections.map((item) => item.collection)).toEqual(['classes', 'students']);
  });

  it('warns about early up level, the same program and students from other classes', () => {
    const preview = planUpLevel(
      input({
        sourceClass: sourceClass({ curriculumCurrentSession: 8 }),
        target: { classCode: 'WEB2', className: '', programId: 'web-basic' },
        targetProgram: webBasic,
        students: [...students(), { id: 's9', classId: 'PY1', active: true }],
      }),
    );

    expect(preview.ok).toBe(true);
    expect(codes(preview.warnings)).toEqual(
      expect.arrayContaining(['EARLY_UP_LEVEL', 'TARGET_SAME_PROGRAM', 'TARGET_CLASS_NAME_MISSING', 'STUDENTS_OUTSIDE_SOURCE']),
    );
    expect(preview.selection.selectedStudentIds).not.toContain('s9');
  });
});

describe('planner isolation', () => {
  const here = dirname(fileURLToPath(import.meta.url));
  const forbiddenImport = /(^firebase|^firebase-admin|^@firebase|googleapis|netlify|\/services\/|\/config\/|\/lib\/firestore\.js$)/;
  const forbiddenApi = /\b(localStorage|sessionStorage|indexedDB|fetch\s*\(|XMLHttpRequest|navigator\.)/;

  function importsOf(file) {
    const source = readFileSync(file, 'utf8');
    const specifiers = [...source.matchAll(/(?:from\s+|import\s*\(\s*)['"]([^'"]+)['"]/g)].map((match) => match[1]);
    return { source, specifiers };
  }

  it('imports no Firestore, Firebase Admin, Netlify, Drive or browser storage code', () => {
    const queue = [resolve(here, 'upLevelPlanner.js')];
    const seen = new Set();
    while (queue.length) {
      const file = queue.shift();
      if (seen.has(file)) continue;
      seen.add(file);
      const { source, specifiers } = importsOf(file);
      expect(source, file).not.toMatch(forbiddenApi);
      for (const specifier of specifiers) {
        expect(specifier.startsWith('.'), `${file} imports package ${specifier}`).toBe(true);
        const target = resolve(dirname(file), specifier);
        expect(target.replaceAll('\\', '/'), `${file} imports ${specifier}`).not.toMatch(forbiddenImport);
        queue.push(target);
      }
    }
    expect([...seen].map((file) => file.replaceAll('\\', '/').split('/src/')[1]).sort()).toEqual([
      'constants/index.js',
      'lib/classAccessCode.js',
      'lib/courseHistory.js',
      'lib/upLevelPlanner.js',
    ]);
  });
});
