const RECEIPT_PREFIX = 'hungtran-receipt:';
const RESUME_PREFIX = 'hungtran-resume:';
export const RECEIPTS_EVENT = 'hungtran-receipts-changed';

/** Shared classroom devices: keep only kind/time/lesson, never file names, progress, or report content. */
function sanitizeReceipt(receipt = {}) {
  return {
    kind: String(receipt.kind || 'report'),
    at: String(receipt.at || ''),
    lessonKey: String(receipt.lessonKey || ''),
    summary: String(receipt.summary || ''),
  };
}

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
    return Array.isArray(parsed)
      ? parsed.filter((row) => row && typeof row === 'object').slice(-20).map(sanitizeReceipt)
      : [];
  } catch {
    return [];
  }
}

export function rememberReceipt(classCode, studentId, receipt) {
  const box = storage();
  if (!box || !classCode || !studentId || !receipt) return [];
  const next = [...readReceipts(classCode, studentId), sanitizeReceipt({
    ...receipt,
    at: receipt.at || new Date().toISOString(),
  })].slice(-20);
  try {
    box.setItem(receiptKey(classCode, studentId), JSON.stringify(next));
  } catch {
    // quota or private mode
  }
  try {
    globalThis.dispatchEvent?.(new CustomEvent(RECEIPTS_EVENT));
  } catch {
    // non-browser runtime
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
