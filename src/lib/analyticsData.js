import { listReportsByClass } from '../services/reports.service.js';

const REPORT_LIMIT = 100;

/** Active students already loaded with the admin base, limited to these class codes. */
export function studentsInClassCodes(students, classCodes) {
  const codes = new Set((classCodes || []).filter(Boolean));
  return (students || []).filter((student) => student.active && codes.has(student.classCode));
}

/**
 * One-shot analytics payloads — avoids N realtime listeners on Spark tier.
 */
export async function loadAnalyticsByClass(classCodes) {
  if (!classCodes.length) {
    return { reportsByClass: {} };
  }

  const pairs = await Promise.all(
    classCodes.map(async (classCode) => ({
      classCode,
      reports: await listReportsByClass(classCode, REPORT_LIMIT),
    })),
  );

  const reportsByClass = {};
  pairs.forEach(({ classCode, reports }) => {
    reportsByClass[classCode] = reports;
  });

  return { reportsByClass };
}
