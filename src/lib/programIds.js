/**
 * Map ID cũ → ID chuẩn (dùng cho quiz bank keys khi ghi).
 * Bài giảng luôn ghi theo document ID thực trên Firestore (getProgramDocId).
 */
export const PROGRAM_ID_ALIASES = {
  'python-app-basic': 'python-basic',
  'python-app-advanced': 'python-advanced',
};

export function resolveProgramId(programId) {
  if (!programId) return programId;
  return PROGRAM_ID_ALIASES[programId] ?? programId;
}

/** Các curriculumPrograms/{id} cần thử khi đọc (ưu tiên id gốc trước). */
export function programDocIdCandidates(programId) {
  if (!programId) return [];
  const ids = [];
  const seen = new Set();
  const add = (id) => {
    if (!id || seen.has(id)) return;
    seen.add(id);
    ids.push(id);
  };

  add(programId);
  add(resolveProgramId(programId));
  for (const [legacy, canonical] of Object.entries(PROGRAM_ID_ALIASES)) {
    if (
      legacy === programId ||
      canonical === programId ||
      canonical === resolveProgramId(programId)
    ) {
      add(legacy);
      add(canonical);
    }
  }
  return ids;
}
