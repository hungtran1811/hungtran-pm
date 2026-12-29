const RECEIPT_PREFIX = 'hungtran-receipt:';
const RESUME_PREFIX = 'hungtran-resume:';
export const RECEIPTS_EVENT = 'hungtran-receipts';
const MAX_RECEIPTS = 20;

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

function cleanReceipt(receipt = {}) {
  const row = {
    kind: ['report', 'file', 'proposal', 'links'].includes(receipt.kind) ? receipt.kind : 'report',
    at: typeof receipt.at === 'string' && receipt.at ? receipt.at : new Date().toISOString(),
    lessonKey: typeof receipt.lessonKey === 'string' ? receipt.lessonKey.slice(0, 8) : '',
    summary: typeof receipt.summary === 'string' ? receipt.summary.slice(0, 120) : '',
  };
  if (Array.isArray(receipt.fileNames) && receipt.fileNames.length) {
    row.fileNames = receipt.fileNames.filter((name) => typeof name === 'string').slice(0, 8);
  }
  const attempt = Number(receipt.attempt);
  if (Number.isInteger(attempt) && attempt > 0) row.attempt = attempt;
  const progress = Number(receipt.progressPercent);
  if (Number.isInteger(progress) && progress >= 0 && progress <= 100) row.progressPercent = progress;
  if (typeof receipt.stage === 'string' && receipt.stage) row.stage = receipt.stage.slice(0, 60);
  if (typeof receipt.status === 'string' && receipt.status) row.status = receipt.status.slice(0, 60);
  return row;
}

export function readReceipts(classCode, studentId) {
  const box = storage();
  if (!box || !classCode || !studentId) return [];
  try {
    const parsed = JSON.parse(box.getItem(receiptKey(classCode, studentId)) || '[]');
    return Array.isArray(parsed) ? parsed.slice(-MAX_RECEIPTS) : [];
  } catch {
    return [];
  }
}

/** Device-only receipt. Never holds report text, links, Drive ids or upload tokens. */
export function rememberReceipt(classCode, studentId, receipt) {
  const box = storage();
  if (!box || !classCode || !studentId || !receipt) return [];
  const next = [...readReceipts(classCode, studentId), cleanReceipt(receipt)].slice(-MAX_RECEIPTS);
  try {
    box.setItem(receiptKey(classCode, studentId), JSON.stringify(next));
  } catch {
    // quota or private mode
  }
  try {
    globalThis.dispatchEvent?.(new CustomEvent(RECEIPTS_EVENT, { detail: { classCode, studentId } }));
  } catch {
    // no window in tests
  }
  return next;
}

export function clearReceipts(classCode, studentId) {
  const box = storage();
  if (!box || !classCode || !studentId) return;
  try {
    box.removeItem(receiptKey(classCode, studentId));
  } catch {
    // ignore
  }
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
