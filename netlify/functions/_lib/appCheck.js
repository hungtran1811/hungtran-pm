import { createPublicKey, createVerify } from 'node:crypto';
import { decodeFirebaseIdToken } from '../../../src/lib/firebaseIdToken.js';

const JWKS_URL = 'https://firebaseappcheck.googleapis.com/v1/jwks';
let jwksCache = { keys: null, expiresAt: 0 };

export function clearAppCheckCache() {
  jwksCache = { keys: null, expiresAt: 0 };
}

export function appCheckMode() {
  const mode = String(process.env.APP_CHECK_MODE || 'off').trim().toLowerCase();
  if (mode === 'monitor' || mode === 'enforce') return mode;
  return 'off';
}

export function readAppCheckClaims(payload, projectNumber, nowSeconds = Math.floor(Date.now() / 1000)) {
  const number = String(projectNumber || '').trim();
  const issuer = String(payload?.iss || '');
  const audience = payload?.aud;
  const audiences = Array.isArray(audience) ? audience.map(String) : [String(audience || '')];
  const exp = Number(payload?.exp);
  if (!number) return null;
  if (issuer !== `https://firebaseappcheck.googleapis.com/${number}`) return null;
  if (!audiences.includes(`projects/${number}`)) return null;
  if (!Number.isFinite(exp) || exp <= nowSeconds) return null;
  return { appId: String(payload?.sub || '') };
}

export async function getAppCheckJwks(fetchImpl = fetch) {
  if (jwksCache.keys && Date.now() < jwksCache.expiresAt) return jwksCache.keys;
  const response = await fetchImpl(JWKS_URL);
  if (!response.ok) throw new Error('APP_CHECK_JWKS');
  const body = await response.json();
  const keys = new Map((body.keys || []).map((key) => [key.kid, key]));
  jwksCache = { keys, expiresAt: Date.now() + 60 * 60 * 1000 };
  return keys;
}

export function verifyAppCheckSignature(signingInput, signature, jwk) {
  try {
    const key = createPublicKey({ key: jwk, format: 'jwk' });
    const verifier = createVerify('RSA-SHA256');
    verifier.update(signingInput);
    verifier.end();
    return verifier.verify(key, signature, 'base64url');
  } catch {
    return false;
  }
}

export async function verifyAppCheckToken(token, projectNumber, fetchImpl = fetch) {
  const decoded = decodeFirebaseIdToken(token);
  if (!decoded || decoded.header?.alg !== 'RS256' || !decoded.header?.kid) return null;
  const keys = await getAppCheckJwks(fetchImpl);
  const jwk = keys.get(decoded.header.kid);
  if (!jwk || !verifyAppCheckSignature(decoded.signingInput, decoded.signature, jwk)) return null;
  return readAppCheckClaims(decoded.payload, projectNumber);
}

function headerToken(event) {
  const headers = event?.headers || {};
  return headers['x-firebase-appcheck'] || headers['X-Firebase-AppCheck'] || '';
}

export async function requireAppCheck(event, { fetchImpl = fetch, projectNumber = process.env.FIREBASE_PROJECT_NUMBER } = {}) {
  const mode = appCheckMode();
  if (mode === 'off') return { ok: true, skipped: true };
  try {
    const claims = await verifyAppCheckToken(headerToken(event), projectNumber, fetchImpl);
    if (claims) return { ok: true, claims };
  } catch {
    // Fall through to the mode decision below.
  }
  if (mode === 'monitor') return { ok: true, monitor: true };
  return { ok: false, status: 401, error: 'Không xác minh được ứng dụng.' };
}
