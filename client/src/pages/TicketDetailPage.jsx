import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, CalendarClock, ChevronRight, CircleDot, FileQuestion, Pencil, Tag, Trash2, UserRound } from 'lucide-react';
import { projectsApi, ticketsApi } from '../api';
import { useAuth } from '../context/AuthContext';
import useApi from '../hooks/useApi';
import TicketForm from '../components/TicketForm';
import Avatar from '../components/ui/Avatar';
import Button from '../components/ui/Button';
import Dialog from '../components/ui/Dialog';
import { Input, Select, Textarea } from '../components/ui/Input';
import { Label, PriorityIcon, StatusIcon, StatusPill } from '../components/ui/Badges';
import { Alert, EmptyState, Spinner } from '../components/ui/Feedback';
import { useToast } from '../components/ui/Toast';
import { FIELD_LABELS, PRIORITIES, PRIORITY_LABELS, STATUS_LABELS } from '../constants';
import { cn, formatDate, formatDateTime, isOverdue, timeAgo } from '../lib/utils';

const toDateInput = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');

/** One line in the timeline for a logged change. */
function ActivityLine({ entry: a, members }) {
  const who = <span className="font-medium text-fg">{a.actor?.name || 'Someone'}</span>;
  let what = FIELD_LABELS[a.field] || `changed ${a.field}`;
  let icon = <Pencil className="size-3.5" />;

  if (a.field === 'status') {
    icon = <StatusIcon status={a.to} className="size-3.5" />;
    what = (
      <>
        moved this from <b className="font-medium text-fg">{STATUS_LABELS[a.from]}</b> to{' '}
        <b className="font-medium text-fg">{STATUS_LABELS[a.to]}</b>
      </>
    );
  } else if (a.field === 'priority') {
    icon = <PriorityIcon priority={a.to} className="size-3.5" />;
    what = <>set priority to <b className="font-medium text-fg">{PRIORITY_LABELS[a.to]}</b></>;
  } else if (a.field === 'assignee') {
    icon = <UserRound className="size-3.5" />;
    const name = members?.find((m) => m._id === a.to)?.name;
    what = a.to ? <>assigned this to <b className="font-medium text-fg">{name || 'a teammate'}</b></> : 'removed the assignee';
  } else if (a.field === 'dueDate') {
    icon = <CalendarClock className="size-3.5" />;
    what = a.to ? <>set the due date to <b className="font-medium text-fg">{formatDate(a.to)}</b></> : 'removed the due date';
  } else if (a.field === 'tags') {
    icon = <Tag className="size-3.5" />;
  }

  return (
    <li className="relative flex animate-fade-up items-center gap-3 py-2 pl-[3px] text-[13px] text-muted">
      <span className="z-10 flex size-6 items-center justify-center rounded-full border border-line bg-panel text-faint shadow-card">
        {icon}
      </span>
      <span>
        {who} {what} <span className="text-faint" title={formatDateTime(a.at)}>· {timeAgo(a.at)}</span>
      </span>
    </li>
  );
}

function CommentCard({ author, date, children, onDelete, badge }) {
  return (
    <li className="relative flex gap-3 py-2">
      <Avatar user={author} className="z-10 ring-4 ring-canvas" />
      <div className="min-w-0 flex-1 overflow-hidden rounded-xl border border-line bg-panel shadow-card animate-fade-up">
        <div className="flex items-center gap-2 border-b border-line bg-raised px-4 py-2 text-[13px]">
          <span className="font-medium">{author?.name || 'Deleted user'}</span>
          <span className="text-faint" title={formatDateTime(date)}>{timeAgo(date)}</span>
          {badge && <span className="rounded-full border border-line px-2 py-px text-[11px] text-muted">{badge}</span>}
          {onDelete && (
            <button onClick={onDelete} className="ml-auto rounded p-1 text-faint hover:bg-hover hover:text-danger" aria-label="Delete comment">
              <Trash2 className="size-3.5" />
            </button>
          )}
        </div>
        <div className="whitespace-pre-wrap break-words px-4 py-3 text-sm leading-relaxed">{children}</div>
      </div>
    </li>
  );
}

function Property({ label, children }) {
  return (
    <div className="grid grid-cols-[88px_1fr] items-center gap-3 py-1.5">
      <span className="text-xs text-faint">{label}</span>
      <div className="min-w-0 text-sm">{children}</div>
    </div>
  );
}

