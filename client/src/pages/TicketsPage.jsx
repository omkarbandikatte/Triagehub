import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Inbox, List, Plus, Search, SquareKanban, X } from 'lucide-react';
import { projectsApi, ticketsApi } from '../api';
import useApi from '../hooks/useApi';
import useDebounce from '../hooks/useDebounce';
import { PageHeader } from '../components/Layout';
import IssueBoard from '../components/IssueBoard';
import IssueList from '../components/IssueList';
import TicketForm from '../components/TicketForm';
import Button from '../components/ui/Button';
import Dialog from '../components/ui/Dialog';
import Pagination from '../components/ui/Pagination';
import { Input, Select } from '../components/ui/Input';
import { PriorityIcon, StatusIcon } from '../components/ui/Badges';
import { Alert, EmptyState, Skeleton } from '../components/ui/Feedback';
import { useToast } from '../components/ui/Toast';
import { PRIORITIES, PRIORITY_LABELS, STATUSES, STATUS_LABELS } from '../constants';
import { cn } from '../lib/utils';

const PAGE_SIZE = 20;
const BOARD_LIMIT = 100; // the API's maximum page size

function Chip({ on, onClick, children }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={on}
      className={cn(
        'inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-xs transition-colors',
        on ? 'border-accent/40 bg-accent-soft text-accent' : 'border-line bg-panel text-muted shadow-card hover:border-line-strong hover:text-fg'
      )}
    >
      {children}
    </button>
  );
}

/**
 * Issues screen with two views of the same filters:
 *  - list  (GitHub Issues style, paginated)
 *  - board (Jira style, drag cards between status columns)
 * All filters live in the URL so any view can be bookmarked or shared.
 */
