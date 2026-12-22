import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { normalizeClassLookupInput } from '../../../src/lib/classAccessCode.js';
import { planUpLevel } from '../../../src/lib/upLevelPlanner.js';
import { studentCourseResetValues } from '../../../src/lib/courseHistory.js';
import { toClassModel, toStudentModel } from '../../../src/models/index.js';

const MAX_STUDENT_WRITES = 450;

export class UpLevelTransactionError extends Error {
  constructor(message, { code = 'UP_LEVEL_FAILED', blockers = [], details } = {}) {
    super(message);
    this.name = 'UpLevelTransactionError';
    this.code = code;
    this.blockers = blockers;
    this.details = details;
  }
}

function operationRef(db, operationId) {
  return db.collection('adminOperations').doc(operationId);
}

function sourceHistoryEntry(source, sourceProgram, sourceCourseRunId, endedAt) {
  return {
    courseRunId: sourceCourseRunId,
    programId: source.curriculumProgramId,
    programName: sourceProgram?.name || source.curriculumProgramId,
    sessionsTaught: Number(source.curriculumCurrentSession) || 0,
    totalSessions: Number(sourceProgram?.totalSessionCount) || Number(source.curriculumCurrentSession) || 0,
    finalMode: source.finalMode === 'exam' ? 'exam' : 'project',
    startedAt: source.currentCourseStartedAt || source.createdAt || null,
    endedAt,
  };
}

function studentHistoryEntry(student, source, sourceProgram, sourceCourseRunId, endedAt) {
  return {
    courseRunId: sourceCourseRunId,
    programId: source.curriculumProgramId,
    programName: sourceProgram?.name || source.curriculumProgramId,
    projectName: student.projectName || '',
    progressPercent: Number(student.currentProgressPercent) || 0,
    links: {
      github: student.projectGithubUrl || '',
      canva: student.projectCanvaUrl || '',
      slides: student.projectSlidesUrl || '',
      other: student.projectOtherUrl || '',
    },
    endedAt,
  };
}

function throwPlanError(plan) {
  const first = plan.blockers?.[0];
  throw new UpLevelTransactionError(first?.message || 'Không thể thực hiện Up Level.', {
    code: first?.code || 'UP_LEVEL_BLOCKED',
    blockers: plan.blockers || [],
  });
}

/**
 * Executes Up Level with every source, target, roster and class collision read inside
 * an Admin SDK transaction. Firestore retries the transaction when a roster member or
 * class query result changes before commit.
 */
