import { Link } from 'react-router-dom';
import { CalendarClock } from 'lucide-react';
import Avatar from './ui/Avatar';
import { Label, PriorityIcon, StatusIcon } from './ui/Badges';
import { cn, formatDate, isOverdue, timeAgo } from '../lib/utils';

/** GitHub-Issues-style rows: status, priority, ref, title, labels, meta. */
export default function IssueList({ tickets, dimmed }) {
  return (
    <ul className={cn('divide-y divide-line overflow-hidden rounded-xl border border-line bg-panel shadow-card transition-opacity', dimmed && 'opacity-60')}>
      {tickets.map((t, i) => {
        const overdue = isOverdue(t);
        return (
          <li key={t._id} className="animate-fade-up" style={{ animationDelay: `${Math.min(i, 12) * 25}ms` }}>
            <Link to={`/tickets/${t._id}`} className="group relative flex items-start gap-3 px-4 py-3 hover:bg-raised before:absolute before:inset-y-0 before:left-0 before:w-0.5 before:scale-y-0 before:bg-accent before:transition-transform hover:before:scale-y-100">
              <span className="mt-0.5 flex items-center gap-2">
                <StatusIcon status={t.status} />
                <PriorityIcon priority={t.priority} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="text-sm font-medium text-fg group-hover:text-accent">{t.title}</span>
                  {t.tags.map((tag) => <Label key={tag} name={tag} />)}
                </span>
                <span className="mt-0.5 block text-xs text-faint">
                  <span className="font-mono">{t.reference}</span> · opened {timeAgo(t.createdAt)} by {t.reporter?.name || 'unknown'}
                  {t.updatedAt !== t.createdAt && <> · updated {timeAgo(t.updatedAt)}</>}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-3 pt-0.5">
                {t.dueDate && (
                  <span
                    className={cn('hidden items-center gap-1 text-xs sm:flex', overdue ? 'font-medium text-danger' : 'text-faint')}
                    title={overdue ? 'Overdue' : 'Due date'}
                  >
                    <CalendarClock className="size-3.5" />
                    {formatDate(t.dueDate)}
                  </span>
                )}
                <Avatar user={t.assignee} size="sm" />
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
