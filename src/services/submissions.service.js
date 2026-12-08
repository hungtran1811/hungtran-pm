import { collection, doc, getDocs, onSnapshot, query, where, writeBatch } from 'firebase/firestore';
import { db } from '../config/firebase.js';
import { toDriveSubmissionModel } from '../models/index.js';
import { latestFlagsAfterBulkDelete, sortAdminSubmissions } from '../lib/submissionAdmin.js';
import { latestSubmissionLessonQueries, uniqueSubmissionsById } from '../lib/submissionQueries.js';

const COL = 'submissions';

export async function listSubmissionsByClass(classCode) {
  const code = String(classCode || '').trim();
  if (!code) return [];
  const snap = await getDocs(query(collection(db, COL), where('classCode', '==', code)));
  return sortAdminSubmissions(snap.docs.map((docSnap) => toDriveSubmissionModel(docSnap)));
}

export function subscribeSubmissionsByClass(classCode, onData, onError) {
  const code = String(classCode || '').trim();
  if (!code) return () => {};
  return onSnapshot(
    query(collection(db, COL), where('classCode', '==', code)),
    (snap) => onData(sortAdminSubmissions(snap.docs.map((docSnap) => toDriveSubmissionModel(docSnap)))),
    onError,
  );
}

/** Latest files for one session (Lnn + legacy Bnn). Uses existing classCode+lessonKey+isLatest index. */
export async function listLatestSubmissionsByClassLesson(classCode, lessonKey) {
  const plans = latestSubmissionLessonQueries(classCode, lessonKey);
  if (!plans.length) return [];
  const snaps = await Promise.all(
    plans.map((plan) =>
      getDocs(
        query(
          collection(db, COL),
          where('classCode', '==', plan.classCode),
          where('lessonKey', '==', plan.lessonKey),
          where('isLatest', '==', true),
        ),
      ),
    ),
  );
  const rows = snaps.flatMap((snap) => snap.docs.map((docSnap) => toDriveSubmissionModel(docSnap)));
  return sortAdminSubmissions(uniqueSubmissionsById(rows));
}

export async function deleteDriveSubmissionAsAdmin(submission, sameLessonRows = []) {
  if (!submission?.id) throw new Error('Thiếu bài nộp.');
  const batch = writeBatch(db);
  batch.delete(doc(db, COL, submission.id));
  latestFlagsAfterBulkDelete(sameLessonRows, [submission]).forEach((row) => {
    if (row.id !== submission.id) {
      batch.update(doc(db, COL, row.id), { isLatest: row.isLatest === true });
    }
  });
  await batch.commit();
}

export async function deleteDriveSubmissionsAsAdmin(files = [], knownRows = files) {
  const rows = files.filter((row) => row?.id);
  if (!rows.length) return;
  const deletedIds = new Set(rows.map((row) => row.id));
  const promotions = latestFlagsAfterBulkDelete(knownRows, rows);
  const batch = writeBatch(db);
  rows.forEach((row) => batch.delete(doc(db, COL, row.id)));
  promotions.forEach((row) => {
    if (deletedIds.has(row.id)) return;
    batch.update(doc(db, COL, row.id), { isLatest: row.isLatest === true });
  });
  await batch.commit();
}
