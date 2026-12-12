import { describe, expect, it } from 'vitest';
import { checkRateLimit } from './rateLimit.js';

describe('checkRateLimit', () => {
  it('counts inside one process and does not share state across keys', () => {
    const key = `test:${Date.now()}:ip`;
    expect(checkRateLimit(key, { max: 1, windowMs: 1000 })).toBe(true);
    expect(checkRateLimit(key, { max: 1, windowMs: 1000 })).toBe(false);
    expect(checkRateLimit(`${key}:other`, { max: 1, windowMs: 1000 })).toBe(true);
  });
});
