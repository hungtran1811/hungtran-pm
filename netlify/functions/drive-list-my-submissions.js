import { json, preflight } from './_lib/http.js';
import { requireAppCheck } from './_lib/appCheck.js';

/** Guest history listing is closed. Admin reads submissions from Firestore. */
export async function handler(event) {
  const early = preflight(event);
  if (early) return early;
  const appCheck = await requireAppCheck(event);
  if (!appCheck.ok) return json(appCheck.status || 401, { error: appCheck.error });
  return json(403, { error: 'Lịch sử bài nộp không mở trên cổng học sinh.' });
}
