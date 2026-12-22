import { auth } from '../config/firebase.js';

export class UpLevelOperationError extends Error {
  constructor(message, { code = 'UP_LEVEL_FAILED', blockers = [], details } = {}) {
    super(message);
    this.name = 'UpLevelOperationError';
    this.code = code;
    this.blockers = blockers;
    this.details = details;
  }
}

/**
 * Calls the Admin SDK transaction endpoint. Querying the roster and class
 * collision set inside that transaction closes the old prefetch race window.
 */
export async function executeUpLevel({
  sourceClassCode,
  targetClassCode,
  targetClassName,
  targetProgramId,
  selectedStudentIds,
  expectedRequestHash,
}) {
  const token = await auth.currentUser?.getIdToken();
  if (!token) throw new UpLevelOperationError('Cần đăng nhập quản trị để thực hiện Up Level.', { code: 'ADMIN_AUTH_REQUIRED' });
  const response = await fetch('/.netlify/functions/up-level', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ sourceClassCode, targetClassCode, targetClassName, targetProgramId, selectedStudentIds, expectedRequestHash }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new UpLevelOperationError(payload.error || 'Không thể thực hiện Up Level.', {
      code: payload.code || 'UP_LEVEL_FAILED',
      blockers: payload.blockers || [],
      details: payload.details,
    });
  }
  return payload;
}
