import { generateKeyPairSync } from 'node:crypto';

/** Isolated emulator settings. Every value here points at localhost and a demo- project. */
export const E2E = {
  projectId: 'demo-hungtran-e2e',
  host: '127.0.0.1',
  firestorePort: 8095,
  authPort: 9099,
  functionsPort: 8899,
  vitePort: 5180,
  adminEmail: 'admin@e2e.test',
  adminPassword: 'E2e-admin-pass-1',
};

export function assertDemoProject(projectId) {
  if (!String(projectId || '').startsWith('demo-')) {
    throw new Error(`Refusing to run against ${projectId}: e2e tools only use demo- projects.`);
  }
}

/** Points firebase-admin at the emulators with a throwaway key. Real credentials are never loaded. */
export function applyEmulatorEnv() {
  assertDemoProject(E2E.projectId);
  const { privateKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    publicKeyEncoding: { type: 'spki', format: 'pem' },
  });
  Object.assign(process.env, {
    FIRESTORE_EMULATOR_HOST: `${E2E.host}:${E2E.firestorePort}`,
    FIREBASE_AUTH_EMULATOR_HOST: `${E2E.host}:${E2E.authPort}`,
    GCLOUD_PROJECT: E2E.projectId,
    FIREBASE_SERVICE_ACCOUNT: JSON.stringify({
      type: 'service_account',
      project_id: E2E.projectId,
      client_email: `e2e@${E2E.projectId}.iam.gserviceaccount.com`,
      private_key: privateKey,
    }),
    GOOGLE_CLIENT_ID: 'e2e-client',
    GOOGLE_CLIENT_SECRET: 'e2e-secret',
    GOOGLE_REFRESH_TOKEN: 'e2e-refresh',
    GOOGLE_DRIVE_ROOT_FOLDER_ID: 'mock-root',
    GOOGLE_DRIVE_MATERIALS_ROOT_FOLDER_ID: 'mock-materials',
    APP_CHECK_MODE: 'off',
  });
}

export async function clearEmulators() {
  const base = `http://${E2E.host}`;
  await fetch(`${base}:${E2E.firestorePort}/emulator/v1/projects/${E2E.projectId}/databases/(default)/documents`, {
    method: 'DELETE',
  });
  await fetch(`${base}:${E2E.authPort}/emulator/v1/projects/${E2E.projectId}/accounts`, { method: 'DELETE' });
}