export default function TicketDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { user, isAdmin } = useAuth();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [commentText, setCommentText] = useState('');

  const ticket = useApi(() => ticketsApi.get(id).then((r) => r.data), [id]);
  const comments = useApi(() => ticketsApi.comments(id).then((r) => r.data), [id]);
  const project = useApi(
    () => (ticket.data ? projectsApi.get(ticket.data.project._id).then((r) => r.data) : Promise.resolve(null)),
    [ticket.data?.project?._id]
  );

  // Comments and logged changes merged into one chronological timeline.
  const timeline = useMemo(() => {
    if (!ticket.data) return [];
    const events = ticket.data.activity
      .map((a, i) => ({ kind: 'activity', at: a.at, data: a, key: `activity-${i}` }))
      .filter((e) => e.data.field !== 'created');
    const notes = (comments.data || []).map((c) => ({ kind: 'comment', at: c.createdAt, data: c }));
    return [...events, ...notes].sort((a, b) => new Date(a.at) - new Date(b.at));
  }, [ticket.data, comments.data]);

  if (ticket.loading && !ticket.data) return <Spinner className="min-h-[60vh]" />;
  if (ticket.error) {
    return ticket.error.status === 404 || ticket.error.status === 400 ? (
      <EmptyState icon={FileQuestion} title="Issue not found" className="min-h-[70vh]">
        <p>It may have been deleted, or you may not have access to its project.</p>
        <Link to="/tickets" className="text-fg hover:underline">Back to issues</Link>
      </EmptyState>
    ) : (
      <div className="p-6"><Alert error={ticket.error} onRetry={ticket.reload} /></div>
    );
  }

  const t = ticket.data;
  const members = project.data?.members || [];
  const canDelete = isAdmin || t.reporter?._id === user._id || project.data?.owner?._id === user._id;
  const overdue = isOverdue(t);

  const patch = async (changes, message) => {
    setBusy(true);
    try {
      const res = await ticketsApi.update(id, changes);
      ticket.setData(res.data);
      if (message) toast(message);
    } catch (err) {
      toast(err.message, 'error');
      // A refused status change usually means this page is stale (someone else
      // changed it), so reload to show the real status and the moves it allows.
      // Not when the server is unreachable: a failed reload would replace the page.
      if ('status' in changes && err.reachedServer) ticket.reload();
    } finally {
      setBusy(false);
    }
  };

  const saveEdit = async (data) => {
    const res = await ticketsApi.update(id, data);
    ticket.setData(res.data);
    setEditing(false);
    toast('Issue updated');
  };

  const remove = async () => {
    if (!window.confirm(`Delete ${t.reference}? This also deletes its comments.`)) return;
    try {
      await ticketsApi.remove(id);
      toast(`${t.reference} deleted`);
      navigate(`/tickets?project=${t.project._id}`, { replace: true });
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const addComment = async (e) => {
    e?.preventDefault();
    if (!commentText.trim()) return;
    setBusy(true);
    try {
      const res = await ticketsApi.addComment(id, commentText.trim());
      comments.setData([...(comments.data || []), res.data]);
      setCommentText('');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const removeComment = async (c) => {
    if (!window.confirm('Delete this comment?')) return;
    try {
      await ticketsApi.deleteComment(c._id);
      comments.setData(comments.data.filter((x) => x._id !== c._id));
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  return (
    <>
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-line bg-canvas/80 backdrop-blur-md">
        <div className="flex h-14 items-center gap-2 px-8 text-sm">
          <Link to={`/tickets?project=${t.project._id}`} className="text-muted hover:text-fg">{t.project.name}</Link>
          <ChevronRight className="size-3.5 text-faint" />
          <span className="font-mono text-xs text-muted">{t.reference}</span>
          <div className="ml-auto flex items-center gap-2">
            <Button size="sm" onClick={() => setEditing(true)}>
              <Pencil className="size-3.5" /> Edit
            </Button>
            {canDelete && (
              <Button size="sm" variant="danger" onClick={remove}>
                <Trash2 className="size-3.5" /> Delete
              </Button>
            )}
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-10 px-8 py-7 lg:grid-cols-[minmax(0,1fr)_288px]">
        {/* Main column */}
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold leading-tight tracking-tight">
            {t.title} <span className="font-normal text-faint">{t.reference}</span>
          </h1>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-muted">
            <StatusPill status={t.status} />
            <span>
              <span className="font-medium text-fg">{t.reporter?.name || 'Someone'}</span> opened this {timeAgo(t.createdAt)} ·{' '}
              {comments.data?.length || 0} comment{comments.data?.length === 1 ? '' : 's'}
            </span>
          </div>

          <ol className="relative mt-6 before:absolute before:bottom-6 before:left-[15px] before:top-6 before:w-px before:bg-line">
            <CommentCard author={t.reporter} date={t.createdAt} badge="Author">
              {t.description || <span className="italic text-faint">No description provided.</span>}
            </CommentCard>

            {timeline.map((item) =>
              item.kind === 'activity' ? (
                <ActivityLine key={item.key} entry={item.data} members={members} />
              ) : (
                <CommentCard
                  key={item.data._id}
                  author={item.data.author}
                  date={item.data.createdAt}
                  badge={item.data.author?._id === t.reporter?._id ? 'Author' : undefined}
                  onDelete={isAdmin || item.data.author?._id === user._id ? () => removeComment(item.data) : undefined}
                >
                  {item.data.body}
                </CommentCard>
              )
            )}
          </ol>

          <Alert error={comments.error} onRetry={comments.reload} className="mt-2" />

          {/* Composer */}
          <form onSubmit={addComment} className="mt-4 flex gap-3 border-t border-line pt-6">
            <Avatar user={user} />
            <div className="flex-1 overflow-hidden rounded-xl border border-line bg-panel shadow-card transition-shadow focus-within:border-accent focus-within:ring-[3px] focus-within:ring-accent/15">
              <Textarea
                rows={4}
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.metaKey || e.ctrlKey) && addComment(e)}
                placeholder="Leave a comment: an update, a finding, a question…"
                maxLength={2000}
                className="border-0 bg-transparent shadow-none focus:ring-0"
              />
              <div className="flex items-center justify-between border-t border-line bg-raised px-3 py-2">
                <span className="text-xs text-faint">Ctrl + Enter to send</span>
                <Button variant="primary" size="sm" disabled={busy || !commentText.trim()}>
                  Comment
                </Button>
              </div>
            </div>
          </form>
        </div>

        {/* Properties sidebar */}
        <aside className="flex flex-col gap-5 lg:sticky lg:top-20 lg:self-start">
          <section>
            <h2 className="mb-2 text-xs font-medium uppercase tracking-wider text-faint">Workflow</h2>
            <div className="rounded-xl border border-line bg-panel p-3 shadow-card">
              <div className="flex items-center gap-2">
                <StatusPill status={t.status} />
              </div>
              {t.allowedTransitions.length > 0 && (
                <div className="mt-3 flex flex-col gap-1">
                  {t.allowedTransitions.map((s) => (
                    <button
                      key={s}
                      disabled={busy}
                      onClick={() => patch({ status: s }, `Moved to ${STATUS_LABELS[s]}`)}
                      className="group flex h-8 items-center gap-2 rounded-md px-2 text-left text-sm text-muted hover:bg-hover hover:pl-3 hover:text-fg disabled:opacity-50"
                    >
                      <ArrowRight className="size-3.5 text-faint group-hover:text-fg" />
                      <StatusIcon status={s} className="size-3.5" />
                      {STATUS_LABELS[s]}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section>
            <h2 className="mb-2 text-xs font-medium uppercase tracking-wider text-faint">Properties</h2>
            <div className="rounded-xl border border-line bg-panel px-3 py-2 shadow-card">
              <Property label="Priority">
                <Select
                  value={t.priority}
                  disabled={busy}
                  onChange={(e) => patch({ priority: e.target.value }, 'Priority updated')}
                  className="h-8 border-transparent bg-transparent shadow-none hover:border-line hover:bg-raised"
                  aria-label="Priority"
                >
                  {PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>)}
                </Select>
              </Property>
              <Property label="Assignee">
                <div className="flex items-center gap-2">
                  <Avatar user={t.assignee} size="xs" />
                  <Select
                    value={t.assignee?._id || ''}
                    disabled={busy || !project.data}
                    onChange={(e) => patch({ assignee: e.target.value || null }, 'Assignee updated')}
                    className="h-8 border-transparent bg-transparent shadow-none hover:border-line hover:bg-raised"
                    aria-label="Assignee"
                  >
                    <option value="">Unassigned</option>
                    {members.map((m) => <option key={m._id} value={m._id}>{m.name}</option>)}
                  </Select>
                </div>
              </Property>
              <Property label="Due date">
                <Input
                  type="date"
                  value={toDateInput(t.dueDate)}
                  disabled={busy}
                  onChange={(e) => patch({ dueDate: e.target.value || null }, 'Due date updated')}
                  className={cn('h-8 border-transparent bg-transparent shadow-none hover:border-line hover:bg-raised', overdue && 'text-danger')}
                  aria-label="Due date"
                />
              </Property>
              <Property label="Labels">
                {t.tags.length ? (
                  <div className="flex flex-wrap gap-1">{t.tags.map((tag) => <Label key={tag} name={tag} />)}</div>
                ) : (
                  <span className="text-faint">None</span>
                )}
              </Property>
            </div>
          </section>

          <section className="flex flex-col gap-1.5 px-1 text-xs text-faint">
            <span className="flex items-center gap-2"><CircleDot className="size-3.5" /> Reported by {t.reporter?.name || '—'}</span>
            <span>Created {formatDateTime(t.createdAt)}</span>
            <span>Updated {formatDateTime(t.updatedAt)}</span>
            {t.resolvedAt && <span className="text-st-resolved">Resolved {formatDateTime(t.resolvedAt)}</span>}
          </section>
        </aside>
      </div>

      {editing && (
        <Dialog title={`Edit ${t.reference}`} onClose={() => setEditing(false)} className="max-w-2xl">
          <TicketForm initial={t} projects={[t.project]} onSubmit={saveEdit} onCancel={() => setEditing(false)} />
        </Dialog>
      )}
    </>
  );
}
