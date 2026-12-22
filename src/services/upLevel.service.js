import {
  collection,
  deleteField,
  doc,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  where,
} from 'firebase/firestore';
import { db } from '../config/firebase.js';
import { normalizeClassLookupInput } from '../lib/classAccessCode.js';
import { planUpLevel } from '../lib/upLevelPlanner.js';
import { studentCourseResetValues } from '../lib/courseHistory.js';
import { toClassModel, toStudentModel } from '../models/index.js';

const MAX_STUDENT_WRITES = 450;

export class UpLevelOperationError extends Error {
  constructor(message, { code = 'UP_LEVEL_FAILED', blockers = [], details } = {}) {
    super(message);
    this.name = 'UpLevelOperationError';
    this.code = code;
    this.blockers = blockers;
    this.details = details;
  }
}

function operationRef(operationId) {
  return doc(db, 'adminOperations', operationId);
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
  throw new UpLevelOperationError(first?.message || 'Không thể thực hiện Up Level.', {
    code: first?.code || 'UP_LEVEL_BLOCKED',
    blockers: plan.blockers || [],
  });
}

/**
 * Atomically creates the next class and moves selected active students into it.
 * Firestore rules require the caller to be an active Admin for every write.
 */
export async function executeUpLevel({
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
  const rosterSnapshot = await getDocs(
    query(collection(db, 'students'), where('classId', '==', sourceCode)),
  );
  const classesSnapshot = await getDocs(collection(db, 'classes'));
  const rosterIds = rosterSnapshot.docs.map((snapshot) => snapshot.id);
  const existingClasses = classesSnapshot.docs.map((snapshot) => ({ id: snapshot.id, ...snapshot.data() }));

  return runTransaction(db, async (transaction) => {
    const sourceRef = doc(db, 'classes', sourceCode);
    const targetRef = doc(db, 'classes', targetCode);
    const programRef = doc(db, 'curriculumPrograms', String(targetProgramId || '').trim());
    const sourceSnap = await transaction.get(sourceRef);
    if (!sourceSnap.exists()) {
      throw new UpLevelOperationError('Không tìm thấy lớp nguồn.', { code: 'SOURCE_MISSING' });
    }
    const source = toClassModel(sourceSnap);
    const operationId = source.currentCourseRunId ? `uplevel-${source.currentCourseRunId}` : '';
    if (operationId) {
      const completed = await transaction.get(operationRef(operationId));
      if (completed.exists()) {
        const data = completed.data() || {};
        if (!expectedRequestHash || data.requestHash !== expectedRequestHash) {
          throw new UpLevelOperationError('Operation này đã được dùng cho một yêu cầu khác.', {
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
    }
    const programSnap = await transaction.get(programRef);
    const targetSnap = await transaction.get(targetRef);
    const rosterDocs = [];
    for (const studentId of rosterIds) {
      const studentSnap = await transaction.get(doc(db, 'students', studentId));
      if (studentSnap.exists()) rosterDocs.push(studentSnap);
    }
    const classesForPlan = targetSnap.exists()
      ? [...existingClasses.filter((item) => item.id !== targetSnap.id), { id: targetSnap.id, ...targetSnap.data() }]
      : existingClasses;

    const sourceRaw = sourceSnap.data() || {};
    const sourceProgramSnap = sourceRaw.curriculumProgramId
      ? await transaction.get(doc(db, 'curriculumPrograms', sourceRaw.curriculumProgramId))
      : null;
    if (!programSnap.exists()) {
      throw new UpLevelOperationError('Không tìm thấy chương trình đích.', { code: 'TARGET_PROGRAM_MISSING' });
    }

    const sourceProgram = sourceProgramSnap?.exists() ? { id: sourceProgramSnap.id, ...sourceProgramSnap.data() } : null;
    const targetProgram = { id: programSnap.id, ...programSnap.data() };
    const students = rosterDocs.map(toStudentModel);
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
      existingClasses: classesForPlan,
      selectedStudentIds: requestedIds,
    });

    if (!plan.ok) throwPlanError(plan);
    if (expectedRequestHash && expectedRequestHash !== plan.operation.requestHash) {
      throw new UpLevelOperationError('Dữ liệu lớp đã thay đổi. Hãy tải lại và xác nhận lại.', {
        code: 'REQUEST_HASH_MISMATCH',
        details: { expectedRequestHash, actualRequestHash: plan.operation.requestHash },
      });
    }
    if (plan.selection.selectedCount > MAX_STUDENT_WRITES) {
      throw new UpLevelOperationError('Lớp có quá nhiều học sinh cho một lần Up Level.', {
        code: 'BATCH_TOO_LARGE',
      });
    }

    const sourceCourseRunId = plan.operation.sourceCourseRunId;
    const targetCourseRunId = plan.operation.targetCourseRunId;
    const operationTime = Timestamp.now();
    const sourceHistory = Array.isArray(source.courseHistory) ? source.courseHistory : [];
    const sourcePatch = {
      status: 'completed',
      nextClassCode: targetCode,
      currentCourseRunId: sourceCourseRunId,
      courseHistory: [...sourceHistory, sourceHistoryEntry(source, sourceProgram, sourceCourseRunId, operationTime)],
      completedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const targetPatch = {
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
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    transaction.set(targetRef, targetPatch);
    transaction.update(sourceRef, sourcePatch);

    const resetValues = studentCourseResetValues();
    const selected = new Set(plan.selection.selectedStudentIds);
    for (const student of students) {
      if (!selected.has(student.id)) continue;
      const studentRef = doc(db, 'students', student.id);
      transaction.update(studentRef, {
        classId: targetCode,
        classCode: targetCode,
        pastCourses: [
          ...(Array.isArray(student.pastCourses) ? student.pastCourses : []),
          studentHistoryEntry(student, source, sourceProgram, sourceCourseRunId, operationTime),
        ],
        ...resetValues,
        lastReportedAt: deleteField(),
        lastOpenedAt: deleteField(),
        updatedAt: serverTimestamp(),
      });
    }

    transaction.set(operationRef(plan.operation.operationId), {
      operationId: plan.operation.operationId,
      requestHash: plan.operation.requestHash,
      sourceClassCode: source.classCode,
      targetClassCode: targetCode,
      sourceCourseRunId,
      targetCourseRunId,
      studentCount: plan.selection.selectedCount,
      status: 'completed',
      completedAt: serverTimestamp(),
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
