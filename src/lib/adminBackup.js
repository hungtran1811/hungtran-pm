export const ADMIN_BACKUP_SCHEMA = 'hungtran-pm-admin-backup-v1';
export const ADMIN_BACKUP_CLASS_LIMIT = 500;
export const ADMIN_BACKUP_STUDENT_LIMIT = 2000;

const OMITTED_COLLECTIONS = [
  'reports',
  'submissions',
  'knowledgeReports',
  'spySessions',
  'minigameAttendance',
  'driveFiles',
];

export function assembleAdminBackup({
  classes = [],
  students = [],
  programs = [],
  failedProgramIds = [],
  exportedAt,
  source,
  classLimit = ADMIN_BACKUP_CLASS_LIMIT,
  studentLimit = ADMIN_BACKUP_STUDENT_LIMIT,
} = {}) {
  const warnings = [];
  if (classes.length >= classLimit) {
    warnings.push(`Danh sách lớp chạm giới hạn ${classLimit}. Backup có thể thiếu lớp.`);
  }
  if (students.length >= studentLimit) {
    warnings.push(`Danh sách học sinh chạm giới hạn ${studentLimit}. Backup có thể thiếu học sinh.`);
  }
  failedProgramIds.filter(Boolean).forEach((id) => {
    warnings.push(`Không tải đủ bài của chương trình ${id}.`);
  });

  return {
    complete: warnings.length === 0,
    warnings,
    payload: {
      schema: ADMIN_BACKUP_SCHEMA,
      exportedAt,
      complete: warnings.length === 0,
      warnings,
      source,
      classes,
      students,
      curriculumPrograms: programs,
      omitted: OMITTED_COLLECTIONS,
    },
  };
}
