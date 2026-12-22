import { requireAdmin } from './_lib/adminAuth.js';
import { getAdminDb } from './_lib/firebaseAdmin.js';
import { UpLevelTransactionError, executeUpLevelTransaction } from './_lib/upLevelTransaction.js';
import { json, parseJsonBody, preflight } from './_lib/http.js';

export async function handler(event) {
  const early = preflight(event);
  if (early) return early;
  const authResult = await requireAdmin(event);
  if (!authResult.ok) return json(authResult.status, { error: authResult.error });
  let body;
  try {
    body = parseJsonBody(event);
  } catch {
    return json(400, { error: 'Dữ liệu gửi lên không hợp lệ.' });
  }
  try {
    const result = await executeUpLevelTransaction(getAdminDb(), body);
    return json(200, result);
  } catch (error) {
    if (error instanceof UpLevelTransactionError) {
      return json(error.code === 'OPERATION_REQUEST_MISMATCH' ? 409 : 400, {
        error: error.message,
        code: error.code,
        blockers: error.blockers,
        details: error.details,
      });
    }
    console.error('[up-level]', error);
    return json(500, { error: 'Không xử lý được yêu cầu Up Level.' });
  }
}
