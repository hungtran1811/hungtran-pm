import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../config/firebase.js';
import { isArchivedClassStatus, isOperationalClassStatus } from '../lib/classStatus.js';
import { toClassModel } from '../models/index.js';
import { normalizeClassLookupInput } from '../lib/classAccessCode.js';

export { isArchivedClassStatus, isOperationalClassStatus };

/** Lớp đang vận hành hoặc đã hoàn thành (dùng cho thống kê). */
export function filterClassesForAnalytics(classes, showArchived = false) {
  return classes.filter((c) => {
    if (isOperationalClassStatus(c.status)) return true;
    if (showArchived && c.status === 'archived') return true;
    return false;
  });
}

const CLASS_STATUS_SORT_ORDER = { active: 0, completed: 1, archived: 2 };

/** Ưu tiên lớp đang hoạt động, sau đó đã hoàn thành, cuối cùng lưu trữ. */
export function sortClassesByOperationalPriority(classes) {
  return [...classes].sort((a, b) => {
    const orderA = CLASS_STATUS_SORT_ORDER[a.status] ?? 9;
    const orderB = CLASS_STATUS_SORT_ORDER[b.status] ?? 9;
    if (orderA !== orderB) return orderA - orderB;
    return (a.classCode || '').localeCompare(b.classCode || '', 'vi');
  });
}

const classesRef = collection(db, 'classes');

export async function listClasses(max = 200) {
  const snapshot = await getDocs(query(classesRef, orderBy('createdAt', 'desc'), limit(max)));
  return snapshot.docs.map(toClassModel);
}

export function subscribeClasses(onData, onError, max = 200) {
  const q = query(classesRef, orderBy('createdAt', 'desc'), limit(max));
  return onSnapshot(
    q,
    (snapshot) => onData(snapshot.docs.map(toClassModel)),
    onError,
  );
}

export function subscribeClass(classCode, onData, onError) {
  if (!classCode) return () => {};
  return onSnapshot(
    doc(db, 'classes', classCode),
    (snapshot) => onData(snapshot.exists() ? toClassModel(snapshot) : null),
    onError,
  );
}

export async function listPublicClasses() {
  const snapshot = await getDocs(
    query(classesRef, where('status', '==', 'active'), where('hidden', '==', false)),
  );
  return snapshot.docs.map(toClassModel);
}

export async function getClass(classCode) {
  const snapshot = await getDoc(doc(db, 'classes', classCode));
  return snapshot.exists() ? toClassModel(snapshot) : null;
}

