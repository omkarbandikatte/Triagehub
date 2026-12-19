import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlarmClock, ArrowRight, Flame, Inbox, Timer } from 'lucide-react';
import { dashboardApi } from '../api';
import { useAuth } from '../context/AuthContext';
import useApi from '../hooks/useApi';
import { PageHeader } from '../components/Layout';
import SpotlightCard from '../components/reactbits/SpotlightCard';
import CountUp from '../components/reactbits/CountUp';
import Avatar from '../components/ui/Avatar';
import { PriorityIcon, STATUS_FILL, StatusIcon } from '../components/ui/Badges';
import { Alert, EmptyState, Skeleton } from '../components/ui/Feedback';
import { PRIORITIES, PRIORITY_LABELS, STATUSES, STATUS_LABELS } from '../constants';
import { cn, timeAgo } from '../lib/utils';

// Light SpotlightCard: white surface, hairline border, soft violet light that follows the pointer.
const CARD_STYLE = { '--spotlight-card-surface': 'var(--color-panel)', '--spotlight-card-border': 'var(--color-line)' };

function StatCard({ label, value, decimals = 0, suffix = '', icon: Icon, to, hint, tone }) {
  const body = (
    <SpotlightCard theme="light" className="h-full rounded-xl p-5 shadow-card" style={CARD_STYLE} spotlightColor="rgba(97,82,245,0.9)" intensity={0.1}>
      <div className="flex items-center justify-between text-muted">
        <span className="text-xs font-medium">{label}</span>
        <Icon className={cn('size-4', tone === 'danger' && value > 0 ? 'text-danger' : 'text-faint')} />
      </div>
      <div className="mt-3 text-3xl font-semibold tracking-tight">
        {value == null ? (
          <span className="text-faint">—</span>
        ) : (
          <CountUp to={value} decimals={decimals} duration={1.2} suffix={suffix} />
        )}
      </div>
      {hint && <p className="mt-1 text-xs text-faint">{hint}</p>}
    </SpotlightCard>
  );
  return to ? (
    <Link to={to} className="block rounded-xl transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40">
      {body}
    </Link>
  ) : (
    body
  );
}

/**
 * Stacked bar of tickets by status: 2px gaps between segments, rounded ends,
 * a hover tooltip per segment, and a labelled legend that doubles as the
 * table view (so colour is never the only way to read it).
 */
