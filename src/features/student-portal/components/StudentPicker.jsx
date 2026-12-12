import { useMemo, useState } from 'react';
import { ArrowRight, Users } from 'lucide-react';
import { Button } from '../../../ui/components/Button.jsx';
import { Field, Input } from '../../../ui/components/Field.jsx';
import { EmptyState } from '../../../ui/components/EmptyState.jsx';
import { FullPageLoader } from '../../../ui/components/Spinner.jsx';

function studentInitial(name = '') {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  return (parts[0]?.[0] || '?').toUpperCase();
}

export function StudentPicker({ students, onPick, classLabel, loading = false, error = '', onRetry }) {
  const [search, setSearch] = useState('');
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter((s) => s.fullName.toLowerCase().includes(q));
  }, [students, search]);

  if (loading && students.length === 0) {
    return <FullPageLoader label="Đang tải danh sách học sinh..." />;
  }

  if (error && students.length === 0) {
    return (
      <EmptyState
        icon={<Users className="h-7 w-7" />}
        title="Không tải được danh sách học sinh"
        description={error}
        action={onRetry ? <Button onClick={onRetry}>Thử lại</Button> : null}
      />
    );
  }

  if (students.length === 0) {
    return (
      <EmptyState
        icon={<Users className="h-7 w-7" />}
        title="Chưa có học sinh"
        description={classLabel ? `Lớp ${classLabel} chưa có danh sách tên.` : undefined}
      />
    );
  }

  return (
    <div className="mx-auto max-w-lg">
      {error ? (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-bad-bg px-4 py-3 text-sm text-bad">
          <p>{error}</p>
          {onRetry ? (
            <Button size="sm" variant="secondary" onClick={onRetry}>Thử lại</Button>
          ) : null}
        </div>
      ) : null}
      {classLabel ? (
        <p className="text-xs font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-400">
          {classLabel}
        </p>
      ) : null}
      <h2 className="mt-1 text-xl font-semibold text-slate-800 dark:text-slate-100">Chọn tên của bạn</h2>
      <div className="mt-4">
        <Field label="Tìm tên">
          <Input
            placeholder="Gõ vài chữ trong tên..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            autoFocus
            className="text-base"
          />
        </Field>
      </div>
      <div className="mt-3 space-y-2">
        {filtered.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => onPick(s)}
            className="card flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left transition hover:border-brand-400 hover:shadow-md active:scale-[0.98]"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-bold text-brand-700 dark:bg-brand-500/20 dark:text-brand-300">
              {studentInitial(s.fullName)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-base font-medium text-slate-800 dark:text-slate-100">{s.fullName}</span>
            </span>
            <ArrowRight className="h-5 w-5 shrink-0 text-brand-500" />
          </button>
        ))}
        {filtered.length === 0 && (
          <p className="py-6 text-center text-sm text-slate-400">Không tìm thấy tên phù hợp.</p>
        )}
      </div>
    </div>
  );
}
