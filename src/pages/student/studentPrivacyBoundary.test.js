import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  FEATURE_CODE_UPLOAD_ENABLED,
  FEATURE_KNOWLEDGE_FEEDBACK_ENABLED,
} from '../../config/features.js';

const ROOTS = ['src/pages/student', 'src/features/student-portal'];

const ALLOWED_SERVICE_IMPORTS = new Set([
  'curriculum.service.js:getCurriculumProgram',
  'curriculum.service.js:getProgramLesson',
  'curriculum.service.js:subscribeCurriculumProgram',
  'studentGate.service.js:fetchClassContext',
  'studentGate.service.js:fetchClassRoster',
  'studentGate.service.js:fetchStudentWorkspace',
  'studentGate.service.js:resolveClassCode',
  // Live class document, read as on main; the portal keeps only the class-level game session ids.
  'classes.service.js:subscribeClass',
  'students.service.js:submitProjectLinks',
  'students.service.js:submitProjectName',
  'students.service.js:recordLessonOpened',
  'reports.service.js:submitProgressReport',
  'driveSubmission.service.js:submitDriveFiles',
  // Behind FEATURE_KNOWLEDGE_FEEDBACK_ENABLED / FEATURE_CODE_UPLOAD_ENABLED (asserted off below).
  'knowledgeReports.service.js:getStudentFeedbackLessonIds',
  'knowledgeReports.service.js:subscribeFeedbackReceipt',
  'knowledgeReports.service.js:submitKnowledgeReport',
  'codeSubmissions.service.js:deleteCodeFile',
  'codeSubmissions.service.js:subscribeCodeSubmissionsByStudent',
  'codeSubmissions.service.js:uploadCodeFile',
]);

// Spy and Coding Showdown mini-game state stay out of Gate 1 scope; they carry no Admin-only data.
const ALLOWED_SERVICE_MODULES = new Set(['spy.service.js', 'showdown.service.js']);

const ADMIN_ONLY_FIELD_READ =
  /\bstudent\??\.(projectName\w*|projectTopic|projectProblemSolution|projectPlannedFeatures|project\w+Url|current(ProgressPercent|Stage|Status|Difficulties)|latestReportId|lastReportedAt|openedLessonIds|progressStalledCount)\b/;

function sourceFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(js|jsx)$/.test(name) && !name.includes('.test.') ? [path] : [];
  });
}

const files = ROOTS.flatMap((root) => sourceFiles(root));

// Kept from main but not rendered anywhere; the test below fails if something starts importing it.
const UNUSED_LEGACY_FILES = new Set(['ProductWaterfallPanel.jsx']);
const isUnusedLegacy = (file) => UNUSED_LEGACY_FILES.has(file.split(/[\\/]/).pop());

function serviceImports(source) {
  const rows = [];
  const pattern = /import\s*\{([^}]*)\}\s*from\s*'[./]+\/services\/([\w.]+)'/g;
  for (const match of source.matchAll(pattern)) {
    match[1]
      .split(',')
      .map((name) => name.trim().split(/\s+as\s+/)[0])
      .filter(Boolean)
      .forEach((name) => rows.push(`${match[2]}:${name}`));
  }
  return rows;
}

describe('student portal privacy boundary', () => {
  it('scans the student portal sources', () => {
    expect(files.length).toBeGreaterThan(10);
  });

  it('imports only write actions and public content services', () => {
    const offenders = files.flatMap((file) =>
      serviceImports(readFileSync(file, 'utf8'))
        .filter((entry) => !ALLOWED_SERVICE_MODULES.has(entry.split(':')[0]))
        .filter((entry) => !ALLOWED_SERVICE_IMPORTS.has(entry))
        .map((entry) => `${relative(process.cwd(), file)} -> ${entry}`),
    );
    expect(offenders).toEqual([]);
  });

  it('never reads Admin-only fields from the student object', () => {
    const offenders = files
      .filter((file) => !isUnusedLegacy(file))
      .filter((file) => ADMIN_ONLY_FIELD_READ.test(readFileSync(file, 'utf8')));
    expect(offenders.map((file) => relative(process.cwd(), file))).toEqual([]);
  });

  it('keeps unused legacy panels out of every render path', () => {
    const importers = files.flatMap((file) => {
      const source = readFileSync(file, 'utf8');
      return [...UNUSED_LEGACY_FILES]
        .filter((name) => source.includes(name.replace(/\.jsx$/, '')) && !file.endsWith(name))
        .map((name) => `${relative(process.cwd(), file)} -> ${name}`);
    });
    expect(importers).toEqual([]);
  });

  it('keeps student flows that read Admin-only collections switched off', () => {
    expect(FEATURE_KNOWLEDGE_FEEDBACK_ENABLED).toBe(false);
    expect(FEATURE_CODE_UPLOAD_ENABLED).toBe(false);
  });
});
