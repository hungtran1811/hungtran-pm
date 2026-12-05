import { createSign, generateKeyPairSync } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { clearAppCheckCache, readAppCheckClaims, verifyAppCheckToken } from './appCheck.js';

const PROJECT_NUMBER = '123456789';

function b64url(value) {
  return Buffer.from(value).toString('base64url');
}

function signToken(privateKey, payload, kid = 'test-key') {
  const header = b64url(JSON.stringify({ alg: 'RS256', kid, typ: 'JWT' }));
  const body = b64url(JSON.stringify(payload));
  const input = `${header}.${body}`;
  const signer = createSign('RSA-SHA256');
  signer.update(input);
  signer.end();
  return `${input}.${signer.sign(privateKey, 'base64url')}`;
}

describe('App Check tokens', () => {
  it('accepts a token signed by the published key and rejects a bad audience', async () => {
    const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
    const jwk = publicKey.export({ format: 'jwk' });
    jwk.kid = 'test-key';
    jwk.alg = 'RS256';
    clearAppCheckCache();
    const fetchImpl = async () => ({
      ok: true,
      json: async () => ({ keys: [jwk] }),
    });
    const now = Math.floor(Date.now() / 1000);
    const token = signToken(privateKey, {
      iss: `https://firebaseappcheck.googleapis.com/${PROJECT_NUMBER}`,
      aud: [`projects/${PROJECT_NUMBER}`],
      exp: now + 60,
      sub: '1:123:web:abc',
    });
    await expect(verifyAppCheckToken(token, PROJECT_NUMBER, fetchImpl)).resolves.toEqual({
      appId: '1:123:web:abc',
    });

    const wrong = signToken(privateKey, {
      iss: `https://firebaseappcheck.googleapis.com/${PROJECT_NUMBER}`,
      aud: ['projects/999'],
      exp: now + 60,
      sub: '1:123:web:abc',
    });
    clearAppCheckCache();
    await expect(verifyAppCheckToken(wrong, PROJECT_NUMBER, fetchImpl)).resolves.toBeNull();
    expect(readAppCheckClaims({
      iss: `https://firebaseappcheck.googleapis.com/${PROJECT_NUMBER}`,
      aud: `projects/${PROJECT_NUMBER}`,
      exp: now - 5,
    }, PROJECT_NUMBER, now)).toBeNull();
  });
});