export async function createClass(classCode, payload) {
  const ref = doc(db, 'classes', classCode.trim());
  const existing = await getDoc(ref);
  if (existing.exists()) {
    throw new Error('Mã lớp đã tồn tại. Vui lòng chọn mã khác.');
  }
  const normalizedClassCode = classCode.trim();
  await setDoc(ref, {
    classCode: normalizedClassCode,
    className: payload.className?.trim() ?? '',
    status: payload.status ?? 'active',
    hidden: Boolean(payload.hidden ?? false),
    startDate: payload.startDate ?? '',
    endDate: payload.endDate ?? '',
    curriculumProgramId: payload.curriculumProgramId ?? '',
    curriculumPhase: payload.curriculumPhase ?? 'learning',
    curriculumCurrentSession: Number(payload.curriculumCurrentSession ?? 0),
    curriculumExerciseVisibleSessions: payload.curriculumExerciseVisibleSessions ?? [],
    finalMode: payload.finalMode === 'exam' ? 'exam' : 'project',
    studentAccessCode: normalizeClassLookupInput(payload.studentAccessCode || ''),
    studentCount: 0,
    courseHistory: [],
    currentCourseStartedAt: serverTimestamp(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

function applyClassArchiveTimestamps(patch, previousStatus, nextStatus) {
  const enteringArchive = isArchivedClassStatus(nextStatus) && !isArchivedClassStatus(previousStatus);
  const leavingArchive = !isArchivedClassStatus(nextStatus) && isArchivedClassStatus(previousStatus);
  if (enteringArchive) {
    patch.completedAt = serverTimestamp();
    patch.codeSubmissionsPurgedAt = deleteField();
  }
  if (leavingArchive) {
    patch.completedAt = deleteField();
    patch.codeSubmissionsPurgedAt = deleteField();
  }
}

export async function updateClass(classCode, payload) {
  const ref = doc(db, 'classes', classCode);
  const existing = await getDoc(ref);
  const previousStatus = existing.data()?.status ?? 'active';
  const nextStatus = payload.status ?? 'active';
  const patch = {
    className: payload.className?.trim() ?? '',
    status: nextStatus,
    hidden: Boolean(payload.hidden ?? false),
    startDate: payload.startDate ?? '',
    endDate: payload.endDate ?? '',
    curriculumProgramId: payload.curriculumProgramId ?? '',
    curriculumPhase: payload.curriculumPhase ?? 'learning',
    curriculumCurrentSession: Number(payload.curriculumCurrentSession ?? 0),
    curriculumExerciseVisibleSessions: payload.curriculumExerciseVisibleSessions ?? [],
    finalMode: payload.finalMode === 'exam' ? 'exam' : 'project',
    studentAccessCode: normalizeClassLookupInput(payload.studentAccessCode || ''),
    updatedAt: serverTimestamp(),
  };
  applyClassArchiveTimestamps(patch, previousStatus, nextStatus);
  await updateDoc(ref, patch);
}

export async function setClassCurrentSession(classCode, sessionNumber) {
  await updateDoc(doc(db, 'classes', classCode), {
    curriculumCurrentSession: Number(sessionNumber),
    updatedAt: serverTimestamp(),
  });
}

export async function setClassCurriculumQuick(classCode, { sessionNumber, curriculumPhase }) {
  const patch = { updatedAt: serverTimestamp() };
  if (sessionNumber !== undefined && sessionNumber !== null) {
    patch.curriculumCurrentSession = Number(sessionNumber);
  }
  if (curriculumPhase === 'learning' || curriculumPhase === 'final') {
    patch.curriculumPhase = curriculumPhase;
  }
  await updateDoc(doc(db, 'classes', classCode), patch);
}

export async function setClassStatus(classCode, status, previousStatus = 'active') {
  const patch = {
    status,
    updatedAt: serverTimestamp(),
  };
  applyClassArchiveTimestamps(patch, previousStatus, status);
  await updateDoc(doc(db, 'classes', classCode), patch);
}

export async function deleteClass(classCode) {
  const code = String(classCode || '').trim();
  if (!code) throw new Error('Thiếu mã lớp.');
  const classRef = doc(db, 'classes', code);
  const classSnap = await getDoc(classRef);
  if (!classSnap.exists()) throw new Error('Không tìm thấy lớp.');
  const data = classSnap.data() || {};
  const [studentsById, studentsByCode, reportsById, reportsByCode, submissions] = await Promise.all([
    getDocs(query(collection(db, 'students'), where('classId', '==', code), limit(1))),
    getDocs(query(collection(db, 'students'), where('classCode', '==', code), limit(1))),
    getDocs(query(collection(db, 'reports'), where('classId', '==', code), limit(1))),
    getDocs(query(collection(db, 'reports'), where('classCode', '==', code), limit(1))),
    getDocs(query(collection(db, 'submissions'), where('classCode', '==', code), limit(1))),
  ]);
  const hasHistory = Array.isArray(data.courseHistory) && data.courseHistory.length > 0;
  if (
    studentsById.size
    || studentsByCode.size
    || reportsById.size
    || reportsByCode.size
    || submissions.size
    || hasHistory
  ) {
    const error = new Error(
      'Không thể xoá lớp đã có dữ liệu. Hãy chuyển lớp sang Hoàn thành hoặc Ẩn để giữ học sinh, báo cáo và lịch sử.',
    );
    error.code = 'CLASS_DELETE_BLOCKED';
    throw error;
  }
  await deleteDoc(classRef);
}

export async function addStudiedCourse(classCode, { program, sessionsTaught }) {
  const classRef = doc(db, 'classes', classCode);
  const snap = await getDoc(classRef);
  if (!snap.exists()) throw new Error('Không tìm thấy lớp.');
  const data = snap.data() || {};
  const history = Array.isArray(data.courseHistory) ? [...data.courseHistory] : [];
  const total = Number(program?.totalSessionCount) || 0;
  const taught = Math.max(1, Math.min(Number(sessionsTaught) || total || 1, total || 50));
  const endedAt = Timestamp.now();
  const previousEnd = history.length ? history[history.length - 1]?.endedAt : null;
  const startedAt = previousEnd || data.createdAt || null;
  history.push({
    programId: program.id,
    programName: program.name || program.id,
    sessionsTaught: taught,
    totalSessions: total || taught,
    finalMode: program.finalMode === 'exam' ? 'exam' : 'project',
    ...(startedAt ? { startedAt } : {}),
    endedAt,
  });
  const patch = {
    courseHistory: history,
    updatedAt: serverTimestamp(),
  };
  if (!data.currentCourseStartedAt) patch.currentCourseStartedAt = endedAt;
  await updateDoc(classRef, patch);
}

export async function removeStudiedCourse(classCode, index) {
  const classRef = doc(db, 'classes', classCode);
  const snap = await getDoc(classRef);
  if (!snap.exists()) throw new Error('Không tìm thấy lớp.');
  const history = Array.isArray(snap.data()?.courseHistory) ? [...snap.data().courseHistory] : [];
  if (index < 0 || index >= history.length) return;
  history.splice(index, 1);
  await updateDoc(classRef, {
    courseHistory: history,
    updatedAt: serverTimestamp(),
  });
}
