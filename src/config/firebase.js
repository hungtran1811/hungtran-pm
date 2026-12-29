import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';

const runtimeEnv = import.meta.env || (typeof process !== 'undefined' ? process.env : {});

/** Dev-only switch for the isolated browser smoke test. Never active in a production build. */
export const E2E_EMULATOR = Boolean(runtimeEnv.DEV && runtimeEnv.VITE_E2E_EMULATOR === '1');

const E2E_PROJECT_ID = runtimeEnv.VITE_E2E_PROJECT_ID || 'demo-hungtran-e2e';

const firebaseConfig = E2E_EMULATOR
  ? {
      apiKey: 'demo-api-key',
      authDomain: `${E2E_PROJECT_ID}.firebaseapp.com`,
      projectId: E2E_PROJECT_ID,
      appId: 'demo-app',
    }
  : {
      apiKey: runtimeEnv.VITE_FIREBASE_API_KEY,
      authDomain: runtimeEnv.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: runtimeEnv.VITE_FIREBASE_PROJECT_ID,
      storageBucket: runtimeEnv.VITE_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: runtimeEnv.VITE_FIREBASE_MESSAGING_SENDER_ID,
      appId: runtimeEnv.VITE_FIREBASE_APP_ID,
    };

if (E2E_EMULATOR && !firebaseConfig.projectId.startsWith('demo-')) {
  throw new Error('E2E emulator mode requires a demo- project id.');
}

export const firebaseApp = initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp);

if (E2E_EMULATOR) {
  const host = runtimeEnv.VITE_E2E_EMULATOR_HOST || '127.0.0.1';
  connectAuthEmulator(auth, `http://${host}:${runtimeEnv.VITE_E2E_AUTH_PORT || 9099}`, { disableWarnings: true });
  connectFirestoreEmulator(db, host, Number(runtimeEnv.VITE_E2E_FIRESTORE_PORT || 8095));
}

export const cloudinaryConfig = {
  cloudName: runtimeEnv.VITE_CLOUDINARY_CLOUD_NAME,
  uploadPreset: runtimeEnv.VITE_CLOUDINARY_UPLOAD_PRESET,
  curriculumFolder: runtimeEnv.VITE_CLOUDINARY_CURRICULUM_FOLDER,
};
