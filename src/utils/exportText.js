import { formatDateTime } from '../lib/firestore.js';
import { formatLessonKey } from '../lib/submissionFileName.js';

export async function copyToClipboard(text) {
  await navigator.clipboard.writeText(text);
}

export function formatProgressReport(report, { displayName } = {}) {
  const studentName = displayName || report.studentName;
  return [
    `Học sinh: ${studentName}`,
    `Dự án: ${report.projectName || '—'}`,
    report.lessonKey ? `Buổi: ${formatLessonKey(report.lessonKey)}` : '',
    `Tiến độ: ${report.progressPercent}% - ${report.stage} - ${report.status}`,
    `Đã làm: ${report.doneToday}`,
    `Mục tiêu tiếp theo: ${report.nextGoal}`,
    report.difficulties ? `Khó khăn: ${report.difficulties}` : '',
    report.projectGithubUrl ? `GitHub: ${report.projectGithubUrl}` : '',
    report.projectCanvaUrl ? `Canva: ${report.projectCanvaUrl}` : '',
    report.projectSlidesUrl ? `Slides: ${report.projectSlidesUrl}` : '',
    report.projectOtherUrl ? `Link khác: ${report.projectOtherUrl}` : '',
    report.submittedAt ? `Thời gian: ${formatDateTime(report.submittedAt)}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildClassExport(header, items, formatter, separator = '\n---\n') {
  return [header, '', ...items.map((item) => `${formatter(item)}${separator}`)].join('\n').trim();
}
