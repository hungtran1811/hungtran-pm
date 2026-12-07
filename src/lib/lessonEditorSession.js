export function canSaveLessons({ loadedProgramId = '', selectedProgramId = '', loading = false } = {}) {
  return Boolean(loadedProgramId) && !loading && loadedProgramId === selectedProgramId;
}

export function programSwitchAction({
  dirty = false,
  loading = false,
  saving = false,
  nextId = '',
  currentId = '',
} = {}) {
  if (!nextId || nextId === currentId) return 'ignore';
  if (loading || saving) return 'block';
  if (dirty) return 'confirm';
  return 'apply';
}
