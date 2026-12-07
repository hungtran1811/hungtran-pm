import { Inbox } from 'lucide-react';

export function EmptyState({ title = 'Chưa có dữ liệu', description, icon, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-surface px-6 py-12 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-soft text-muted">
        {icon || <Inbox className="h-7 w-7" />}
      </div>
      <p className="mt-3 text-base font-medium text-ink">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-muted">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
