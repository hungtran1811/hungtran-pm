const VARIANTS = {
  primary:
    'bg-brand-600 text-white hover:bg-brand-700 focus-visible:ring-brand-500/40 shadow-sm disabled:hover:bg-brand-600',
  secondary:
    'bg-surface text-ink border border-line hover:bg-soft focus-visible:ring-brand-300/50',
  ghost:
    'bg-transparent text-muted hover:bg-soft focus-visible:ring-brand-300/50',
  danger:
    'bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-500/40 shadow-sm',
  subtle:
    'bg-brand-50 text-brand-700 hover:bg-brand-100 dark:bg-brand-500/10 dark:text-brand-200 dark:hover:bg-brand-500/20',
};

const SIZES = {
  sm: 'min-h-9 px-2.5 text-xs gap-1.5',
  md: 'min-h-10 px-3.5 text-sm gap-2',
  lg: 'min-h-11 px-5 text-base gap-2',
};

export function Button({
  variant = 'primary',
  size = 'md',
  type = 'button',
  className = '',
  loading = false,
  disabled = false,
  children,
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex cursor-pointer items-center justify-center rounded-[10px] font-medium transition duration-150 focus:outline-none focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-[#a99fff] disabled:cursor-not-allowed disabled:opacity-60 motion-safe:enabled:hover:brightness-[0.97] ${
        VARIANTS[variant] || VARIANTS.primary
      } ${SIZES[size] || SIZES.md} ${className}`}
      {...props}
    >
      {loading && (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
      )}
      {children}
    </button>
  );
}
