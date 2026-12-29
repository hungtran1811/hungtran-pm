import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { applyEmulatorEnv, E2E } from './env.mjs';

/**
 * Prints emulator documents for evidence.
 * Usage: node scripts/e2e/inspect.mjs students/stuA01 "reports?studentId=stuB1"
 */
applyEmulatorEnv();
initializeApp({ projectId: E2E.projectId });
const db = getFirestore();

function plain(value) {
  if (value?.toDate) return value.toDate().toISOString();
  if (Array.isArray(value)) return value.map(plain);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [k, plain(v)]));
  }
  return value;
}

const out = {};
for (const arg of process.argv.slice(2)) {
  const [path, query] = arg.split('?');
  if (path.split('/').length % 2 === 0) {
    const snap = await db.doc(path).get();
    out[arg] = snap.exists ? plain(snap.data()) : null;
    continue;
  }
  let ref = db.collection(path);
  for (const pair of (query || '').split('&').filter(Boolean)) {
    const [field, value] = pair.split('=');
    ref = ref.where(field, '==', value);
  }
  const snap = await ref.get();
  out[arg] = snap.docs.map((doc) => ({ id: doc.id, ...plain(doc.data()) }));
}
console.log(JSON.stringify(out, null, 2));
process.exit(0);