export async function executeUpLevelTransaction(db, {
  sourceClassCode,
  targetClassCode,
  targetClassName,
  targetProgramId,
  selectedStudentIds,
  expectedRequestHash,
}) {
  const sourceCode = String(sourceClassCode || '').trim();
  const targetCode = String(targetClassCode || '').trim();
  const requestedIds = Array.isArray(selectedStudentIds) ? selectedStudentIds : undefined;

  return db.runTransaction(async (transaction) => {
    const sourceRef = db.collection('classes').doc(sourceCode);
    const targetRef = db.collection('classes').doc(targetCode);
    const programRef = db.collection('curriculumPrograms').doc(String(targetProgramId || '').trim());
    const sourceSnap = await transaction.get(sourceRef);
    if (!sourceSnap.exists) {
      throw new UpLevelTransactionError('Không tìm thấy lớp nguồn.', { code: 'SOURCE_MISSING' });
    }

    const sourceRaw = sourceSnap.data() || {};
    const source = toClassModel(sourceSnap);
    const operationId = source.currentCourseRunId ? `uplevel-${source.currentCourseRunId}` : '';
    const operationSnap = operationId ? await transaction.get(operationRef(db, operationId)) : null;
    if (operationSnap?.exists) {
      const data = operationSnap.data() || {};
      if (!expectedRequestHash || data.requestHash !== expectedRequestHash) {
        throw new UpLevelTransactionError('Operation này đã được dùng cho một yêu cầu khác.', {
          code: 'OPERATION_REQUEST_MISMATCH',
        });
      }
      return {
        operationId,
        requestHash: data.requestHash,
        sourceCourseRunId: data.sourceCourseRunId || source.currentCourseRunId,
        targetCourseRunId: data.targetCourseRunId || '',
        studentCount: Number(data.studentCount) || 0,
        alreadyCompleted: true,
      };
    }

    const [programSnap, rosterSnap, classesSnap, sourceProgramSnap] = await Promise.all([
      transaction.get(programRef),
      transaction.get(db.collection('students').where('classId', '==', sourceCode)),
      transaction.get(db.collection('classes')),
      sourceRaw.curriculumProgramId
        ? transaction.get(db.collection('curriculumPrograms').doc(sourceRaw.curriculumProgramId))
        : Promise.resolve(null),
    ]);

    if (!programSnap.exists) {
      throw new UpLevelTransactionError('Không tìm thấy chương trình đích.', { code: 'TARGET_PROGRAM_MISSING' });
    }

    const sourceProgram = sourceProgramSnap?.exists
      ? { id: sourceProgramSnap.id, ...sourceProgramSnap.data() }
      : null;
    const targetProgram = { id: programSnap.id, ...programSnap.data() };
    const students = rosterSnap.docs.map(toStudentModel);
    const existingClasses = classesSnap.docs.map((snapshot) => ({ id: snapshot.id, ...snapshot.data() }));
    const plan = planUpLevel({
      sourceClass: source,
      sourceProgram,
      target: {
        classCode: targetCode,
        className: String(targetClassName || '').trim(),
        programId: targetProgramId,
      },
      targetProgram,
      students,
      existingClasses,
      selectedStudentIds: requestedIds,
    });

    if (!plan.ok) throwPlanError(plan);
    if (expectedRequestHash && expectedRequestHash !== plan.operation.requestHash) {
      throw new UpLevelTransactionError('Dữ liệu lớp đã thay đổi. Hãy tải lại và xác nhận lại.', {
        code: 'REQUEST_HASH_MISMATCH',
        details: { expectedRequestHash, actualRequestHash: plan.operation.requestHash },
      });
    }
    if (plan.selection.selectedCount > MAX_STUDENT_WRITES) {
      throw new UpLevelTransactionError('Lớp có quá nhiều học sinh cho một lần Up Level.', { code: 'BATCH_TOO_LARGE' });
    }

    const sourceCourseRunId = plan.operation.sourceCourseRunId;
    const targetCourseRunId = plan.operation.targetCourseRunId;
    const operationTime = Timestamp.now();
    const sourceHistory = Array.isArray(source.courseHistory) ? source.courseHistory : [];
    transaction.set(targetRef, {
      classCode: targetCode,
      className: String(targetClassName || '').trim(),
      status: 'active',
      hidden: false,
      startDate: '',
      endDate: '',
      curriculumProgramId: targetProgram.id,
      curriculumPhase: 'learning',
      curriculumCurrentSession: 0,
      curriculumExerciseVisibleSessions: [],
      finalMode: targetProgram.finalMode === 'exam' ? 'exam' : 'project',
      studentAccessCode: normalizeClassLookupInput(targetCode),
      studentCount: plan.selection.selectedCount,
      previousClassCode: source.classCode,
      currentCourseRunId: targetCourseRunId,
      currentCourseStartedAt: operationTime,
      courseHistory: [],
      cohortId: source.cohortId || '',
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    transaction.update(sourceRef, {
      status: 'completed',
      nextClassCode: targetCode,
      studentCount: Math.max(0, students.length - plan.selection.selectedCount),
      currentCourseRunId: sourceCourseRunId,
      courseHistory: [...sourceHistory, sourceHistoryEntry(source, sourceProgram, sourceCourseRunId, operationTime)],
      completedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    const resetValues = studentCourseResetValues();
    const selected = new Set(plan.selection.selectedStudentIds);
    for (const student of students) {
      if (!selected.has(student.id)) continue;
      transaction.update(db.collection('students').doc(student.id), {
        classId: targetCode,
        classCode: targetCode,
        pastCourses: [
          ...(Array.isArray(student.pastCourses) ? student.pastCourses : []),
          studentHistoryEntry(student, source, sourceProgram, sourceCourseRunId, operationTime),
        ],
        ...resetValues,
        lastReportedAt: FieldValue.delete(),
        lastOpenedAt: FieldValue.delete(),
        updatedAt: FieldValue.serverTimestamp(),
      });
    }
    transaction.set(operationRef(db, plan.operation.operationId), {
      operationId: plan.operation.operationId,
      requestHash: plan.operation.requestHash,
      sourceClassCode: source.classCode,
      targetClassCode: targetCode,
      sourceCourseRunId,
      targetCourseRunId,
      studentCount: plan.selection.selectedCount,
      status: 'completed',
      completedAt: FieldValue.serverTimestamp(),
    });

    return {
      operationId: plan.operation.operationId,
      requestHash: plan.operation.requestHash,
      sourceCourseRunId,
      targetCourseRunId,
      studentCount: plan.selection.selectedCount,
      alreadyCompleted: false,
    };
  });
}