function StatusBreakdown({ byStatus, total }) {
  const [hover, setHover] = useState(null);
  const segments = STATUSES.filter((s) => byStatus[s] > 0);
  return (
    <section className="rounded-xl border border-line bg-panel p-5 shadow-card">
      <div className="flex items-baseline justify-between">
        <h2 className="text-sm font-semibold">Issues by status</h2>
        <span className="text-xs text-faint">{total} total</span>
      </div>

      <div className="relative mt-5">
        <div className="flex h-3 gap-0.5" onMouseLeave={() => setHover(null)}>
          {total === 0 && <div className="h-full w-full rounded bg-fg/[0.06]" />}
          {segments.map((s) => (
            <Link
              key={s}
              to={`/tickets?status=${s}`}
              onMouseEnter={() => setHover(s)}
              onFocus={() => setHover(s)}
              aria-label={`${STATUS_LABELS[s]}: ${byStatus[s]}`}
              className={cn(
                'h-full transition-opacity first:rounded-l last:rounded-r',
                STATUS_FILL[s],
                hover && hover !== s && 'opacity-40'
              )}
              style={{ width: `${(byStatus[s] / total) * 100}%` }}
            />
          ))}
        </div>
        {hover && (
          <div className="theme-dark pointer-events-none absolute -top-11 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md border border-line bg-panel px-2.5 py-1.5 text-xs shadow-pop">
            <span className="font-medium">{STATUS_LABELS[hover]}</span>
            <span className="text-muted"> · {byStatus[hover]} ({Math.round((byStatus[hover] / total) * 100)}%)</span>
          </div>
        )}
      </div>

      <ul className="mt-5 grid grid-cols-2 gap-x-6 gap-y-2.5 sm:grid-cols-3">
        {STATUSES.map((s) => (
          <li key={s}>
            <Link to={`/tickets?status=${s}`} className="flex items-center gap-2 text-sm text-muted hover:text-fg">
              <StatusIcon status={s} />
              <span>{STATUS_LABELS[s]}</span>
              <span className="ml-auto tabular-nums text-fg">{byStatus[s]}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** One series (active issues per priority): one hue, value labels, hover highlight. */
function PriorityBreakdown({ counts }) {
  const max = Math.max(1, ...Object.values(counts));
  return (
    <section className="rounded-xl border border-line bg-panel p-5 shadow-card">
      <h2 className="text-sm font-semibold">Active issues by priority</h2>
      <ul className="mt-5 flex flex-col gap-3">
        {[...PRIORITIES].reverse().map((p) => (
          <li key={p}>
            <Link
              to={`/tickets?priority=${p}&status=open&status=in_progress&status=blocked`}
              className="group grid grid-cols-[96px_1fr_28px] items-center gap-3 text-sm"
              title={`${PRIORITY_LABELS[p]}: ${counts[p]} active`}
            >
              <span className="flex items-center gap-2 text-muted group-hover:text-fg">
                <PriorityIcon priority={p} /> {PRIORITY_LABELS[p]}
              </span>
              <span className="h-2 rounded-full bg-fg/[0.06]">
                <span
                  className="block h-full rounded-full bg-st-open transition-[filter,width] duration-500 group-hover:brightness-110"
                  style={{ width: `${(counts[p] / max) * 100}%`, minWidth: counts[p] ? 6 : 0 }}
                />
              </span>
              <span className="text-right tabular-nums">{counts[p]}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { data: d, error, loading, reload } = useApi(() => dashboardApi.summary().then((r) => r.data), []);

  return (
    <>
      <PageHeader title="Dashboard" subtitle={new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })} />
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-8 py-7">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">
            {greeting()}, {user.name.split(' ')[0]}
          </h2>
          <p className="mt-1 text-sm text-muted">Here&apos;s what needs attention across your projects.</p>
        </div>

        <Alert error={error} onRetry={reload} />

        {loading && !d ? (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
          </div>
        ) : d && (
          <>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <StatCard label="Active issues" value={d.active} icon={Flame} to="/tickets?status=open&status=in_progress&status=blocked" hint="Open, in progress or blocked" />
              <StatCard label="Assigned to me" value={d.assignedToMe} icon={Inbox} to="/tickets?assignee=me&status=open&status=in_progress&status=blocked" hint="Still needing work" />
              <StatCard label="Overdue" value={d.overdue} icon={AlarmClock} tone="danger" hint="Past due date, not done" />
              <StatCard
                label="Mean time to resolve"
                value={d.meanTimeToResolveHours}
                decimals={d.meanTimeToResolveHours != null && d.meanTimeToResolveHours % 1 ? 1 : 0}
                suffix="h"
                icon={Timer}
                hint="From created to resolved"
              />
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <StatusBreakdown byStatus={d.byStatus} total={d.total} />
              <PriorityBreakdown counts={d.activeByPriority} />
            </div>

            <section className="overflow-hidden rounded-xl border border-line bg-panel shadow-card">
              <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
                <h2 className="text-sm font-semibold">Recently updated</h2>
                <Link to="/tickets?sort=updated" className="flex items-center gap-1 text-xs text-muted hover:text-fg">
                  View all <ArrowRight className="size-3" />
                </Link>
              </div>
              {d.recent.length === 0 ? (
                <EmptyState icon={Inbox} title="No issues yet">
                  <p>Create a project, then press <span className="text-fg">C</span> to file your first issue.</p>
                  <Link to="/projects" className="text-fg hover:underline">Go to projects</Link>
                </EmptyState>
              ) : (
                <ul className="divide-y divide-line">
                  {d.recent.map((t, i) => (
                    <li key={t._id} className="animate-fade-up" style={{ animationDelay: `${i * 40}ms` }}>
                      <Link to={`/tickets/${t._id}`} className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-hover/50">
                        <StatusIcon status={t.status} />
                        <PriorityIcon priority={t.priority} />
                        <span className="w-16 shrink-0 font-mono text-xs text-faint">{t.reference}</span>
                        <span className="min-w-0 flex-1 truncate text-sm">{t.title}</span>
                        <span className="hidden text-xs text-faint sm:block">{timeAgo(t.updatedAt)}</span>
                        <Avatar user={t.assignee} size="xs" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </>
  );
}
