import { AlertCircle, Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';
import Button from './Button';

export function Spinner({ full = false, className }) {
  return (
    <div
      className={cn('flex items-center justify-center text-faint', full ? 'min-h-screen' : 'py-16', className)}
      aria-label="Loading"
    >
      <Loader2 className="size-5 animate-spin" />
    </div>
  );
}

export function Alert({ error, onRetry, className }) {
  if (!error) return null;
  return (
    <div
      role="alert"
      className={cn(
        'flex items-center gap-3 rounded-lg border border-danger/25 bg-danger/6 px-3.5 py-2.5 text-sm text-fg',
        className
      )}
    >
      <AlertCircle className="size-4 shrink-0 text-danger" />
      <span className="flex-1">{error.message || String(error)}</span>
      {onRetry && (
        <Button size="sm" variant="ghost" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, children, className }) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-3 px-6 py-16 text-center', className)}>
      {Icon && (
        <div className="flex size-11 items-center justify-center rounded-xl border border-line bg-panel shadow-card">
          <Icon className="size-5 text-muted" />
        </div>
      )}
      <h3 className="text-sm font-semibold">{title}</h3>
      <div className="flex max-w-sm flex-col items-center gap-3 text-sm text-muted">{children}</div>
    </div>
  );
}

export function Skeleton({ className }) {
  return <div className={cn('animate-pulse rounded-md bg-fg/[0.06]', className)} />;
}
