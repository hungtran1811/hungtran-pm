import { Link } from 'react-router-dom';
import { ChevronRight, ExternalLink } from 'lucide-react';
import { Badge } from './Badge.jsx';
import { EmptyState } from './EmptyState.jsx';
import {
  classSessionLabel,
  formatFileRatio,
  formatReportRatio,
} from '../../lib/dashboardStats.js';
import { driveFolderUrl } from '../../lib/submissionAdmin.js';

function phaseSessionText(row) {
  const phase = row.phase === 'final' ? 'Làm sản phẩm' : 'Học';
  return `${phase} · ${classSessionLabel(row.currentSession)}`;
}

function rowSurfaceClass(row) {
  if (row.badge?.id === 'support') {
    return 'bg-red-50/80 dark:bg-red-500/10';
  }
  if (row.badge?.id && row.badge.id !== 'ok') {
    return 'bg-amber-50/70 dark:bg-amber-500/10';
  }
  return '';
}

function cardAccentClass(row) {
  if (row.badge?.id === 'support') return 'border-l-red-500';
  if (row.badge?.id && row.badge.id !== 'ok') return 'border-l-amber-400';
  return 'border-l-emerald-400';
}

function RatioValue({ text, missing = false }) {
  if (text === '—') {
    return <span className="text-muted">—</span>;
  }
  return (
    <span
      className={`tabular-nums font-medium ${
        missing ? 'text-warn' : 'text-ink'
      }`}
    >
      {text}
    </span>
  );
}

function ClassTitle({ row }) {
  return (
    <Link
      to={row.reportsHref}
      className="block min-w-0 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40"
    >
      <span className="font-medium text-brand-700 hover:underline dark:text-brand-200">{row.classCode}</span>
      {row.className ? (
        <span className="mt-0.5 block truncate text-xs text-muted">{row.className}</span>
      ) : null}
    </Link>
  );
}

function DriveFolderLink({ folderId }) {
  const href = driveFolderUrl(folderId);
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 dark:text-brand-200"
    >
      Drive
      <ExternalLink className="h-3 w-3" />
    </a>
  );
}

function SupportValue({ count }) {
  if (count > 0) {
    return <Badge tone="red">{count}</Badge>;
  }
  return <span className="tabular-nums text-muted">0</span>;
}

function FileValue({ row }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span title={row.filesUnavailable ? 'Không tải được bài nộp Drive' : undefined}>
        <RatioValue text={formatFileRatio(row)} missing={row.fileMissing > 0} />
      </span>
      <DriveFolderLink folderId={row.driveFolderId} />
    </div>
  );
}

function ClassOpsCard({ row, driveEnabled }) {
  return (
    <article className={`card space-y-3 border-l-4 p-4 ${cardAccentClass(row)}`}>
      <div className="flex items-start justify-between gap-3">
        <ClassTitle row={row} />
        <Badge tone={row.badge?.tone || 'green'}>{row.badge?.label || 'OK'}</Badge>
      </div>
      <p className="text-sm text-muted">{phaseSessionText(row)}</p>
      <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
        <div>
          <dt className="text-xs text-muted">HS</dt>
          <dd className="tabular-nums font-medium text-ink">{row.students}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Hỗ trợ</dt>
          <dd className="mt-0.5">
            <SupportValue count={row.needSupport} />
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Báo cáo</dt>
          <dd>
            <RatioValue text={formatReportRatio(row)} missing={row.reportMissing > 0} />
          </dd>
        </div>
        {driveEnabled ? (
          <div>
            <dt className="text-xs text-muted">File buổi này</dt>
            <dd className="mt-0.5">
              <FileValue row={row} />
            </dd>
          </div>
        ) : null}
      </dl>
      <Link
        to={row.reportsHref}
        className="inline-flex min-h-10 items-center gap-1 text-sm font-medium text-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 dark:text-brand-200"
      >
        Mở báo cáo
        <ChevronRight className="h-4 w-4" />
      </Link>
    </article>
  );
}

export function OpsAttentionList({ items, hasOpenClasses }) {
  if (!hasOpenClasses) {
    return (
      <p className="rounded-2xl border border-line bg-surface px-4 py-3 text-sm text-muted">
        Chưa có lớp đang mở.
      </p>
    );
  }

  if (!items.length) {
    return (
      <p className="rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
        Mọi lớp đang ổn.
      </p>
    );
  }

  return (
    <ul className="overflow-hidden rounded-2xl border border-line bg-surface">
      {items.map((item) => (
        <li key={`${item.classCode}-${item.id}`} className="border-b border-line last:border-b-0">
          <Link
            to={item.href}
            className="flex items-center gap-3 px-3 py-2.5 transition hover:bg-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500/40"
          >
            <Badge tone={item.tone}>{item.label}</Badge>
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium text-ink">{item.classCode}</p>
              <p className="truncate text-xs text-muted">{item.detail}</p>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function ClassOpsBoard({ rows, driveEnabled = false }) {
  if (!rows.length) {
    return (
      <EmptyState
        title="Chưa có lớp đang mở"
        description="Khi có lớp active, bảng này hiện buổi, hỗ trợ, báo cáo và file buổi hiện tại."
      />
    );
  }

  return (
    <>
      <div className="space-y-3 lg:hidden">
        {rows.map((row) => (
          <ClassOpsCard key={row.classCode} row={row} driveEnabled={driveEnabled} />
        ))}
      </div>

      <div className="hidden overflow-hidden rounded-2xl border border-line bg-surface lg:block">
        <div className="max-h-[min(640px,calc(100vh-16rem))] overflow-y-auto">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 z-10 bg-soft">
              <tr className="border-b border-line text-xs font-medium text-muted">
                <th className="bg-soft px-3 py-2.5">Lớp</th>
                <th className="bg-soft px-3 py-2.5">Buổi</th>
                <th className="bg-soft px-3 py-2.5">HS</th>
                <th className="bg-soft px-3 py-2.5">Hỗ trợ</th>
                <th className="bg-soft px-3 py-2.5">Báo cáo</th>
                {driveEnabled ? (
                  <th className="bg-soft px-3 py-2.5">File</th>
                ) : null}
                <th className="bg-soft px-3 py-2.5">Tình trạng</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.classCode}
                  className={`border-b border-line ${rowSurfaceClass(row)}`}
                >
                  <td className="px-3 py-2.5">
                    <ClassTitle row={row} />
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-ink">
                    {phaseSessionText(row)}
                  </td>
                  <td className="px-3 py-2.5 tabular-nums">{row.students}</td>
                  <td className="px-3 py-2.5">
                    <SupportValue count={row.needSupport} />
                  </td>
                  <td className="px-3 py-2.5">
                    <RatioValue text={formatReportRatio(row)} missing={row.reportMissing > 0} />
                  </td>
                  {driveEnabled ? (
                    <td className="px-3 py-2.5">
                      <FileValue row={row} />
                    </td>
                  ) : null}
                  <td className="px-3 py-2.5">
                    <Badge tone={row.badge?.tone || 'green'}>{row.badge?.label || 'OK'}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
