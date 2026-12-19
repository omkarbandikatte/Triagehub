import { AlertTriangle, Ban, CheckCircle2, Circle, CircleDashed, CircleDot, XCircle } from 'lucide-react';
import { PRIORITY_LABELS, STATUS_LABELS } from '../../constants';
import { cn } from '../../lib/utils';

// Every status has an icon AND a label, so it never relies on colour alone.
const STATUS_META = {
  open: { icon: Circle, color: 'text-st-open', bg: 'bg-st-open/12 border-st-open/30' },
  in_progress: { icon: CircleDot, color: 'text-st-progress', bg: 'bg-st-progress/12 border-st-progress/30' },
  blocked: { icon: Ban, color: 'text-st-blocked', bg: 'bg-st-blocked/12 border-st-blocked/30' },
  resolved: { icon: CheckCircle2, color: 'text-st-resolved', bg: 'bg-st-resolved/12 border-st-resolved/30' },
  closed: { icon: XCircle, color: 'text-st-closed', bg: 'bg-st-closed/12 border-st-closed/30' },
};

export const STATUS_FILL = {
  open: 'bg-st-open',
  in_progress: 'bg-st-progress',
  blocked: 'bg-st-blocked',
  resolved: 'bg-st-resolved',
  closed: 'bg-st-closed',
};

export function StatusIcon({ status, className }) {
  const meta = STATUS_META[status] || { icon: CircleDashed, color: 'text-faint' };
  const Icon = meta.icon;
  return <Icon className={cn('size-4 shrink-0', meta.color, className)} aria-label={STATUS_LABELS[status]} />;
}

export function StatusPill({ status, className }) {
  const meta = STATUS_META[status];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium text-fg',
        meta?.bg,
        className
      )}
    >
      <StatusIcon status={status} className="size-3.5" />
      {STATUS_LABELS[status] || status}
    </span>
  );
}

/** Jira-style signal bars; critical gets a warning icon instead. */
export function PriorityIcon({ priority, className }) {
  const label = `${PRIORITY_LABELS[priority]} priority`;
  if (priority === 'critical') {
    return <AlertTriangle className={cn('size-4 shrink-0 text-danger', className)} aria-label={label} />;
  }
  const level = { low: 1, medium: 2, high: 3 }[priority] || 0;
  return (
    <svg viewBox="0 0 16 16" className={cn('size-4 shrink-0', className)} role="img" aria-label={label}>
      {[0, 1, 2].map((i) => (
        <rect
          key={i}
          x={2 + i * 4.5}
          y={10 - i * 3}
          width="3"
          height={4 + i * 3}
          rx="1"
          className={i < level ? 'fill-fg' : 'fill-fg/15'}
        />
      ))}
    </svg>
  );
}

export function PriorityLabel({ priority }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm">
      <PriorityIcon priority={priority} />
      {PRIORITY_LABELS[priority]}
    </span>
  );
}

// GitHub-style labels: each tag name always maps to the same hue.
const LABEL_HUES = [210, 260, 330, 150, 30, 190, 280, 100];
function hueFor(text) {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return LABEL_HUES[h % LABEL_HUES.length];
}

export function Label({ name, className }) {
  const hue = hueFor(name);
  return (
    <span
      className={cn('inline-flex items-center rounded-full border px-2 py-px text-[11px] font-medium', className)}
      style={{
        color: `hsl(${hue} 62% 34%)`,
        backgroundColor: `hsl(${hue} 85% 55% / 0.09)`,
        borderColor: `hsl(${hue} 60% 50% / 0.28)`,
      }}
    >
      {name}
    </span>
  );
}

export function Kbd({ children }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-line bg-raised px-1 font-mono text-[10px] text-muted">
      {children}
    </kbd>
  );
}
