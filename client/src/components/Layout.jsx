import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { FolderKanban, Inbox, LayoutDashboard, ListTodo, LogOut, PanelLeftClose, PanelLeftOpen, Plus, Search } from 'lucide-react';
import { projectsApi } from '../api';
import { useAuth } from '../context/AuthContext';
import useApi from '../hooks/useApi';
import { cn } from '../lib/utils';
import ShinyText from './reactbits/ShinyText';
import CommandPalette from './CommandPalette';
import Avatar from './ui/Avatar';
import { Kbd } from './ui/Badges';

/** Tells the sidebar to reload its project list (fired after create/edit). */
export const notifyProjectsChanged = () => window.dispatchEvent(new Event('projects:changed'));

const COLLAPSE_KEY = 'triagehub.sidebar.collapsed';
const SPRING = { type: 'spring', stiffness: 500, damping: 38 };

/** Sidebar link. The active highlight is one shared element that slides between items. */
function NavItem({ to, icon: Icon, label, active, collapsed, badge, mono }) {
  return (
    <Link
      to={to}
      title={collapsed ? label : undefined}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'group relative flex h-8 items-center gap-2.5 rounded-md px-2.5 text-sm',
        active ? 'text-fg' : 'text-muted hover:text-fg'
      )}
    >
      {active && <motion.span layoutId="nav-active" className="absolute inset-0 rounded-md bg-hover" transition={SPRING} />}
      {!active && <span className="absolute inset-0 rounded-md opacity-0 transition-opacity group-hover:bg-hover/60 group-hover:opacity-100" />}
      <span className="relative flex shrink-0 items-center">
        {mono ? (
          <span className="flex h-5 min-w-8 items-center justify-center rounded bg-raised px-1 font-mono text-[10px] font-semibold text-muted group-hover:text-fg">
            {mono}
          </span>
        ) : (
          <Icon className="size-4" />
        )}
      </span>
      {!collapsed && <span className="relative truncate">{label}</span>}
      {!collapsed && badge > 0 && <span className="relative ml-auto text-xs tabular-nums text-faint">{badge}</span>}
    </Link>
  );
}

