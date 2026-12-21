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
import { planReportRestore, resolveDifficulties } from '../lib/progressReports.js';
import { appDb } from '../config/activeFirestore.js';
import { toReportModel } from '../models/index.js';
import { dateKey } from '../lib/firestore.js';
import { validateProjectLinks } from '../lib/projectLinks.js';
import { isValidLessonKey, normalizeLessonKey } from '../lib/submissionFileName.js';
import { fetchStudentWorkspace } from './studentGate.service.js';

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

export function subscribeReportsByStudent(studentId, onData, onError, max = 20, { classCode = '' } = {}) {
  if (!studentId) return () => {};
  if (classCode) {
    let cancelled = false;
    fetchStudentWorkspace(classCode, studentId)
      .then((result) => {
        if (!cancelled) onData((result.reports || []).slice(0, max));
      })
      .catch((error) => {
        if (!cancelled) onError(error);
      });
    return () => { cancelled = true; };
  }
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

export async function listReportsByStudent(studentId, max = 50, { classCode = '' } = {}) {
  if (classCode) {
    const result = await fetchStudentWorkspace(classCode, studentId);
    return (result.reports || []).slice(0, max);
  }
  const snapshot = await getDocs(
    query(reportsRef(), where('studentId', '==', studentId), orderBy('submittedAt', 'desc'), limit(max)),
  );
  return snapshot.docs.map(toReportModel);
}

// Submits a final-product progress report. Mirrors firestore.rules: the report
// document and the student snapshot update MUST happen in one atomic batch so
// `getAfter` cross-checks pass (latestReportId -> the report being created).
const progressReportInFlight = new Set();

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
  const batch = writeBatch(appDb());
  const reportRef = doc(collection(appDb(), 'reports'));
  const studentRef = doc(appDb(), 'students', student.id);

  const lessonKey = normalizeLessonKey(form.lessonKey);
  if (!isValidLessonKey(lessonKey)) {
    throw new Error('Buổi học không hợp lệ.');
  }

  const progressPercent = Number(form.progressPercent);
  const difficulties = resolveDifficulties(form.status, form.difficulties);
  const linkValidation = validateProjectLinks({
    githubUrl: form.projectGithubUrl ?? student.projectGithubUrl ?? '',
    canvaUrl: form.projectCanvaUrl ?? student.projectCanvaUrl ?? '',
    slidesUrl: form.projectSlidesUrl ?? student.projectSlidesUrl ?? '',
    otherUrl: form.projectOtherUrl ?? student.projectOtherUrl ?? '',
  });
  if (linkValidation.error) {
    throw new Error(linkValidation.error);
  }

  batch.set(reportRef, {
    classId: classDoc.classCode,
    classCode: classDoc.classCode,
    studentId: student.id,
    studentName: student.fullName,
    projectName: student.projectName,
    progressPercent,
    stage: form.stage,
    status: form.status,
    doneToday: form.doneToday.trim(),
    nextGoal: form.nextGoal.trim(),
    difficulties,
    projectGithubUrl: linkValidation.githubUrl,
    projectCanvaUrl: linkValidation.canvaUrl,
    projectSlidesUrl: linkValidation.slidesUrl,
    projectOtherUrl: linkValidation.otherUrl,
    submittedAt: serverTimestamp(),
    submittedDateKey: dateKey(),
    lessonKey,
    source: 'student-form',
    createdAt: serverTimestamp(),
  });

  const stalled =
    progressPercent <= Number(student.currentProgressPercent ?? 0)
      ? Number(student.progressStalledCount ?? 0) + 1
      : 0;

  batch.update(studentRef, {
    currentProgressPercent: progressPercent,
    currentStage: form.stage,
    currentStatus: form.status,
    currentDifficulties: difficulties,
    projectGithubUrl: linkValidation.githubUrl,
    projectCanvaUrl: linkValidation.canvaUrl,
    projectSlidesUrl: linkValidation.slidesUrl,
    projectOtherUrl: linkValidation.otherUrl,
    lastReportedAt: serverTimestamp(),
    latestReportId: reportRef.id,
    progressStalledCount: stalled,
    updatedAt: serverTimestamp(),
  });

  await batch.commit();
  return reportRef.id;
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
