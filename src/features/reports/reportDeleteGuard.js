export function reportDeleteBlockReason({ scopeStatus = '', truncated = false, type = '' } = {}) {
  if (scopeStatus === 'unknown') return 'unknown-course';
  if ((type === 'report' || type === 'lesson') && truncated) return 'truncated';
  return '';
}

export function deleteScopeStillMatches(pending, current) {
  if (!pending) return false;
  return pending.classCode === current.classCode
    && pending.courseKey === current.courseKey
    && pending.lessonKey === current.lessonKey;
}
