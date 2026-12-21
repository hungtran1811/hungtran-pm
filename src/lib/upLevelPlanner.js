import { normalizeClassLookupInput, preserveClassCode, classShortCodes, classIsLookupEligible } from './classAccessCode.js';
import { classifyCourseScope, filterRecordsByCourse, studentCourseResetValues } from './courseHistory.js';

export const UP_LEVEL_PREVIEW_VERSION = 'up-level-preview-v1';

const CLEARED_STUDENT_FIELDS = ['lastReportedAt', 'lastOpenedAt'];
const MIRROR_STUDENT_FIELDS = ['classId', 'classCode'];
const PRESERVED_STUDENT_FIELDS = ['id', 'fullName', 'fullNameKey', 'active', 'pastCourses', 'createdAt'];
const PROJECT_LINK_FIELDS = ['projectGithubUrl', 'projectCanvaUrl', 'projectSlidesUrl', 'projectOtherUrl'];
const MAX_CLASS_CODE_LENGTH = 100;

function toMillis(value) {
  if (value == null || value === '') return null;
  if (value instanceof Date) return Number.isFinite(value.getTime()) ? value.getTime() : null;
  if (typeof value.toDate === 'function') return toMillis(value.toDate());
  if (typeof value.seconds === 'number') return value.seconds * 1000 + Math.floor((value.nanoseconds || 0) / 1e6);
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const parsed = new Date(value).getTime();
  return Number.isFinite(parsed) ? parsed : null;
}

function isoOrEmpty(value) {
  const ms = toMillis(value);
  return ms == null ? '' : new Date(ms).toISOString();
}

