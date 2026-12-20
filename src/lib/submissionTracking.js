/** Days without a progress report before flagging on dashboard/analytics. */
export const STALE_REPORT_DAYS = 7;

export function daysSince(date) {
  if (!date?.getTime) return null;
  const ms = Date.now() - date.getTime();
  return Math.floor(ms / (1000 * 60 * 60 * 24));
}

export function isStaleReport(lastReportedAt, thresholdDays = STALE_REPORT_DAYS) {
  if (!lastReportedAt) return true;
  const days = daysSince(lastReportedAt);
  return days === null || days >= thresholdDays;
}

export function studentsMissingReport(activeStudents, thresholdDays = STALE_REPORT_DAYS) {
  return activeStudents.filter((s) => isStaleReport(s.lastReportedAt, thresholdDays));
}
