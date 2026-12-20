import { History } from 'lucide-react';

const HISTORY_NOTE = 'Lịch sử báo cáo do giáo viên quản lý. Muốn biết báo cáo nào đã được ghi nhận, em hỏi giáo viên.';

/**
 * Reports are Admin-only and the portal cannot tell whether a report was stored without revealing
 * the proposal state, so there is no history or device receipt to show here.
 */
export function ProgressReportHistory({ embedded = false }) {
  return (
    <p
      className={`flex items-start gap-2 text-sm text-slate-600 dark:text-slate-300 ${
        embedded ? 'rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 dark:border-slate-700 dark:bg-slate-800/40' : 'card p-5'
      }`}
    >
      <History className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
      <span>{HISTORY_NOTE}</span>
    </p>
  );
}
