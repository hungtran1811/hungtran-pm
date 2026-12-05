import { FieldValue } from 'firebase-admin/firestore';

export async function recordAccessCodeAudit(db, { classCode, studentAccessCode, email }) {
  await db.collection('pinAudit').add({
    type: 'access-code',
    classCode,
    studentAccessCode,
    email: email || '',
    at: FieldValue.serverTimestamp(),
  });
  return { ok: true, body: { ok: true } };
}
