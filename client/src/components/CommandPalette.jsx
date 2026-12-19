import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { CornerDownLeft, FolderKanban, Inbox, LayoutDashboard, ListTodo, Loader2, Plus, Search, SquareKanban } from 'lucide-react';
import { ticketsApi } from '../api';
import useDebounce from '../hooks/useDebounce';
import { PriorityIcon, StatusIcon, Kbd } from './ui/Badges';
import { cn } from '../lib/utils';

/**
 * Ctrl/Cmd+K palette: jump to any page or project, create an issue, or
 * search issues by title / reference. Fully keyboard driven:
 * Up/Down to move, Enter to open, Esc to close.
 */
export default function CommandPalette({ open, onClose, projects = [] }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const debounced = useDebounce(query.trim(), 200);
  const listRef = useRef(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActive(0);
    }
  }, [open]);

  useEffect(() => {
    if (!open || debounced.length < 2) {
      setResults([]);
      return undefined;
    }
    let cancelled = false;
    setSearching(true);
    ticketsApi
      .list({ search: debounced, limit: 6, sort: 'updated' })
      .then((r) => !cancelled && setResults(r.data))
      .catch(() => !cancelled && setResults([]))
      .finally(() => !cancelled && setSearching(false));
    return () => {
      cancelled = true;
    };
  }, [debounced, open]);

  const actions = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = [
      { id: 'new', label: 'Create new issue', icon: Plus, to: '/tickets?new=1', group: 'Actions' },
      { id: 'dash', label: 'Go to Dashboard', icon: LayoutDashboard, to: '/dashboard', group: 'Navigate' },
      { id: 'mine', label: 'Go to My issues', icon: Inbox, to: '/tickets?assignee=me', group: 'Navigate' },
      { id: 'all', label: 'Go to All issues', icon: ListTodo, to: '/tickets', group: 'Navigate' },
      { id: 'proj', label: 'Go to Projects', icon: FolderKanban, to: '/projects', group: 'Navigate' },
      ...projects.map((p) => ({
        id: `p-${p._id}`,
        label: `${p.name} board`,
        hint: p.key,
        icon: SquareKanban,
        to: `/tickets?project=${p._id}&view=board`,
        group: 'Projects',
      })),
    ];
    const filtered = q ? base.filter((a) => `${a.label} ${a.hint || ''}`.toLowerCase().includes(q)) : base;
    const issues = results.map((t) => ({
      id: t._id,
      label: t.title,
      hint: t.reference,
      ticket: t,
      to: `/tickets/${t._id}`,
      group: 'Issues',
    }));
    return [...issues, ...filtered];
  }, [query, results, projects]);

  useEffect(() => setActive(0), [query, results.length]);

  // Keep the highlighted row scrolled into view.
  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const go = (item) => {
    if (!item) return;
    onClose();
    navigate(item.to);
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, actions.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      go(actions[active]);
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  let lastGroup = null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[70] flex items-start justify-center bg-zinc-950/30 p-4 pt-[14vh] backdrop-blur-[2px]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.12 }}
          onMouseDown={(e) => e.target === e.currentTarget && onClose()}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            initial={{ opacity: 0, scale: 0.97, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: -4 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-xl overflow-hidden rounded-xl border border-line bg-panel shadow-pop"
          >
            <div className="flex items-center gap-3 border-b border-line px-4">
              {searching ? <Loader2 className="size-4 animate-spin text-faint" /> : <Search className="size-4 text-faint" />}
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder="Search issues, projects, or type a command…"
                className="h-12 flex-1 bg-transparent text-[15px] outline-none placeholder:text-faint"
                role="combobox"
                aria-expanded="true"
                aria-controls="cmdk-list"
                aria-activedescendant={actions[active] ? `cmdk-${actions[active].id}` : undefined}
              />
              <Kbd>Esc</Kbd>
            </div>

            <ul id="cmdk-list" ref={listRef} role="listbox" className="max-h-[360px] overflow-y-auto p-1.5">
              {actions.length === 0 && <li className="px-3 py-8 text-center text-sm text-faint">No results for “{query}”</li>}
              {actions.map((item, i) => {
                const header = item.group !== lastGroup ? item.group : null;
                lastGroup = item.group;
                const Icon = item.icon;
                return (
                  <li key={item.id} role="presentation">
                    {header && <div className="px-2.5 pb-1 pt-2.5 text-[11px] font-medium text-faint">{header}</div>}
                    <button
                      id={`cmdk-${item.id}`}
                      role="option"
                      aria-selected={i === active}
                      data-index={i}
                      onMouseMove={() => setActive(i)}
                      onClick={() => go(item)}
                      className={cn(
                        'relative flex h-10 w-full items-center gap-3 rounded-md px-2.5 text-left text-sm',
                        i === active ? 'text-fg' : 'text-muted'
                      )}
                    >
                      {i === active && (
                        <motion.span
                          layoutId="cmdk-active"
                          className="absolute inset-0 rounded-md bg-hover"
                          transition={{ type: 'spring', stiffness: 600, damping: 40 }}
                        />
                      )}
                      <span className="relative flex items-center gap-2">
                        {item.ticket ? (
                          <>
                            <StatusIcon status={item.ticket.status} />
                            <PriorityIcon priority={item.ticket.priority} />
                          </>
                        ) : (
                          <Icon className="size-4" />
                        )}
                      </span>
                      <span className="relative min-w-0 flex-1 truncate">{item.label}</span>
                      {item.hint && <span className="relative font-mono text-xs text-faint">{item.hint}</span>}
                      {i === active && <CornerDownLeft className="relative size-3.5 text-faint" />}
                    </button>
                  </li>
                );
              })}
            </ul>

            <div className="flex items-center gap-4 border-t border-line bg-raised px-4 py-2 text-[11px] text-faint">
              <span className="flex items-center gap-1.5"><Kbd>↑</Kbd><Kbd>↓</Kbd> navigate</span>
              <span className="flex items-center gap-1.5"><Kbd>↵</Kbd> open</span>
              <span className="ml-auto">Type 2+ characters to search issues</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
