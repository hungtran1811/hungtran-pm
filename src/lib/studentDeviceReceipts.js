const RECEIPT_PREFIX = 'hungtran-receipt:';
const RESUME_PREFIX = 'hungtran-resume:';

function storage() {
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

export function receiptKey(classCode, studentId) {
  return `${RECEIPT_PREFIX}${classCode}:${studentId}`;
}

export function readReceipts(classCode, studentId) {
  const box = storage();
  if (!box || !classCode || !studentId) return [];
  try {
    const parsed = JSON.parse(box.getItem(receiptKey(classCode, studentId)) || '[]');
    return Array.isArray(parsed) ? parsed.slice(-20) : [];
  } catch {
    return [];
  }
}

export function rememberReceipt(classCode, studentId, receipt) {
  const box = storage();
  if (!box || !classCode || !studentId || !receipt) return [];
  const next = [...readReceipts(classCode, studentId), {
    kind: receipt.kind || 'report',
    at: receipt.at || new Date().toISOString(),
    lessonKey: receipt.lessonKey || '',
    summary: receipt.summary || '',
    fileNames: Array.isArray(receipt.fileNames) ? receipt.fileNames.slice(0, 8) : [],
    attempt: Number(receipt.attempt || 0) || undefined,
  }].slice(-20);
  try {
    box.setItem(receiptKey(classCode, studentId), JSON.stringify(next));
  } catch {
    // quota or private mode
  }
  return next;
}

export function resumeKey(classCode, studentId, programId) {
  return `${RESUME_PREFIX}${classCode}:${studentId}:${programId || ''}`;
}

export function readResumeLessonId(classCode, studentId, programId) {
  const box = storage();
  if (!box) return '';
  try {
    return box.getItem(resumeKey(classCode, studentId, programId)) || '';
  } catch {
    return '';
  }
}

export function rememberResumeLessonId(classCode, studentId, programId, lessonId) {
  const box = storage();
  if (!box || !lessonId) return;
  try {
    box.setItem(resumeKey(classCode, studentId, programId), lessonId);
  } catch {
    // ignore
  }
}
