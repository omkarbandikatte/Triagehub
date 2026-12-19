import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Archive, ArchiveRestore, FolderKanban, Pencil, Plus, SquareKanban } from 'lucide-react';
import { projectsApi, usersApi } from '../api';
import { useAuth } from '../context/AuthContext';
import useApi from '../hooks/useApi';
import { PageHeader, notifyProjectsChanged } from '../components/Layout';
import ProjectForm from '../components/ProjectForm';
import SpotlightCard from '../components/reactbits/SpotlightCard';
import { AvatarStack } from '../components/ui/Avatar';
import Button from '../components/ui/Button';
import Dialog from '../components/ui/Dialog';
import { Alert, EmptyState, Skeleton, Spinner } from '../components/ui/Feedback';
import { useToast } from '../components/ui/Toast';
import { cn } from '../lib/utils';

// Light SpotlightCard: white surface, hairline border, soft violet light that follows the pointer.
const CARD_STYLE = { '--spotlight-card-surface': 'var(--color-panel)', '--spotlight-card-border': 'var(--color-line)' };

export default function ProjectsPage() {
  const { user, isAdmin } = useAuth();
  const toast = useToast();
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState(null); // null | {} (new) | project

  const projects = useApi(
    () => projectsApi.list({ includeArchived: showArchived, limit: 100 }).then((r) => r.data),
    [showArchived]
  );
  const users = useApi(() => usersApi.list().then((r) => r.data), []);

  const canManage = (p) => isAdmin || p.owner._id === user._id;

  const save = async (data) => {
    if (editing._id) await projectsApi.update(editing._id, data);
    else await projectsApi.create(data);
    toast(editing._id ? 'Project updated' : `Project ${data.key} created`);
    setEditing(null);
    projects.reload();
    notifyProjectsChanged();
  };

  const toggleArchive = async (p) => {
    try {
      await projectsApi.update(p._id, { archived: !p.archived });
      toast(p.archived ? `${p.key} restored` : `${p.key} archived`);
      projects.reload();
      notifyProjectsChanged();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  return (
    <>
      <PageHeader title="Projects" subtitle="Projects group issues and decide who can see them.">
        <label className="flex cursor-pointer items-center gap-2 text-xs text-muted">
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(e) => setShowArchived(e.target.checked)}
            className="size-3.5 accent-[#6152f5]"
          />
          Show archived
        </label>
        <Button variant="primary" onClick={() => setEditing({})}>
          <Plus className="size-4" /> New project
        </Button>
      </PageHeader>

      <div className="mx-auto max-w-6xl px-8 py-7">
        <Alert error={projects.error} onRetry={projects.reload} className="mb-4" />

        {projects.loading && !projects.data && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-48 rounded-xl" />)}
          </div>
        )}

        {projects.data?.length === 0 && (
          <EmptyState icon={FolderKanban} title={showArchived ? 'No projects' : 'No active projects'}>
            <p>A project has a short key (like API) that prefixes every issue in it.</p>
            <Button variant="primary" onClick={() => setEditing({})}>
              <Plus className="size-4" /> Create your first project
            </Button>
          </EmptyState>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.data?.map((p, i) => (
            <div key={p._id} className="animate-fade-up" style={{ animationDelay: `${i * 50}ms` }}>
            <SpotlightCard
              theme="light"
              className={cn('flex flex-col rounded-xl p-5 shadow-card transition-transform duration-200 hover:-translate-y-0.5', p.archived && 'opacity-60')}
              style={CARD_STYLE}
              spotlightColor="rgba(97,82,245,0.9)"
              intensity={0.1}
            >
              <div className="flex items-start justify-between gap-3">
                <span className="rounded-md border border-line bg-raised px-2 py-0.5 font-mono text-xs font-semibold text-muted">
                  {p.key}
                </span>
                {p.archived && (
                  <span className="rounded-full border border-line px-2 py-0.5 text-[11px] text-faint">Archived</span>
                )}
              </div>
              <h3 className="mt-3 text-base font-semibold">{p.name}</h3>
              <p className="mt-1 line-clamp-2 min-h-10 text-sm text-muted">{p.description || 'No description'}</p>

              <div className="mt-4 flex items-center justify-between text-xs text-muted">
                <span>
                  <span className="text-lg font-semibold tabular-nums text-fg">{p.openTickets}</span> active
                </span>
                <AvatarStack users={p.members} />
              </div>

              <div className="relative z-[2] mt-4 flex items-center gap-1.5 border-t border-line pt-4">
                <Link
                  to={`/tickets?project=${p._id}&view=board`}
                  className="inline-flex h-7 items-center gap-1.5 rounded-md border border-line bg-raised px-2.5 text-xs font-medium hover:bg-hover"
                >
                  <SquareKanban className="size-3.5" /> Open board
                </Link>
                {canManage(p) && (
                  <>
                    <Button size="sm" variant="ghost" onClick={() => setEditing(p)} aria-label={`Edit ${p.key}`}>
                      <Pencil className="size-3.5" /> Edit
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => toggleArchive(p)} className="ml-auto">
                      {p.archived ? <ArchiveRestore className="size-3.5" /> : <Archive className="size-3.5" />}
                      {p.archived ? 'Restore' : 'Archive'}
                    </Button>
                  </>
                )}
              </div>
            </SpotlightCard>
            </div>
          ))}
        </div>
      </div>

      {editing && (
        <Dialog
          title={editing._id ? `Edit ${editing.key}` : 'New project'}
          description={editing._id ? undefined : 'You will be the owner. Add teammates as members.'}
          onClose={() => setEditing(null)}
        >
          {users.data ? (
            <ProjectForm initial={editing} users={users.data} currentUserId={user._id} onSubmit={save} onCancel={() => setEditing(null)} />
          ) : (
            <Spinner />
          )}
        </Dialog>
      )}
    </>
  );
}
