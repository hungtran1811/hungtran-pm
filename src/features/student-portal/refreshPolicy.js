export const REFRESH_BASE_MS = 60_000;
export const REFRESH_AWAITING_MS = 30_000;
export const REFRESH_MIN_GAP_MS = 20_000;
export const REFRESH_MAX_BACKOFF_MS = 10 * 60_000;

/** Next workspace refresh: 60s normally, 30s while a proposal waits, longer after errors. */
export function nextRefreshDelay({
  awaitingReview = false,
  failures = 0,
  retryAfterSeconds = 0,
  random = Math.random,
} = {}) {
  const base = awaitingReview ? REFRESH_AWAITING_MS : REFRESH_BASE_MS;
  let delay = base * (0.8 + random() * 0.4);
  if (failures > 0) delay = Math.min(REFRESH_MAX_BACKOFF_MS, base * 2 ** failures);
  if (retryAfterSeconds > 0) delay = Math.max(delay, retryAfterSeconds * 1000);
  return Math.round(delay);
}
