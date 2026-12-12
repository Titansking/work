import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import type { JobStatus, PostStatus } from '../../features/posts/model/post.types';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

const variants: Record<Variant, string> = {
  primary: 'bg-ink text-white hover:bg-[#2a2a2a]',
  secondary: 'bg-card text-ink border border-line-strong hover:bg-raised',
  ghost: 'text-ink-2 hover:bg-raised hover:text-ink',
  danger: 'bg-card text-bad border border-line-strong hover:bg-[#fdf3f3]',
};

export function Button({
  variant = 'secondary',
  busy,
  icon,
  children,
  className = '',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; busy?: boolean; icon?: ReactNode }) {
  return (
    <button
      {...rest}
      disabled={rest.disabled || busy}
      className={`inline-flex h-9 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium transition-[background-color,color,transform] duration-150 ease-[var(--ease-out)] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 ${variants[variant]} ${className}`}
    >
      {busy ? <Loader2 size={16} strokeWidth={1.5} className="animate-spin" /> : icon}
      {children}
    </button>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-line bg-card ${className}`}>{children}</section>;
}

export function CardHeader({ title, meta, action }: { title: string; meta?: ReactNode; action?: ReactNode }) {
  return (
    <header className="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
      <div className="flex items-baseline gap-3">
        <h2 className="text-[15px] font-medium">{title}</h2>
        {meta && <span className="font-mono text-xs text-ink-3">{meta}</span>}
      </div>
      {action}
    </header>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 pb-8">
      <div>
        <h1 className="font-display text-[32px] leading-[1.15] font-normal tracking-[-0.01em]">{title}</h1>
        {subtitle && <p className="mt-2 max-w-xl text-sm text-ink-2">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

const statusStyle: Record<JobStatus | PostStatus, { dot: string; label: string }> = {
  draft: { dot: 'bg-ink-3', label: 'Draft' },
  approved: { dot: 'bg-pencil', label: 'Approved' },
  rejected: { dot: 'bg-bad', label: 'Rejected' },
  queued: { dot: 'bg-ink-3', label: 'Queued' },
  scheduled: { dot: 'bg-pencil', label: 'Scheduled' },
  processing: { dot: 'bg-warn', label: 'Processing' },
  published: { dot: 'bg-good', label: 'Published' },
  failed: { dot: 'bg-bad', label: 'Failed' },
};

export function StatusBadge({ status }: { status: JobStatus | PostStatus }) {
  const s = statusStyle[status];
  return (
    <span className="inline-flex h-6 items-center gap-2 rounded-md border border-line bg-card px-2 text-xs text-ink-2">
      <span className={`size-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-2 flex items-baseline justify-between gap-2 text-sm font-medium">
        {label}
        {hint && <span className="text-xs font-normal text-ink-3">{hint}</span>}
      </span>
      {children}
      {error && <span className="mt-1 block text-xs text-bad">{error}</span>}
    </label>
  );
}

export const inputClass =
  'w-full rounded-lg border border-line-strong bg-card px-3 py-2 text-sm text-ink placeholder:text-ink-3 transition-colors duration-150 hover:border-[rgb(23_23_23/0.24)] focus:border-pencil focus:outline-none';

export function ErrorNote({ message }: { message: string | null }) {
  if (!message) return null;
  return <p className="rounded-lg border border-[rgb(220_38_38/0.2)] bg-[#fdf3f3] px-3 py-2 text-sm text-bad">{message}</p>;
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="px-5 py-12 text-center">
      <p className="text-sm font-medium">{title}</p>
      {children && <div className="mt-1 text-sm text-ink-3">{children}</div>}
    </div>
  );
}

export function Spinner() {
  return (
    <div className="flex justify-center py-16 text-ink-3">
      <Loader2 size={18} strokeWidth={1.5} className="animate-spin" />
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-md bg-raised ${className}`} />;
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="divide-y divide-line">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-6 px-5 py-4">
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-3 w-3/5" />
          </div>
          <Skeleton className="h-6 w-20" />
          <Skeleton className="h-3 w-12" />
        </div>
      ))}
    </div>
  );
}