function cleanId(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function sortedUnique(values) {
  return [...new Set(values.filter(Boolean))].sort();
}

/** cyrb53: small, dependency-free, deterministic string hash (not cryptographic). */
export function stableHash(text) {
  const input = String(text);
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const value = 4294967296 * (2097151 & h2) + (h1 >>> 0);
  return value.toString(16).padStart(14, '0');
}

function classKey(classDoc) {
  return normalizeClassLookupInput(classDoc?.classCode || classDoc?.id || '');
}

/**
 * Current course run of a class. A stored `currentCourseRunId` wins; legacy classes get an id
 * derived only from stored fields, so repeated calls on the same data agree.
 */
export function resolveCurrentCourseRunId(classDoc) {
  const stored = cleanId(classDoc?.currentCourseRunId);
  if (stored) return { courseRunId: stored, source: 'stored', basis: 'currentCourseRunId' };
  const code = classKey(classDoc);
  if (!code) return { courseRunId: '', source: 'missing', basis: '' };
  const programId = cleanId(classDoc?.curriculumProgramId);
  const startedAt = isoOrEmpty(classDoc?.currentCourseStartedAt);
  const createdAt = isoOrEmpty(classDoc?.createdAt);
  const basis = startedAt ? 'currentCourseStartedAt' : createdAt ? 'createdAt' : 'classCode';
  const anchor = startedAt || createdAt;
  return {
    courseRunId: `cr-legacy-${stableHash(['current', code, programId, anchor].join('|'))}`,
    source: 'legacy-fallback',
    basis,
  };
}

/**
 * Course runs recorded in `courseHistory`. Ids never depend on the array index, because
 * removing a studied course shifts indexes; identical entries are told apart by occurrence.
 */
export function resolveHistoryCourseRunIds(classDoc) {
  const history = Array.isArray(classDoc?.courseHistory) ? classDoc.courseHistory : [];
  const code = classKey(classDoc);
  const occurrences = new Map();
  return history.map((entry, index) => {
    const programId = cleanId(entry?.programId);
    const startedAt = isoOrEmpty(entry?.startedAt);
    const endedAt = isoOrEmpty(entry?.endedAt);
    const stored = cleanId(entry?.courseRunId);
    if (stored) {
      return { index, courseRunId: stored, source: 'stored', programId, reliableBounds: Boolean(startedAt && endedAt) };
    }
    const key = [code, programId, startedAt, endedAt, Number(entry?.sessionsTaught) || 0].join('|');
    const occurrence = occurrences.get(key) ?? 0;
    occurrences.set(key, occurrence + 1);
    return {
      index,
      courseRunId: `cr-legacy-${stableHash(['history', key, occurrence].join('|'))}`,
      source: 'legacy-fallback',
      programId,
      reliableBounds: Boolean(startedAt && endedAt),
    };
  });
}

export function proposeTargetCourseRunId({ targetClassCode, targetProgramId, sourceCourseRunId }) {
  const code = normalizeClassLookupInput(targetClassCode);
  if (!code || !sourceCourseRunId) return '';
  return `cr-${stableHash(['target', code, cleanId(targetProgramId), sourceCourseRunId].join('|'))}`;
}

function issue(code, message, details) {
  return details === undefined ? { code, message } : { code, message, details };
}

function validateTargetCode(rawCode) {
  const code = preserveClassCode(rawCode);
  if (!code) return { code, error: issue('TARGET_CODE_MISSING', 'Hãy nhập mã lớp đích.') };
  if (code.includes('/') || code === '.' || code === '..' || code.length > MAX_CLASS_CODE_LENGTH) {
    return { code, error: issue('TARGET_CODE_INVALID', 'Mã lớp đích không hợp lệ.', { classCode: code }) };
  }
  return { code, error: null };
}

function belongsToSource(student, sourceKey) {
  return normalizeClassLookupInput(student?.classId || student?.classCode || '') === sourceKey;
}

function hasProjectLink(student) {
  return PROJECT_LINK_FIELDS.some((field) => cleanId(student?.[field]));
}

function recordClassKey(record) {
  return normalizeClassLookupInput(record?.classCode || record?.classId || '');
}

function countInSourceRun(records, sourceClass, sourceKey, scopeReliable) {
  if (!Array.isArray(records)) return { recordCount: null, countReliable: false, rows: [] };
  if (!scopeReliable) return { recordCount: null, countReliable: false, rows: [] };
  const own = records.filter((record) => recordClassKey(record) === sourceKey);
  const rows = filterRecordsByCourse(own, sourceClass, 'current', (record) => record?.submittedAt);
  return { recordCount: rows.length, countReliable: true, rows };
}

function archiveEntry(sourceCourseRunId, collection, sourceClassCode, counts) {
  return {
    sourceScope: 'source-course-run',
    access: 'admin-only',
    preserved: true,
    sourceCourseRunId,
    location: { collection, classCode: sourceClassCode },
    recordCount: counts.recordCount,
    countReliable: counts.countReliable,
  };
}

function selectStudents(sourceStudents, selectedStudentIds, blockers) {
  const activeIds = sortedUnique(sourceStudents.filter((s) => s.active !== false).map((s) => cleanId(s.id)));
  const inactiveIds = sortedUnique(sourceStudents.filter((s) => s.active === false).map((s) => cleanId(s.id)));
  const explicit = Array.isArray(selectedStudentIds);
  let selectedIds = activeIds;
  if (explicit) {
    const requested = sortedUnique(selectedStudentIds.map(cleanId));
    const known = new Set([...activeIds, ...inactiveIds]);
    const unknown = requested.filter((id) => !known.has(id));
    const inactive = requested.filter((id) => inactiveIds.includes(id));
    if (unknown.length) {
      blockers.push(issue('SELECTION_UNKNOWN_STUDENT', 'Danh sách chọn có học sinh không thuộc lớp nguồn.', { studentIds: unknown }));
    }
    if (inactive.length) {
      blockers.push(issue('SELECTION_INCLUDES_INACTIVE', 'Học sinh đã nghỉ không được chọn để lên lớp.', { studentIds: inactive }));
    }
    selectedIds = requested.filter((id) => activeIds.includes(id));
  }
  const selected = new Set(selectedIds);
  const excludedIds = sortedUnique([...inactiveIds, ...activeIds.filter((id) => !selected.has(id))]);
  return {
    mode: explicit ? 'explicit-active' : 'all-active',
    selectedStudentIds: selectedIds,
    inactiveStudentIds: inactiveIds,
    excludedStudentIds: excludedIds,
    selectedCount: selectedIds.length,
    inactiveCount: inactiveIds.length,
    excludedCount: excludedIds.length,
  };
}

/**
 * Pure Up Level planner. Describes a future operation only: it performs no I/O, writes nothing,
 * and returns the same preview for the same input.
 */
export function planUpLevel({
  sourceClass = null,
  sourceProgram = null,
  target = {},
  targetProgram = null,
  students = [],
  existingClasses = [],
  history,
  selectedStudentIds,
} = {}) {
  const blockers = [];
  const warnings = [];

  const sourceClassCode = preserveClassCode(sourceClass?.classCode || sourceClass?.id || '');
  const sourceKey = normalizeClassLookupInput(sourceClassCode);
  const sourceStatus = sourceClass ? sourceClass.status ?? 'active' : '';
  const sourceProgramId = cleanId(sourceClass?.curriculumProgramId);

  if (!sourceClass || !sourceKey) {
    blockers.push(issue('SOURCE_MISSING', 'Không tìm thấy lớp nguồn.'));
  } else {
    if (sourceStatus !== 'active') {
      blockers.push(issue('SOURCE_NOT_ACTIVE', 'Chỉ lên lớp từ lớp đang vận hành.', { status: sourceStatus }));
    }
    if (sourceClass.hidden === true) {
      blockers.push(issue('SOURCE_HIDDEN', 'Lớp nguồn đang ẩn nên không đủ điều kiện lên lớp.'));
    }
    if (cleanId(sourceClass.nextClassCode)) {
      blockers.push(
        issue('SOURCE_ALREADY_UPLEVELED', 'Lớp nguồn đã có lớp kế tiếp.', { nextClassCode: cleanId(sourceClass.nextClassCode) }),
      );
    }
    if (!sourceProgramId) {
      blockers.push(issue('SOURCE_PROGRAM_MISSING', 'Lớp nguồn chưa gắn chương trình học.'));
    } else if (sourceProgram && cleanId(sourceProgram.id) && cleanId(sourceProgram.id) !== sourceProgramId) {
      blockers.push(
        issue('SOURCE_PROGRAM_MISMATCH', 'Chương trình truyền vào không khớp lớp nguồn.', {
          classProgramId: sourceProgramId,
          programId: cleanId(sourceProgram.id),
        }),
      );
    }
  }

  const sourceRun = sourceClass ? resolveCurrentCourseRunId(sourceClass) : { courseRunId: '', source: 'missing', basis: '' };
  const historyRuns = sourceClass ? resolveHistoryCourseRunIds(sourceClass) : [];
  if (sourceRun.source === 'legacy-fallback') {
    if (sourceRun.basis === 'classCode') {
      blockers.push(
        issue('LEGACY_COURSE_RUN_ID_UNSAFE', 'Legacy lop thieu du lieu de xac dinh course run on dinh.'),
      );
    }
    warnings.push(
      issue('LEGACY_COURSE_RUN_ID', 'Lớp nguồn chưa có courseRunId; dùng mã suy ra từ dữ liệu hiện có.', {
        courseRunId: sourceRun.courseRunId,
        basis: sourceRun.basis,
      }),
    );
  }
  const currentScope = sourceClass ? classifyCourseScope(sourceClass, 'current') : { status: 'unknown', reliable: false };
  const scopeReliable = currentScope.status !== 'unknown' && currentScope.reliable !== false;
  if (sourceClass && !scopeReliable) {
    warnings.push(
      issue('SOURCE_COURSE_WINDOW_UNRELIABLE', 'Không xác định chắc mốc bắt đầu khóa hiện tại; chưa đếm được bản ghi lịch sử.', {
        reason: currentScope.reason || 'unknown',
      }),
    );
  }

  const currentSession = Number(sourceClass?.curriculumCurrentSession) || 0;
  const totalSessions = Number(sourceProgram?.totalSessionCount) || 0;
  if (totalSessions > 0 && currentSession < totalSessions) {
    warnings.push(issue('EARLY_UP_LEVEL', 'Lớp nguồn chưa dạy hết số buổi của khóa.', { currentSession, totalSessions }));
  }

  const targetCodeCheck = validateTargetCode(target?.classCode);
  const targetClassCode = targetCodeCheck.code;
  const targetKey = normalizeClassLookupInput(targetClassCode);
  if (targetCodeCheck.error) blockers.push(targetCodeCheck.error);
  if (targetKey && sourceKey && targetKey === sourceKey) {
    blockers.push(issue('TARGET_SAME_AS_SOURCE', 'Mã lớp đích phải khác lớp nguồn.'));
  } else if (targetKey && !targetCodeCheck.error) {
    const classes = Array.isArray(existingClasses) ? existingClasses : [];
    const collisions = classes.filter((classDoc) => classKey(classDoc) === targetKey);
    if (collisions.length) {
      blockers.push(
        issue('TARGET_CODE_COLLISION', 'Mã lớp đích đã tồn tại.', {
          classCodes: sortedUnique(collisions.map((classDoc) => preserveClassCode(classDoc.classCode || classDoc.id))),
        }),
      );
    } else {
      const aliasOwners = classes.filter(
        (classDoc) => classIsLookupEligible(classDoc) && classShortCodes(classDoc).includes(targetKey),
      );
      if (aliasOwners.length) {
        warnings.push(
          issue('TARGET_CODE_ALIAS_CONFLICT', 'Mã lớp đích trùng mã ngắn của lớp đang mở.', {
            classCodes: sortedUnique(aliasOwners.map((classDoc) => preserveClassCode(classDoc.classCode || classDoc.id))),
          }),
        );
      }
    }
  }

  const targetClassName = String(target?.className ?? '').trim();
  if (!targetClassName) {
    warnings.push(issue('TARGET_CLASS_NAME_MISSING', 'Lớp đích chưa có tên hiển thị.'));
  }

  const targetProgramId = cleanId(target?.programId);
  if (!targetProgramId || !targetProgram || cleanId(targetProgram.id) !== targetProgramId) {
    blockers.push(issue('TARGET_PROGRAM_MISSING', 'Không tìm thấy chương trình của lớp đích.', { programId: targetProgramId }));
  } else if (targetProgram.active === false) {
    blockers.push(issue('TARGET_PROGRAM_INACTIVE', 'Chương trình của lớp đích đang tắt.', { programId: targetProgramId }));
  } else if (targetProgramId === sourceProgramId) {
    warnings.push(issue('TARGET_SAME_PROGRAM', 'Lớp đích học lại cùng chương trình với lớp nguồn.', { programId: targetProgramId }));
  }

  const studentList = Array.isArray(students) ? students.filter((student) => cleanId(student?.id)) : [];
  const sourceStudents = studentList.filter((student) => belongsToSource(student, sourceKey));
  const outsiders = sortedUnique(
    studentList.filter((student) => !belongsToSource(student, sourceKey)).map((student) => cleanId(student.id)),
  );
  if (outsiders.length) {
    warnings.push(issue('STUDENTS_OUTSIDE_SOURCE', 'Bỏ qua học sinh không thuộc lớp nguồn.', { studentIds: outsiders }));
  }

  const selection = selectStudents(sourceStudents, selectedStudentIds, blockers);
  if (!selection.selectedCount) {
    blockers.push(issue('NO_SELECTED_STUDENTS', 'Chưa có học sinh active nào được chọn để lên lớp.'));
  }
  if (selection.inactiveCount) {
    warnings.push({
      ...issue(
        'INACTIVE_STUDENTS_KEPT',
        'Học sinh đã nghỉ giữ nguyên trạng thái khóa nguồn: không reset tiến độ, không chuyển sang lớp đích.',
        { studentIds: selection.inactiveStudentIds },
      ),
      severity: 'info',
    });
  }

  const sourceCourseRunId = sourceRun.courseRunId;
  const targetCourseRunId = proposeTargetCourseRunId({ targetClassCode, targetProgramId, sourceCourseRunId });

  const reports = countInSourceRun(history?.reports, sourceClass, sourceKey, scopeReliable);
  const submissions = countInSourceRun(history?.submissions, sourceClass, sourceKey, scopeReliable);
  const files = Array.isArray(history?.submissions) && scopeReliable
    ? { recordCount: sortedUnique(submissions.rows.map((row) => cleanId(row?.driveFileId))).length, countReliable: true }
    : { recordCount: null, countReliable: false };
  const projectLinks = { recordCount: sourceStudents.filter(hasProjectLink).length, countReliable: true };

  const resetValues = studentCourseResetValues();
  const requestHash = stableHash(
    JSON.stringify({
      version: UP_LEVEL_PREVIEW_VERSION,
      source: sourceKey,
      sourceCourseRunId,
      target: targetKey,
      targetClassName,
      targetProgramId,
      targetCourseRunId,
      selectionMode: selection.mode,
      selectedStudentIds: selection.selectedStudentIds,
    }),
  );

  return {
    ok: blockers.length === 0,
    version: UP_LEVEL_PREVIEW_VERSION,
    operation: {
      operationId: sourceCourseRunId ? `uplevel-${sourceCourseRunId}` : '',
      requestHash,
      sourceClassCode,
      targetClassCode,
      sourceCourseRunId,
      targetCourseRunId,
    },
    source: {
      classCode: sourceClassCode,
      status: sourceStatus,
      programId: sourceProgramId,
      currentSession,
      totalSessions,
      courseRunId: sourceCourseRunId,
      courseRunIdSource: sourceRun.source,
      historyCourseRuns: historyRuns,
      studentCount: sourceStudents.length,
    },
    target: {
      classCode: targetClassCode,
      programId: targetProgramId,
      className: targetClassName,
      courseRunId: targetCourseRunId,
      initialSession: 0,
      initialProgressPercent: 0,
      initialRecords: { reports: 0, projectLinks: 0, submissions: 0, files: 0 },
    },
    selection,
    archive: {
      reports: archiveEntry(sourceCourseRunId, 'reports', sourceClassCode, reports),
      projectLinks: archiveEntry(sourceCourseRunId, 'students.pastCourses', sourceClassCode, projectLinks),
      submissions: archiveEntry(sourceCourseRunId, 'submissions', sourceClassCode, submissions),
      files: archiveEntry(sourceCourseRunId, 'drive', sourceClassCode, files),
    },
    resetPlan: {
      activeStudentIds: selection.selectedStudentIds,
      inactiveStudentIds: selection.inactiveStudentIds,
      inactivePolicy: 'keep-source-state',
      resetFields: [...Object.keys(resetValues), ...CLEARED_STUDENT_FIELDS],
      resetValues,
      clearedFields: [...CLEARED_STUDENT_FIELDS],
      mirrorFields: MIRROR_STUDENT_FIELDS.map((field) => ({ field, value: targetClassCode })),
      preservedFields: [...PRESERVED_STUDENT_FIELDS],
      appendPastCourse: selection.selectedCount > 0,
    },
    blockers,
    warnings,
    writesWillOccur: false,
    affectedCollections: [
      {
        collection: 'classes',
        documentCount: 2,
        operations: ['create-target-class', 'complete-source-class-with-nextClassCode'],
      },
      {
        collection: 'students',
        documentCount: selection.selectedCount,
        operations: ['append-pastCourses', 'reset-current-course-fields', 'mirror-target-class'],
      },
    ],
  };
}
