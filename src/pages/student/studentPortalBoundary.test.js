import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const STUDENT_DIRS = ['src/pages/student', 'src/features/student-portal'];
const FORBIDDEN = [
  'listReportsByStudent',
  'subscribeReportsByStudent',
  'getReport',
  'subscribeStudent',
  'subscribeActiveStudentsByClass',
  'subscribeStudentsByClass',
  'subscribeClass',
  'listMyDriveSubmissions',
  'getStudent',
];

function sourceFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(jsx?|mjs)$/.test(name) && !/\.test\./.test(name) ? [path] : [];
  });
}

describe('student portal data boundary', () => {
  it('never imports helpers that read private Firestore documents', () => {
    const offenders = [];
    for (const file of STUDENT_DIRS.flatMap(sourceFiles)) {
      const text = readFileSync(file, 'utf8');
      const imports = [...text.matchAll(/import\s*\{([^}]*)\}\s*from\s*['"][^'"]+['"]/g)]
        .flatMap((match) => match[1].split(',').map((name) => name.trim().split(/\s+as\s+/)[0]));
      for (const name of imports) {
        if (FORBIDDEN.includes(name)) offenders.push(`${file}: ${name}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
