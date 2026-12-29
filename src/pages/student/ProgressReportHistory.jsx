import { useEffect, useState } from 'react';
import { ChevronDown, History } from 'lucide-react';
import { Badge } from '../../ui/components/Badge.jsx';
import { EmptyState } from '../../ui/components/EmptyState.jsx';
import { STAGE_TONES, STATUS_TONES } from '../../constants/index.js';
import { formatDateTime } from '../../lib/firestore.js';
import { courseWindowContains } from '../../lib/courseHistory.js';
import { formatLessonKey } from '../../lib/submissionFileName.js';
import { readReceipts, RECEIPTS_EVENT, receiptKey } from '../../lib/studentDeviceReceipts.js';

/** Report receipts saved on this device for the current course, newest first. */
export function deviceReportReceipts(classCode, studentId, since = null) {
  return readReceipts(classCode, studentId)
    .filter((row) => row.kind === 'report')
    .filter((row) => !since || courseWindowContains(new Date(row.at), since, null))
    .reverse();
}

function useDeviceReports(classCode, studentId, since) {
  const [rows, setRows] = useState(() => deviceReportReceipts(classCode, studentId, since));

  useEffect(() => {
    const reload = () => setRows(deviceReportReceipts(classCode, studentId, since));
    reload();
    const onReceipts = (event) => {
      if (event.detail?.classCode === classCode && event.detail?.studentId === studentId) reload();
    };
    const onStorage = (event) => {
      if (event.key === receiptKey(classCode, studentId)) reload();
    };
    window.addEventListener(RECEIPTS_EVENT, onReceipts);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(RECEIPTS_EVENT, onReceipts);
      window.removeEventListener('storage', onStorage);
    };
  }, [classCode, studentId, since]);

  return rows;
}

function ReceiptRow({ receipt }) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 px-4 py-3 dark:border-slate-700">
      {Number.isInteger(receipt.progressPercent) ? (
        <span className="text-lg font-bold tabular-nums text-brand-600 dark:text-brand-400">
          {receipt.progressPercent}%
        </span>
      ) : null}
      {receipt.status ? <Badge tone={STATUS_TONES[receipt.status] || 'slate'}>{receipt.status}</Badge> : null}
      {receipt.lessonKey ? <Badge tone="slate">{formatLessonKey(receipt.lessonKey)}</Badge> : null}
      {receipt.stage ? <Badge tone={STAGE_TONES[receipt.stage] || 'slate'}>{receipt.stage}</Badge> : null}
      <span className="ml-auto text-xs text-slate-500">{formatDateTime(receipt.at)}</span>
    </div>
  );
}

const PRIVACY_NOTE = 'Chỉ hiện các lần gửi từ máy này. Giáo viên giữ toàn bộ báo cáo.';

export function ProgressReportHistory({ classCode, studentId, embedded = false, since = null }) {
  const reports = useDeviceReports(classCode, studentId, since);

  if (embedded) {
    return (
      <details className="group rounded-xl border border-slate-200 bg-slate-50/70 dark:border-slate-700 dark:bg-slate-800/40">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 marker:content-none dark:text-slate-200 [&::-webkit-details-marker]:hidden">
          <History className="h-4 w-4 shrink-0 text-slate-500" />
          <span className="min-w-0 flex-1">
            {reports.length ? `Đã gửi ${reports.length} báo cáo từ máy này` : 'Biên lai báo cáo trên máy này'}
          </span>
          <ChevronDown className="h-4 w-4 shrink-0 text-slate-400 motion-safe:transition group-open:rotate-180" />
        </summary>
        <div className="space-y-2 border-t border-slate-200 px-4 py-3 dark:border-slate-700">
          {reports.length ? (
            reports.map((receipt) => <ReceiptRow key={`${receipt.at}-${receipt.lessonKey}`} receipt={receipt} />)
          ) : (
            <p className="text-sm text-slate-500">Gửi báo cáo ở bước 1 để thấy biên lai tại đây.</p>
          )}
          <p className="text-xs text-slate-500">{PRIVACY_NOTE}</p>
        </div>
      </details>
    );
  }

  if (reports.length === 0) {
    return (
      <EmptyState
        icon={<History className="h-7 w-7" />}
        title="Chưa có biên lai trên máy này"
        description={PRIVACY_NOTE}
      />
    );
  }

  return (
    <div className="card space-y-3 p-5">
      <div className="flex items-center gap-2">
        <History className="h-5 w-5 text-slate-500" />
        <h3 className="font-semibold text-slate-800 dark:text-slate-100">
          Báo cáo đã gửi từ máy này ({reports.length})
        </h3>
      </div>
      <div className="space-y-2">
        {reports.map((receipt) => <ReceiptRow key={`${receipt.at}-${receipt.lessonKey}`} receipt={receipt} />)}
      </div>
      <p className="text-xs text-slate-500">{PRIVACY_NOTE}</p>
    </div>
  );
}
