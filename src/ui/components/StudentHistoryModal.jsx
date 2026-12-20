import { useEffect, useMemo, useState } from 'react';
import { Modal } from './Modal.jsx';
import { Badge } from './Badge.jsx';
import { Spinner } from './Spinner.jsx';
import { EmptyState } from './EmptyState.jsx';
import { StudentTextBlock } from './StudentTextBlock.jsx';
import { CodeSubmissionsPanel } from './CodeSubmissionsPanel.jsx';
import { ProjectLinksReadonly } from '../../pages/student/ProjectProductLinks.jsx';
import { useToast } from './Toast.jsx';
import { STAGE_TONES, STATUS_TONES } from '../../constants/index.js';
import { listReportsByStudent } from '../../services/reports.service.js';
import { listCodeSubmissionsByStudent } from '../../services/codeSubmissions.service.js';
import { formatDateTime, getErrorMessage } from '../../lib/firestore.js';
import { formatLessonKey } from '../../lib/submissionFileName.js';
import {
  FEATURE_CODE_UPLOAD_ENABLED,
  FEATURE_PROGRESS_REPORTS_ENABLED,
} from '../../config/features.js';

export function StudentHistoryModal({ student, onClose }) {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [reports, setReports] = useState([]);
  const [codeSubmissions, setCodeSubmissions] = useState([]);

  const loadReports = FEATURE_PROGRESS_REPORTS_ENABLED;
  const loadCode = FEATURE_CODE_UPLOAD_ENABLED;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const classCode = student.classId || student.classCode;
        const [r, code] = await Promise.all([
          loadReports ? listReportsByStudent(student.id) : Promise.resolve([]),
          loadCode ? listCodeSubmissionsByStudent(classCode, student.id) : Promise.resolve([]),
        ]);
        if (!cancelled) {
          setReports(r);
          setCodeSubmissions(code);
        }
      } catch (error) {
        if (!cancelled) toast.error(getErrorMessage(error));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [student.id, student.classId, student.classCode, loadReports, loadCode]);

  const classReports = useMemo(() => {
    const code = student.classId || student.classCode;
    return reports.filter((row) => !code || row.classId === code || row.classCode === code);
  }, [reports, student.classId, student.classCode]);

  const timeline = useMemo(
    () =>
      [...classReports].sort(
        (a, b) => (b.submittedAt?.getTime?.() ?? 0) - (a.submittedAt?.getTime?.() ?? 0),
      ),
    [classReports],
  );

  const latestReport = useMemo(() => {
    if (!classReports.length) return null;
    return [...classReports].sort(
      (a, b) => (b.submittedAt?.getTime?.() ?? 0) - (a.submittedAt?.getTime?.() ?? 0),
    )[0];
  }, [classReports]);
  const latestReportId = latestReport?.id || null;

  const codeFileCount = useMemo(
    () => codeSubmissions.reduce((sum, row) => sum + (row.files?.length ?? 0), 0),
    [codeSubmissions],
  );

  const classCode = student.classId || student.classCode;
  const showProgressStats = loadReports;
  const showCodeStats = loadCode;
  const statCols = [showProgressStats, showProgressStats, showCodeStats].filter(Boolean).length;

  return (
    <Modal
      open
      onClose={onClose}
      title={`Hồ sơ · ${student.fullName}`}
      size="xl"
    >
      <div className="space-y-4">
        <section className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Hồ sơ</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{student.fullName}</h3>
          </div>
          <p className="text-sm text-slate-500">{classCode}</p>
          <p className="mt-3 text-sm font-medium text-slate-800 dark:text-slate-100">
            {student.projectName || 'Chưa có dự án'}
          </p>
          <p className="text-sm text-slate-500">
            {student.currentStage || 'Chưa có giai đoạn'} · {student.currentProgressPercent ?? 0}%
          </p>
          <div className="mt-3">
            <ProjectLinksReadonly
              githubUrl={student.projectGithubUrl}
              canvaUrl={student.projectCanvaUrl}
              slidesUrl={student.projectSlidesUrl}
              otherUrl={student.projectOtherUrl}
            />
          </div>
          {latestReport ? (
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
              Báo cáo mới nhất · {formatLessonKey(latestReport.lessonKey)} · {formatDateTime(latestReport.submittedAt)}
            </p>
          ) : (
            <p className="mt-3 text-sm text-slate-500">Chưa có báo cáo trong lớp này.</p>
          )}
        </section>
        {statCols > 0 && (
          <div
            className={`grid gap-3 ${
              statCols === 1 ? 'grid-cols-1' : statCols === 2 ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'
            }`}
          >
            {showProgressStats && (
              <>
                <div className="rounded-xl bg-slate-50 p-3 text-center dark:bg-slate-800/50">
                  <p className="text-xs text-slate-500">Báo cáo tiến độ</p>
                  <p className="text-lg font-bold text-slate-800 dark:text-slate-100">{classReports.length}</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 text-center dark:bg-slate-800/50">
                  <p className="text-xs text-slate-500">Tiến độ hiện tại</p>
                  <p className="text-lg font-bold text-slate-800 dark:text-slate-100">
                    {student.currentProgressPercent ?? 0}%
                  </p>
                </div>
              </>
            )}
            {showCodeStats && (
              <div className="rounded-xl bg-slate-50 p-3 text-center dark:bg-slate-800/50">
                <p className="text-xs text-slate-500">File code</p>
                <p className="text-lg font-bold text-slate-800 dark:text-slate-100">{codeFileCount}</p>
              </div>
            )}
          </div>
        )}

        {(student.projectGithubUrl || student.projectCanvaUrl || student.projectSlidesUrl || student.projectOtherUrl) && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50">
            <p className="mb-2 text-xs font-medium text-slate-500">Liên kết sản phẩm</p>
            <ProjectLinksReadonly
              githubUrl={student.projectGithubUrl}
              canvaUrl={student.projectCanvaUrl}
              slidesUrl={student.projectSlidesUrl}
              otherUrl={student.projectOtherUrl}
            />
          </div>
        )}

        {showCodeStats && (
          <CodeSubmissionsPanel
            submissions={codeSubmissions}
            classCode={classCode}
            studentId={student.id}
          />
        )}

        {loading ? (
          <div className="flex justify-center py-10">
            <Spinner />
          </div>
        ) : timeline.length === 0 ? (
          <EmptyState
            title="Chưa có hoạt động"
            description={!loadReports ? 'Lịch sử báo cáo đang tắt.' : undefined}
          />
        ) : (
          <div className="space-y-3">
            {timeline.map((report, i) => (
              <TimelineReport
                key={`r-${i}`}
                report={report}
                isLatest={report.id === latestReportId}
              />
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}

function TimelineReport({ report, isLatest }) {
  return (
    <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <Badge tone="brand">Báo cáo tiến độ</Badge>
        {isLatest && <Badge tone="green">Mới nhất</Badge>}
        <Badge tone={STATUS_TONES[report.status] || 'slate'}>{report.status || '—'}</Badge>
        {report.stage ? <Badge tone={STAGE_TONES[report.stage] || 'slate'}>{report.stage}</Badge> : null}
        {report.lessonKey ? <Badge tone="slate">{formatLessonKey(report.lessonKey)}</Badge> : null}
        <span className="text-xs text-slate-400">{formatDateTime(report.submittedAt)}</span>
      </div>
      <p className="mb-3 text-sm text-slate-700 dark:text-slate-200">
        {report.progressPercent ?? 0}%
      </p>
      {report.doneToday ? <StudentTextBlock label="Đã làm được">{report.doneToday}</StudentTextBlock> : null}
      {report.nextGoal ? (
        <div className="mt-3">
          <StudentTextBlock label="Mục tiêu tiếp">{report.nextGoal}</StudentTextBlock>
        </div>
      ) : null}
      {report.difficulties?.trim() ? (
        <div className="mt-3">
          <StudentTextBlock label="Khó khăn">{report.difficulties}</StudentTextBlock>
        </div>
      ) : null}
    </div>
  );
}