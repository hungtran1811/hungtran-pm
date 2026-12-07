export const BADGE_TONES = {
  slate: 'bg-soft text-muted',
  blue: 'bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300',
  red: 'bg-bad-bg text-bad',
  amber: 'bg-warn-bg text-warn',
  green: 'bg-good-bg text-good',
  brand: 'bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200',
  violet: 'bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300',
};

export function badgeToneClass(tone = 'slate') {
  return BADGE_TONES[tone] || BADGE_TONES.slate;
}

export function chipToneClass(tone = 'slate', active = false) {
  if (active) {
    return `${badgeToneClass(tone)} ring-2 ring-inset ring-black/15 dark:ring-white/25`;
  }
  return 'bg-white text-slate-500 ring-1 ring-inset ring-slate-200 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-400 dark:ring-slate-700';
}

export function Badge({ tone = 'slate', children, className = '' }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${badgeToneClass(
        tone,
      )} ${className}`}
    >
      {children}
    </span>
  );
}
