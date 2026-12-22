import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';

const runtimeEnv = import.meta.env || (typeof process !== 'undefined' ? process.env : {});

const firebaseConfig = {
  apiKey: runtimeEnv.VITE_FIREBASE_API_KEY,
  authDomain: runtimeEnv.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: runtimeEnv.VITE_FIREBASE_PROJECT_ID,
  storageBucket: runtimeEnv.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: runtimeEnv.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: runtimeEnv.VITE_FIREBASE_APP_ID,
};

export const firebaseApp = initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp);

if (runtimeEnv.VITE_USE_FIREBASE_EMULATORS === 'true') {
  connectAuthEmulator(auth, runtimeEnv.VITE_FIREBASE_AUTH_EMULATOR_URL || 'http://127.0.0.1:9099', {
    disableWarnings: true,
  });
  connectFirestoreEmulator(
    db,
    runtimeEnv.VITE_FIREBASE_FIRESTORE_EMULATOR_HOST || '127.0.0.1',
    Number(runtimeEnv.VITE_FIREBASE_FIRESTORE_EMULATOR_PORT || 8085),
  );
}

export const cloudinaryConfig = {
  cloudName: runtimeEnv.VITE_CLOUDINARY_CLOUD_NAME,
  uploadPreset: runtimeEnv.VITE_CLOUDINARY_UPLOAD_PRESET,
  curriculumFolder: runtimeEnv.VITE_CLOUDINARY_CURRICULUM_FOLDER,
};