export default function Layout() {
  const { user, isAdmin, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const params = new URLSearchParams(location.search);
  const projects = useApi(() => projectsApi.list({ limit: 100 }).then((r) => r.data), []);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSE_KEY) === '1');
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0'), [collapsed]);

  useEffect(() => {
    const reload = () => projects.reload();
    window.addEventListener('projects:changed', reload);
    return () => window.removeEventListener('projects:changed', reload);
  }, [projects.reload]); // eslint-disable-line react-hooks/exhaustive-deps

  // Global shortcuts: Ctrl/Cmd+K palette, "c" new issue, "[" toggle sidebar.
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((o) => !o);
        return;
      }
      const typing = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.target.isContentEditable;
      if (typing || e.metaKey || e.ctrlKey || e.altKey || paletteOpen) return;
      if (e.key === 'c') {
        e.preventDefault();
        const next = new URLSearchParams(location.pathname === '/tickets' ? location.search : '');
        next.set('new', '1');
        navigate(`/tickets?${next}`);
      } else if (e.key === '[') {
        setCollapsed((c) => !c);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [location, navigate, paletteOpen]);

  const onTickets = location.pathname === '/tickets';
  const activeProject = onTickets ? params.get('project') : null;
  const isMine = onTickets && params.get('assignee') === 'me' && !activeProject;
  const isAll = onTickets && !params.get('assignee') && !activeProject;

  return (
    <div className="flex min-h-screen bg-canvas">
      <motion.aside
        animate={{ width: collapsed ? 64 : 248 }}
        transition={{ type: 'spring', stiffness: 380, damping: 36 }}
        className="theme-dark sticky top-0 z-30 flex h-screen shrink-0 flex-col overflow-hidden border-r border-black/60 bg-canvas"
      >
        {/* Brand + collapse */}
        <div className={cn('flex h-14 items-center gap-2.5', collapsed ? 'justify-center px-0' : 'px-4')}>
          <button
            onClick={() => collapsed && setCollapsed(false)}
            className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#7c6cff] to-fuchsia-500 text-sm font-bold text-white shadow-lg shadow-[#7c6cff]/30"
            aria-label={collapsed ? 'Expand sidebar' : 'TriageHub'}
            tabIndex={collapsed ? 0 : -1}
          >
            T
          </button>
          {!collapsed && (
            <>
              <ShinyText text="TriageHub" color="#d4d4d8" shineColor="#ffffff" speed={3} className="text-[15px] font-semibold tracking-tight" />
              <button
                onClick={() => setCollapsed(true)}
                className="ml-auto rounded-md p-1.5 text-faint hover:bg-hover hover:text-fg"
                aria-label="Collapse sidebar"
                title="Collapse sidebar  ["
              >
                <PanelLeftClose className="size-4" />
              </button>
            </>
          )}
        </div>

        {/* Quick actions */}
        <div className={cn('flex flex-col gap-1.5 pb-2', collapsed ? 'px-3' : 'px-3')}>
          <button
            onClick={() => setPaletteOpen(true)}
            title={collapsed ? 'Search  Ctrl K' : undefined}
            className={cn(
              'flex h-8 items-center gap-2 rounded-md border border-line bg-panel px-2.5 text-sm text-faint hover:border-line-strong hover:text-muted',
              collapsed && 'justify-center px-0'
            )}
          >
            <Search className="size-4 shrink-0" />
            {!collapsed && (
              <>
                <span className="flex-1 text-left">Search…</span>
                <Kbd>Ctrl K</Kbd>
              </>
            )}
          </button>
          <Link
            to={`/tickets?${new URLSearchParams({ ...(activeProject && { project: activeProject }), new: '1' })}`}
            title={collapsed ? 'New issue  C' : undefined}
            className={cn(
              'flex h-8 items-center gap-2 rounded-md bg-[#7c6cff] px-2.5 text-sm font-medium text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.15)] hover:bg-[#6d5df0] active:scale-[0.98]',
              collapsed && 'justify-center px-0'
            )}
          >
            <Plus className="size-4 shrink-0" />
            {!collapsed && (
              <>
                <span className="flex-1">New issue</span>
                <kbd className="rounded bg-white/15 px-1.5 font-mono text-[10px]">C</kbd>
              </>
            )}
          </Link>
        </div>

        <nav className="flex flex-col gap-0.5 px-3 py-2" aria-label="Main">
          <NavItem to="/dashboard" icon={LayoutDashboard} label="Dashboard" active={location.pathname === '/dashboard'} collapsed={collapsed} />
          <NavItem to="/tickets?assignee=me" icon={Inbox} label="My issues" active={isMine} collapsed={collapsed} />
          <NavItem to="/tickets" icon={ListTodo} label="All issues" active={isAll} collapsed={collapsed} />
          <NavItem to="/projects" icon={FolderKanban} label="Projects" active={location.pathname === '/projects'} collapsed={collapsed} />
        </nav>

        {/* Projects */}
        <div className="mt-2 flex min-h-0 flex-1 flex-col px-3">
          {!collapsed && (
            <div className="px-2.5 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-faint">Your projects</div>
          )}
          {collapsed && <div className="mx-auto mb-2 h-px w-6 bg-line" />}
          <div className="flex flex-col gap-0.5 overflow-y-auto overflow-x-hidden">
            {projects.data?.map((p) => (
              <NavItem
                key={p._id}
                to={`/tickets?project=${p._id}&view=board`}
                label={p.name}
                mono={p.key}
                badge={p.openTickets}
                active={activeProject === p._id}
                collapsed={collapsed}
              />
            ))}
            {!collapsed && projects.data?.length === 0 && (
              <Link to="/projects" className="px-2.5 py-1 text-xs text-faint hover:text-muted">
                No projects yet. Create one →
              </Link>
            )}
          </div>
        </div>

        {/* User */}
        <div className={cn('flex items-center gap-2.5 border-t border-line p-3', collapsed && 'flex-col')}>
          <Avatar user={user} size="sm" />
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium">{user.name}</div>
              <div className="truncate text-xs text-faint">{isAdmin ? 'Admin' : 'Member'}</div>
            </div>
          )}
          {collapsed && (
            <button onClick={() => setCollapsed(false)} className="rounded-md p-1.5 text-faint hover:bg-hover hover:text-fg" aria-label="Expand sidebar" title="Expand  [">
              <PanelLeftOpen className="size-4" />
            </button>
          )}
          <button onClick={logout} className="rounded-md p-1.5 text-faint hover:bg-hover hover:text-fg" aria-label="Sign out" title="Sign out">
            <LogOut className="size-4" />
          </button>
        </div>
      </motion.aside>

      <main className="min-w-0 flex-1">
        {/* Re-keyed per page so each route fades/slides in. */}
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        >
          <Outlet />
        </motion.div>
      </main>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} projects={projects.data || []} />
    </div>
  );
}

/** Shared page header: title row with optional actions, sticky at the top. */
export function PageHeader({ title, subtitle, children, breadcrumb }) {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-canvas/85 backdrop-blur-md">
      <div className="flex min-h-14 items-center justify-between gap-4 px-8 py-2.5">
        <div className="min-w-0">
          {breadcrumb && <div className="mb-0.5 text-xs text-faint">{breadcrumb}</div>}
          <h1 className="truncate text-[15px] font-semibold tracking-tight">{title}</h1>
          {subtitle && <p className="text-xs text-muted">{subtitle}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-2">{children}</div>
      </div>
    </header>
  );
}
