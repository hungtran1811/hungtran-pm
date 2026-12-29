import { getToken, initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import { E2E_EMULATOR, firebaseApp } from './firebase.js';

const siteKey = E2E_EMULATOR ? '' : import.meta.env.VITE_APPCHECK_SITE_KEY || '';
const debugToken = import.meta.env.VITE_APPCHECK_DEBUG_TOKEN || '';

if (import.meta.env.DEV && debugToken) {
  globalThis.FIREBASE_APPCHECK_DEBUG_TOKEN = debugToken;
}

const appCheck = siteKey
  ? initializeAppCheck(firebaseApp, {
      provider: new ReCaptchaEnterpriseProvider(siteKey),
      isTokenAutoRefreshEnabled: true,
    })
  : null;

export async function appCheckHeaders() {
  if (!appCheck) return {};
  try {
    const result = await getToken(appCheck, false);
    return result?.token ? { 'X-Firebase-AppCheck': result.token } : {};
  } catch {
    return {};
  }
}
