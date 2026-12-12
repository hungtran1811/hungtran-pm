import { listKnowledgeReportsByClass } from '../services/knowledgeReports.service.js';
import { listReportsByClass } from '../services/reports.service.js';
import { FEATURE_KNOWLEDGE_FEEDBACK_ENABLED } from '../config/features.js';

const FEEDBACK_LIMIT = 100;
const REPORT_LIMIT = 100;

/** Active students already loaded with the admin base, limited to these class codes. */
export function studentsInClassCodes(students, classCodes) {
  const codes = new Set((classCodes || []).filter(Boolean));
  return (students || []).filter((student) => student.active && codes.has(student.classCode));
}

/**
 * One-shot analytics payloads — avoids 2×N realtime listeners on Spark tier.
 * Callers that only render feedback must pass includeReports: false.
 */
export async function loadAnalyticsByClass(classCodes, {
  includeFeedback = true,
  includeReports = true,
} = {}) {
  if (!classCodes.length || (!includeFeedback && !includeReports)) {
    return { feedbacksByClass: {}, reportsByClass: {} };
  }

  const pairs = await Promise.all(
    classCodes.map(async (classCode) => {
      const [feedbacks, reports] = await Promise.all([
        includeFeedback && FEATURE_KNOWLEDGE_FEEDBACK_ENABLED
          ? listKnowledgeReportsByClass(classCode, FEEDBACK_LIMIT)
          : Promise.resolve([]),
        includeReports
          ? listReportsByClass(classCode, REPORT_LIMIT)
          : Promise.resolve([]),
      ]);
      return { classCode, feedbacks, reports };
    }),
  );

  const feedbacksByClass = {};
  const reportsByClass = {};
  pairs.forEach(({ classCode, feedbacks, reports }) => {
    feedbacksByClass[classCode] = feedbacks;
    reportsByClass[classCode] = reports;
  });

  return { feedbacksByClass, reportsByClass };
}
