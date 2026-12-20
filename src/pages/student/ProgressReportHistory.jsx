import { useEffect, useState } from 'react';
import { ChevronDown, History } from 'lucide-react';
import { Badge } from '../../ui/components/Badge.jsx';
import { EmptyState } from '../../ui/components/EmptyState.jsx';
import { formatDateTime } from '../../lib/firestore.js';
import { courseWindowContains } from '../../lib/courseHistory.js';
import { formatLessonKey } from '../../lib/submissionFileName.js';
import { RECEIPTS_EVENT, readReceipts } from '../../lib/studentDeviceReceipts.js';

const DEVICE_NOTE = 'Chỉ hiện báo cáo gửi từ máy này. Nội dung và tiến độ do giáo viên quản lý.';

function keepCurrentCourse(rows, since) {
  if (!since) return rows;
  return rows.filter((row) => courseWindowContains(row.at, since, null));
}

function loadReportReceipts(classCode, studentId, since) {
  const rows = readReceipts(classCode, studentId).filter((row) => row.kind === 'report');
  return keepCurrentCourse(rows, since).reverse();
}

function ReceiptList({ receipts }) {
  return (
    <ul className="space-y-2">
      {receipts.map((receipt, index) => (
        <li
          key={`${receipt.at}-${index}`}
          className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm dark:border-slate-700"
        >
          {receipt.lessonKey ? <Badge tone="slate">{formatLessonKey(receipt.lessonKey)}</Badge> : null}
          <span className="text-slate-600 dark:text-slate-300">
            Đã gửi{receipt.at ? ` lúc ${formatDateTime(receipt.at)}` : ''}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function ProgressReportHistory({ classCode, studentId, embedded = false, since = null }) {
  const [receipts, setReceipts] = useState(() => loadReportReceipts(classCode, studentId, since));

  useEffect(() => {
    const reload = () => setReceipts(loadReportReceipts(classCode, studentId, since));
    reload();
    window.addEventListener(RECEIPTS_EVENT, reload);
    window.addEventListener('storage', reload);
    return () => {
      window.removeEventListener(RECEIPTS_EVENT, reload);
      window.removeEventListener('storage', reload);
    };
  }, [classCode, studentId, since]);

  if (embedded) {
    const summaryLabel = receipts.length
      ? `Máy này đã gửi ${receipts.length} báo cáo`
      : 'Chưa có báo cáo gửi từ máy này';

    return (
      <details className="group rounded-xl border border-slate-200 bg-slate-50/70 dark:border-slate-700 dark:bg-slate-800/40">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 marker:content-none dark:text-slate-200 [&::-webkit-details-marker]:hidden">
          <History className="h-4 w-4 shrink-0 text-slate-500" />
          <span className="min-w-0 flex-1">{summaryLabel}</span>
          <ChevronDown className="h-4 w-4 shrink-0 text-slate-400 motion-safe:transition group-open:rotate-180" />
        </summary>
        <div className="space-y-2 border-t border-slate-200 px-4 py-3 dark:border-slate-700">
          {receipts.length ? <ReceiptList receipts={receipts} /> : null}
          <p className="text-xs text-slate-500">{DEVICE_NOTE}</p>
        </div>
      </details>
    );
  }

  if (receipts.length === 0) {
    return (
      <EmptyState
        icon={<History className="h-7 w-7" />}
        title="Chưa có báo cáo gửi từ máy này"
        description={DEVICE_NOTE}
      />
    );
  }

  return (
    <div className="card space-y-3 p-5">
      <div className="flex items-center gap-2">
        <History className="h-5 w-5 text-slate-500" />
        <h3 className="font-semibold text-slate-800 dark:text-slate-100">
          Báo cáo đã gửi từ máy này ({receipts.length})
        </h3>
      </div>
      <ReceiptList receipts={receipts} />
      <p className="text-xs text-slate-500">{DEVICE_NOTE}</p>
    </div>
  );
}
