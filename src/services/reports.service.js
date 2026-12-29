import {
  collection,
  deleteField,
  doc,
  documentId,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { planReportRestore } from '../lib/progressReports.js';
import { appDb } from '../config/activeFirestore.js';
import { toReportModel } from '../models/index.js';
import { postStudentAction } from '../services/studentGate.service.js';
import { rememberReceipt } from '../lib/studentDeviceReceipts.js';

function reportsRef() {
  return collection(appDb(), 'reports');
}

export async function getReport(reportId) {
  if (!reportId) return null;
  const snapshot = await getDoc(doc(appDb(), 'reports', reportId));
  return snapshot.exists() ? toReportModel(snapshot) : null;
}

/** Latest report doc per student via denormalized latestReportId on student records. */
export async function loadLatestReportsForStudents(students) {
  const uniqueIds = [...new Set(students.map((s) => s.latestReportId).filter(Boolean))];
  if (!uniqueIds.length) return new Map();

  const chunks = [];
  for (let i = 0; i < uniqueIds.length; i += 10) {
    chunks.push(uniqueIds.slice(i, i + 10));
  }

  const snapshots = await Promise.all(
    chunks.map((ids) => getDocs(query(reportsRef(), where(documentId(), 'in', ids)))),
  );
  const byStudentId = new Map();
  snapshots.forEach((snapshot) => {
    snapshot.docs.forEach((row) => {
      const model = toReportModel(row);
      byStudentId.set(model.studentId, model);
    });
  });
  return byStudentId;
}

export function reportFromStudentSnapshot(student) {
  if (!student?.lastReportedAt) return null;
  return {
    id: student.latestReportId || `snapshot-${student.id}`,
    classId: student.classCode,
    classCode: student.classCode,
    studentId: student.id,
    studentName: student.fullName,
    projectName: student.projectName || '',
    progressPercent: Number(student.currentProgressPercent ?? 0),
    stage: student.currentStage,
    status: student.currentStatus,
    doneToday: '—',
    nextGoal: '—',
    difficulties: student.currentDifficulties || '',
    projectGithubUrl: student.projectGithubUrl || '',
    projectCanvaUrl: student.projectCanvaUrl || '',
    projectSlidesUrl: student.projectSlidesUrl || '',
    projectOtherUrl: student.projectOtherUrl || '',
    submittedAt: student.lastReportedAt,
    submittedDateKey: '',
    lessonKey: '',
    source: 'student-snapshot',
    createdAt: student.lastReportedAt,
    snapshotOnly: true,
  };
}

export async function listReportsByClass(classCode, max = 200) {
  const snapshot = await getDocs(
    query(reportsRef(), where('classId', '==', classCode), orderBy('submittedAt', 'desc'), limit(max)),
  );
  return snapshot.docs.map(toReportModel);
}

export function subscribeReportsByClass(classCode, onData, onError, max = 200) {
  const q = query(
    reportsRef(),
    where('classId', '==', classCode),
    orderBy('submittedAt', 'desc'),
    limit(max),
  );
  return onSnapshot(
    q,
    (snapshot) => onData(snapshot.docs.map(toReportModel)),
    onError,
  );
}

export function subscribeReportsByStudent(studentId, onData, onError, max = 20) {
  if (!studentId) return () => {};
  const q = query(
    reportsRef(),
    where('studentId', '==', studentId),
    orderBy('submittedAt', 'desc'),
    limit(max),
  );
  return onSnapshot(
    q,
    (snapshot) => onData(snapshot.docs.map(toReportModel)),
    onError,
  );
}

export async function listReportsByStudent(studentId, max = 50) {
  const snapshot = await getDocs(
    query(reportsRef(), where('studentId', '==', studentId), orderBy('submittedAt', 'desc'), limit(max)),
  );
  return snapshot.docs.map(toReportModel);
}

// Submits a final-product progress report through student-action. The server
// writes the report and the student snapshot in one transaction.
const progressReportInFlight = new Set();
const pendingReportOperations = new Map();

function newOperationId() {
  const raw = globalThis.crypto?.randomUUID?.()
    || `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
  return raw.replace(/[^A-Za-z0-9_-]/g, '');
}

/** Same draft keeps the same id, so a retry after a lost response cannot create a second report. */
export function reportOperationId(scopeKey, fingerprint) {
  const pending = pendingReportOperations.get(scopeKey);
  if (pending && pending.fingerprint === fingerprint) return pending.operationId;
  const operationId = newOperationId();
  pendingReportOperations.set(scopeKey, { fingerprint, operationId });
  return operationId;
}

export function forgetReportOperation(scopeKey) {
  pendingReportOperations.delete(scopeKey);
}

export async function submitProgressReport({ student, classDoc, form }) {
  if (!student?.id) throw new Error('Thiếu học sinh.');
  if (progressReportInFlight.has(student.id)) {
    throw new Error('Đang gửi báo cáo. Đợi gửi xong rồi thử lại.');
  }
  progressReportInFlight.add(student.id);
  try {
    return await writeProgressReport({ student, classDoc, form });
  } finally {
    progressReportInFlight.delete(student.id);
  }
}

async function writeProgressReport({ student, classDoc, form }) {
  const payload = {
    lessonKey: form.lessonKey,
    progressPercent: Number(form.progressPercent),
    stage: form.stage,
    status: form.status,
    doneToday: form.doneToday,
    nextGoal: form.nextGoal,
    difficulties: form.difficulties,
    github: form.projectGithubUrl,
    canva: form.projectCanvaUrl,
    slides: form.projectSlidesUrl,
    other: form.projectOtherUrl,
  };
  const scopeKey = `${classDoc.classCode}:${student.id}`;
  const operationId = reportOperationId(scopeKey, JSON.stringify(payload));
  let result;
  try {
    result = await postStudentAction({
      action: 'submit-report',
      operationId,
      classCode: classDoc.classCode,
      studentId: student.id,
      studentName: student.fullName,
      form: payload,
    });
  } catch (error) {
    if (error?.code === 'OPERATION_CONFLICT') forgetReportOperation(scopeKey);
    throw error;
  }
  forgetReportOperation(scopeKey);
  if (result.receipt) {
    rememberReceipt(classDoc.classCode, student.id, {
      ...result.receipt,
      progressPercent: payload.progressPercent,
      stage: payload.stage,
      status: payload.status,
    });
  }
  return { replay: Boolean(result.replay), lessonKey: result.receipt?.lessonKey || form.lessonKey };
}

export async function deleteProgressReportsAsAdmin(reports = [], { student, remainingReports = [] } = {}) {
  const rows = reports.filter((row) => row?.id);
  if (!rows.length) return { action: 'unchanged' };
  const plan = planReportRestore({
    student,
    deletedReports: rows,
    remainingReports,
  });
  const batch = writeBatch(appDb());
  rows.forEach((row) => batch.delete(doc(appDb(), 'reports', row.id)));

  const studentId = student?.id || rows[0].studentId;
  let action = plan.action;
  if (studentId && plan.action !== 'unchanged') {
    const studentRef = doc(appDb(), 'students', studentId);
    const fresh = await getDoc(studentRef);
    const freshLatest = fresh.exists() ? String(fresh.data()?.latestReportId || '') : '';
    const deletedIds = new Set(rows.map((row) => row.id));
    const newerSubmission = freshLatest && !deletedIds.has(freshLatest) && freshLatest !== (student?.latestReportId || '');
    if (!newerSubmission) {
      if (plan.action === 'restore') {
        const next = plan.report;
        batch.update(studentRef, {
          latestReportId: next.id,
          currentProgressPercent: Number(next.progressPercent ?? 0),
          currentStage: next.stage || '',
          currentStatus: next.status || '',
          currentDifficulties: next.difficulties || '',
          lastReportedAt: next.submittedAt || deleteField(),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.update(studentRef, {
          latestReportId: '',
          lastReportedAt: deleteField(),
          updatedAt: serverTimestamp(),
        });
      }
    } else {
      action = 'kept-newer';
    }
  }

  await batch.commit();
  return { action };
}
