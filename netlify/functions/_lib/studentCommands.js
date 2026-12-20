import { FieldValue } from 'firebase-admin/firestore';
import { isLegacyUnapprovedProject, isProjectNameApproved } from '../../../src/lib/classFinalMode.js';
import { dateKey } from '../../../src/lib/firestore.js';
import { validateProjectLinks } from '../../../src/lib/projectLinks.js';
import { isValidLessonKey, normalizeLessonKey } from '../../../src/lib/submissionFileName.js';
import { resolveDifficulties } from '../../../src/lib/progressReports.js';
import { applyLinkPatch } from '../../../src/lib/studentPortalDto.js';
import { namesMatch } from '../../../src/lib/normalizeStudentName.js';

const OPERATION_ID = /^[A-Za-z0-9_-]{8,80}$/;

export function assertOperationId(value) {
  const operationId = String(value || '').trim();
  if (!OPERATION_ID.test(operationId)) {
    return { ok: false, error: 'Mã thao tác không hợp lệ.' };
  }
  return { ok: true, operationId };
}

export function reportDocId(studentId, operationId) {
  return `op_${studentId}_${operationId}`.replace(/[^\w-]/g, '_').slice(0, 700);
}

export function buildProgressReportWrite({ student, classData, form, existing }) {
  if (classData.status !== 'active' || classData.hidden === true) {
    return { ok: false, status: 403, error: 'Lớp này không nhận báo cáo.' };
  }
  if (classData.curriculumPhase !== 'final' || classData.finalMode === 'exam') {
    return { ok: false, status: 403, error: 'Lớp này chưa mở báo cáo tiến độ.' };
  }
  const lessonKey = normalizeLessonKey(form.lessonKey);
  if (!isValidLessonKey(lessonKey)) {
    return { ok: false, status: 400, error: 'Buổi học không hợp lệ.' };
  }
  const progressPercent = Number(form.progressPercent);
  if (!Number.isInteger(progressPercent) || progressPercent < 0 || progressPercent > 100) {
    return { ok: false, status: 400, error: 'Phần trăm tiến độ không hợp lệ.' };
  }
  const doneToday = String(form.doneToday || '').trim();
  const nextGoal = String(form.nextGoal || '').trim();
  if (doneToday.length < 10 || nextGoal.length < 10) {
    return { ok: false, status: 400, error: 'Hãy viết rõ đã làm và mục tiêu, mỗi phần ít nhất 10 ký tự.' };
  }
  const links = applyLinkPatch(student, {
    github: form.github,
    canva: form.canva,
    slides: form.slides,
    other: form.other,
  });
  const linkValidation = validateProjectLinks({
    githubUrl: links.projectGithubUrl,
    canvaUrl: links.projectCanvaUrl,
    slidesUrl: links.projectSlidesUrl,
    otherUrl: links.projectOtherUrl,
  });
  if (linkValidation.error) return { ok: false, status: 400, error: linkValidation.error };
  const report = {
    classId: classData.classCode,
    classCode: classData.classCode,
    studentId: student.id,
    studentName: student.fullName,
    projectName: student.projectName || '',
    progressPercent,
    stage: String(form.stage || student.currentStage || '').trim(),
    status: String(form.status || '').trim(),
    doneToday,
    nextGoal,
    difficulties: resolveDifficulties(form.status, form.difficulties),
    projectGithubUrl: linkValidation.githubUrl,
    projectCanvaUrl: linkValidation.canvaUrl,
    projectSlidesUrl: linkValidation.slidesUrl,
    projectOtherUrl: linkValidation.otherUrl,
    lessonKey,
    source: 'student-form',
    submittedDateKey: dateKey(),
  };
  // Only students with an approved project name store reports. Everyone else gets the same
  // answer and nothing is written, so the response does not reveal the approval state.
  if (!isProjectNameApproved(student)) return { ok: true, skip: true, report };
  // A reused operation keeps the first write whatever its content; a 409 on different content
  // would reveal which students can store reports.
  if (existing) return { ok: true, replay: true, report };
  const stalled = progressPercent <= Number(student.currentProgressPercent || 0)
    ? Number(student.progressStalledCount || 0) + 1
    : 0;
  return { ok: true, replay: false, report, stalled };
}

