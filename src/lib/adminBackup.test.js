import { describe, expect, it } from 'vitest';
import { ADMIN_BACKUP_CLASS_LIMIT, assembleAdminBackup } from './adminBackup.js';

describe('assembleAdminBackup', () => {
  it('marks a backup incomplete when a program read fails or a cap is hit', () => {
    const partial = assembleAdminBackup({
      classes: [{ classCode: 'WEB' }],
      students: [],
      programs: [{ id: 'web' }],
      failedProgramIds: ['web'],
      exportedAt: '2026-12-12T00:00:00.000Z',
      source: { appVersion: 'test' },
    });
    expect(partial.complete).toBe(false);
    expect(partial.payload.complete).toBe(false);
    expect(partial.warnings.join(' ')).toContain('web');
    expect(partial.payload.omitted).toContain('submissions');

    const capped = assembleAdminBackup({
      classes: Array.from({ length: ADMIN_BACKUP_CLASS_LIMIT }, (_, index) => ({ classCode: `C${index}` })),
      students: [],
      programs: [],
      exportedAt: '2026-12-12T00:00:00.000Z',
    });
    expect(capped.complete).toBe(false);
    expect(capped.warnings[0]).toContain(String(ADMIN_BACKUP_CLASS_LIMIT));
  });

  it('marks a backup complete only when every loaded section is inside the cap', () => {
    const result = assembleAdminBackup({
      classes: [{ classCode: 'WEB' }],
      students: [{ id: 's1' }],
      programs: [{ id: 'web' }],
      exportedAt: '2026-12-12T00:00:00.000Z',
    });
    expect(result.complete).toBe(true);
    expect(result.payload.warnings).toEqual([]);
  });
});