export default function TicketsPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();

  const view = params.get('view') === 'board' ? 'board' : 'list';
  const filters = {
    project: params.get('project') || '',
    status: params.getAll('status'),
    priority: params.getAll('priority'),
    assignee: params.get('assignee') || '',
    sort: params.get('sort') || (view === 'board' ? 'priority' : 'newest'),
    page: Number(params.get('page')) || 1,
  };
  const creating = params.get('new') === '1';

  const [search, setSearch] = useState(params.get('search') || '');
  const debouncedSearch = useDebounce(search, 300);

  function update(changes, { keepPage = false } = {}) {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => {
      next.delete(k);
      (Array.isArray(v) ? v : [v]).filter(Boolean).forEach((item) => next.append(k, item));
    });
    if (!keepPage) next.delete('page');
    setParams(next, { replace: true });
  }

  useEffect(() => {
    if ((params.get('search') || '') !== debouncedSearch) update({ search: debouncedSearch });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  const toggleIn = (key, value) => {
    const list = filters[key];
    update({ [key]: list.includes(value) ? list.filter((v) => v !== value) : [...list, value] });
  };

  // The board shows every status as a column, so the status filter is ignored there.
  // "new" (the create dialog) is excluded so opening it doesn't refetch.
  const queryKey = `${view}|${[...params.entries()].filter(([k]) => k !== 'new').map((e) => e.join('=')).join('&')}`;
  const tickets = useApi(
    () =>
      ticketsApi.list(
        view === 'board'
          ? { ...filters, status: undefined, page: 1, search: params.get('search') || undefined, limit: BOARD_LIMIT }
          : { ...filters, search: params.get('search') || undefined, limit: PAGE_SIZE }
      ),
    [queryKey]
  );
  const projects = useApi(() => projectsApi.list({ limit: 100 }).then((r) => r.data), []);
  const currentProject = projects.data?.find((p) => p._id === filters.project);

  const closeCreate = () => update({ new: '' }, { keepPage: true });

  const create = async (data) => {
    const res = await ticketsApi.create(data);
    toast(`Created ${res.data.reference}`);
    navigate(`/tickets/${res.data._id}`);
  };

  // Optimistic move: update the card immediately, roll back if the API refuses.
  const moveTicket = async (ticket, status) => {
    const previous = tickets.data;
    tickets.setData({
      ...previous,
      data: previous.data.map((t) => (t._id === ticket._id ? { ...t, status } : t)),
    });
    try {
      await ticketsApi.update(ticket._id, { status });
      toast(`${ticket.reference} → ${STATUS_LABELS[status]}`);
    } catch (err) {
      tickets.setData(previous);
      toast(err.message, 'error');
      // A refused move usually means this board is stale (someone else moved
      // or deleted the ticket), so fetch it again to show the real statuses.
      if (err.reachedServer) tickets.reload();
    }
  };

  const hasFilters = Boolean(
    (view === 'list' && filters.status.length) || filters.priority.length || filters.assignee || params.get('search')
  );
  const title = currentProject ? currentProject.name : filters.assignee === 'me' ? 'My issues' : 'All issues';
  const items = tickets.data?.data || [];

  return (
    <>
      <PageHeader
        title={title}
        breadcrumb={currentProject ? <span className="font-mono">{currentProject.key}</span> : undefined}
      >
        <div className="flex rounded-lg border border-line bg-raised p-0.5" role="tablist" aria-label="View">
          {[
            ['list', List, 'List'],
            ['board', SquareKanban, 'Board'],
          ].map(([v, Icon, label]) => (
            <button
              key={v}
              role="tab"
              aria-selected={view === v}
              onClick={() => update({ view: v === 'board' ? 'board' : '', sort: '' })}
              className={cn(
                'relative flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium',
                view === v ? 'text-fg' : 'text-muted hover:text-fg'
              )}
            >
              {/* One pill that slides between the two tabs. */}
              {view === v && (
                <motion.span
                  layoutId="view-pill"
                  className="absolute inset-0 rounded-md border border-line bg-panel shadow-card"
                  transition={{ type: 'spring', stiffness: 500, damping: 38 }}
                />
              )}
              <Icon className="relative size-3.5" /> <span className="relative">{label}</span>
            </button>
          ))}
        </div>
        <Button variant="primary" onClick={() => update({ new: '1' }, { keepPage: true })} disabled={!projects.data?.length}>
          <Plus className="size-4" /> New issue
        </Button>
      </PageHeader>

      <div className="flex flex-col gap-4 px-8 py-6">
        {/* Filter bar */}
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-64 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
              <Input
                type="search"
                className="pl-9"
                placeholder="Search titles, or jump to a reference like API-12"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search issues"
              />
            </div>
            <div className="w-48">
              <Select value={filters.project} onChange={(e) => update({ project: e.target.value })} aria-label="Project">
                <option value="">All projects</option>
                {projects.data?.map((p) => <option key={p._id} value={p._id}>{p.key} · {p.name}</option>)}
              </Select>
            </div>
            <div className="w-40">
              <Select value={filters.assignee} onChange={(e) => update({ assignee: e.target.value })} aria-label="Assignee">
                <option value="">Anyone</option>
                <option value="me">Assigned to me</option>
                <option value="unassigned">Unassigned</option>
              </Select>
            </div>
            <div className="w-44">
              <Select value={filters.sort} onChange={(e) => update({ sort: e.target.value })} aria-label="Sort">
                <option value="newest">Newest</option>
                <option value="oldest">Oldest</option>
                <option value="priority">Priority</option>
                <option value="updated">Recently updated</option>
              </Select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {view === 'list' &&
              STATUSES.map((s) => (
                <Chip key={s} on={filters.status.includes(s)} onClick={() => toggleIn('status', s)}>
                  <StatusIcon status={s} className="size-3.5" /> {STATUS_LABELS[s]}
                </Chip>
              ))}
            {view === 'list' && <span className="mx-1 h-4 w-px bg-line" />}
            {PRIORITIES.map((p) => (
              <Chip key={p} on={filters.priority.includes(p)} onClick={() => toggleIn('priority', p)}>
                <PriorityIcon priority={p} className="size-3.5" /> {PRIORITY_LABELS[p]}
              </Chip>
            ))}
            {hasFilters && (
              <button
                onClick={() => {
                  setSearch('');
                  update({ status: [], priority: [], assignee: '', search: '' });
                }}
                className="ml-1 inline-flex h-7 items-center gap-1 px-2 text-xs text-muted hover:text-fg"
              >
                <X className="size-3.5" /> Clear
              </button>
            )}
          </div>
        </div>

        <Alert error={tickets.error} onRetry={tickets.reload} />

        {tickets.loading && !tickets.data && (
          <div className="flex flex-col gap-2">
            {[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-14" />)}
          </div>
        )}

        {tickets.data && items.length === 0 && view === 'list' && (
          <div className="rounded-xl border border-dashed border-line-strong bg-panel">
            <EmptyState icon={Inbox} title={hasFilters ? 'No issues match these filters' : 'No issues yet'}>
              {!projects.data?.length ? (
                <p>You need a project first. <Link to="/projects" className="text-fg hover:underline">Create one</Link>.</p>
              ) : (
                <p>Press <span className="text-fg">C</span> or use “New issue” to file one.</p>
              )}
            </EmptyState>
          </div>
        )}

        {tickets.data && view === 'list' && items.length > 0 && (
          <>
            <IssueList tickets={items} dimmed={tickets.loading} />
            <Pagination pagination={tickets.data.pagination} onChange={(page) => update({ page: String(page) }, { keepPage: true })} />
          </>
        )}

        {tickets.data && view === 'board' && (
          <>
            {tickets.data.pagination.total > BOARD_LIMIT && (
              <p className="text-xs text-faint">
                Showing the first {BOARD_LIMIT} of {tickets.data.pagination.total} issues. Narrow the filters to see the rest.
              </p>
            )}
            <IssueBoard tickets={items} onMove={moveTicket} />
          </>
        )}
      </div>

      {creating && projects.data && (
        <Dialog title="New issue" description={currentProject ? `In ${currentProject.key} · ${currentProject.name}` : undefined} onClose={closeCreate} className="max-w-2xl">
          <TicketForm projects={projects.data} defaultProjectId={filters.project} onSubmit={create} onCancel={closeCreate} />
        </Dialog>
      )}
    </>
  );
}