export function buildProposalWrite(student, classData, form) {
  if (classData.status !== 'active' || classData.hidden === true || classData.finalMode === 'exam') {
    return { ok: false, status: 403, error: 'Lớp này không nhận đề xuất dự án.' };
  }
  const projectName = String(form.projectName || '').trim();
  const topic = String(form.projectTopic || '').trim();
  const problem = String(form.projectProblemSolution || '').trim();
  const features = String(form.projectPlannedFeatures || '').trim();
  if (projectName.length < 3 || projectName.length > 80) {
    return { ok: false, status: 400, error: 'Tên dự án cần từ 3 đến 80 ký tự.' };
  }
  if (topic.length < 3 || topic.length > 120) {
    return { ok: false, status: 400, error: 'Chủ đề cần từ 3 đến 120 ký tự.' };
  }
  if (problem.length < 10 || problem.length > 800 || features.length < 10 || features.length > 800) {
    return { ok: false, status: 400, error: 'Phần mô tả cần từ 10 đến 800 ký tự.' };
  }
  // Only a first or rejected proposal is stored. Pending, approved and legacy names are kept.
  // Callers get the same response either way so the portal cannot learn the proposal state.
  const status = student.projectNameStatus || '';
  const canPropose = status === 'rejected'
    || (!status && !isLegacyUnapprovedProject(student) && !String(student.projectNameSubmission || '').trim());
  if (!canPropose) return { ok: true, patch: null };
  return {
    ok: true,
    patch: {
      projectNameSubmission: projectName,
      projectNameStatus: 'pending',
      projectNameReviewNote: '',
      projectTopic: topic,
      projectProblemSolution: problem,
      projectPlannedFeatures: features,
    },
  };
}

export function buildLinkWrite(student, classData, form) {
  if (classData.status !== 'active' || classData.hidden === true) {
    return { ok: false, status: 403, error: 'Lớp này không nhận liên kết.' };
  }
  const patch = applyLinkPatch(student, form.links || {}, form.confirmClear || []);
  const linkValidation = validateProjectLinks({
    githubUrl: patch.projectGithubUrl,
    canvaUrl: patch.projectCanvaUrl,
    slidesUrl: patch.projectSlidesUrl,
    otherUrl: patch.projectOtherUrl,
  });
  if (linkValidation.error) return { ok: false, status: 400, error: linkValidation.error };
  return {
    ok: true,
    patch: {
      projectGithubUrl: linkValidation.githubUrl,
      projectCanvaUrl: linkValidation.canvaUrl,
      projectSlidesUrl: linkValidation.slidesUrl,
      projectOtherUrl: linkValidation.otherUrl,
    },
  };
}

export function buildLessonOpenedWrite(student, classData, form) {
  if (!['active', 'completed', 'archived'].includes(classData.status) || classData.hidden === true) {
    return { ok: false, status: 403, error: 'Không ghi được bài đã mở.' };
  }
  const lessonId = String(form.lessonId || '').trim();
  const sessionNumber = Number(form.sessionNumber);
  if (!lessonId || lessonId.length > 120 || !Number.isInteger(sessionNumber) || sessionNumber < 1 || sessionNumber > 50) {
    return { ok: false, status: 400, error: 'Bài học không hợp lệ.' };
  }
  const current = Array.isArray(student.openedLessonIds) ? student.openedLessonIds.filter((id) => typeof id === 'string') : [];
  let openedLessonIds = current.includes(lessonId) ? current : [...current, lessonId];
  if (openedLessonIds.length > 200) openedLessonIds = openedLessonIds.slice(-200);
  return {
    ok: true,
    patch: {
      lastOpenedLessonId: lessonId,
      lastOpenedSessionNumber: sessionNumber,
      openedLessonIds,
    },
  };
}

export function namesMatchStudent(inputName, student) {
  return namesMatch(inputName, student.fullName);
}

export function stamp(patch) {
  return { ...patch, updatedAt: FieldValue.serverTimestamp() };
}
