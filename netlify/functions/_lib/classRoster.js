import { normalizeClassLookupInput, preserveClassCode } from '../../../src/lib/classAccessCode.js';

const OPEN_HISTORY = new Set(['active', 'completed', 'archived']);

async function loadClass(db, raw) {
  const exact = preserveClassCode(raw);
  const folded = normalizeClassLookupInput(exact);
  if (!folded) return null;
  const direct = await db.collection('classes').doc(exact).get();
  if (direct.exists) return direct;
  if (folded !== exact) {
    const upper = await db.collection('classes').doc(folded).get();
    if (upper.exists) return upper;
  }
  const all = await db.collection('classes').get();
  return all.docs.find((doc) => {
    const data = doc.data() || {};
    return normalizeClassLookupInput(doc.id) === folded
      || normalizeClassLookupInput(data.classCode) === folded;
  }) || null;
}

export async function listPublicRoster(db, classCode) {
  if (!normalizeClassLookupInput(classCode)) {
    return { ok: false, status: 400, error: 'Hãy nhập mã lớp đầy đủ.' };
  }
  const classSnap = await loadClass(db, classCode);
  if (!classSnap) return { ok: false, status: 404, error: 'Không tìm thấy lớp.' };
  const data = classSnap.data() || {};
  const code = data.classCode || classSnap.id;
  if (data.hidden === true || !OPEN_HISTORY.has(data.status)) {
    return { ok: false, status: 403, error: 'Lớp này không mở.' };
  }

  const fallback = await db.collection('students').where('classId', '==', code).where('active', '==', true).get();
  const students = fallback.docs.map((snap) => ({
    id: snap.id,
    fullName: String(snap.data()?.fullName || '').trim(),
  })).filter((student) => student.fullName);
  students.sort((a, b) => a.fullName.localeCompare(b.fullName, 'vi'));
  return { ok: true, body: { classCode: code, students } };
}

export async function loadVisibleClass(db, raw) {
  const classSnap = await loadClass(db, raw);
  if (!classSnap) return { ok: false, status: 404, error: 'Không tìm thấy lớp.' };
  const data = classSnap.data() || {};
  if (data.hidden === true || !OPEN_HISTORY.has(data.status)) {
    return { ok: false, status: 403, error: 'Lớp này không mở.' };
  }
  return { ok: true, id: classSnap.id, data, classCode: data.classCode || classSnap.id };
}
