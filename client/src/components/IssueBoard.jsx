import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { CalendarClock, Lock } from 'lucide-react';
import Avatar from './ui/Avatar';
import { Label, PriorityIcon, StatusIcon } from './ui/Badges';
import { STATUSES, STATUS_LABELS, canTransition } from '../constants';
import { cn, formatDate, isOverdue } from '../lib/utils';

function CardBody({ ticket: t, overlay }) {
  const overdue = isOverdue(t);
  return (
    <div
      className={cn(
        'rounded-lg border border-line bg-panel p-3 text-left shadow-card transition-all duration-200',
        overlay ? 'rotate-[2deg] scale-[1.02] border-accent/40 shadow-pop' : 'hover:-translate-y-0.5 hover:border-line-strong hover:shadow-pop'
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] text-faint">{t.reference}</span>
        <Avatar user={t.assignee} size="xs" />
      </div>
      <p className="mt-1.5 line-clamp-3 text-[13px] font-medium leading-snug text-fg">{t.title}</p>
      {t.tags.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {t.tags.slice(0, 3).map((tag) => <Label key={tag} name={tag} />)}
        </div>
      )}
      <div className="mt-2.5 flex items-center gap-2">
        <PriorityIcon priority={t.priority} className="size-3.5" />
        {t.dueDate && (
          <span className={cn('flex items-center gap-1 text-[11px]', overdue ? 'font-medium text-danger' : 'text-faint')}>
            <CalendarClock className="size-3" />
            {formatDate(t.dueDate)}
          </span>
        )}
      </div>
    </div>
  );
}

function DraggableCard({ ticket }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: ticket._id });
  return (
    <div ref={setNodeRef} {...listeners} {...attributes} className={cn('touch-none outline-none', isDragging && 'opacity-30')}>
      {/* A 6px drag threshold (see sensors) lets a plain click open the issue. */}
      <Link to={`/tickets/${ticket._id}`} draggable={false} className="block rounded-lg focus-visible:ring-2 focus-visible:ring-accent/60">
        <CardBody ticket={ticket} />
      </Link>
    </div>
  );
}

function Column({ status, tickets, dragging }) {
  const allowed = !dragging || canTransition(dragging.status, status);
  const isSource = dragging?.status === status;
  const { setNodeRef, isOver } = useDroppable({ id: status, disabled: !allowed });

  return (
    <section
      ref={setNodeRef}
      aria-label={`${STATUS_LABELS[status]} column`}
      className={cn(
        'flex min-w-52 flex-1 flex-col rounded-xl border transition-all duration-200',
        isOver && allowed && !isSource ? 'border-accent/50 bg-accent-soft ring-4 ring-accent/10' : 'border-line bg-raised',
        dragging && !allowed && 'opacity-40'
      )}
    >
      <header className="flex items-center gap-2 px-3 py-2.5">
        <StatusIcon status={status} />
        <h3 className="text-[13px] font-medium">{STATUS_LABELS[status]}</h3>
        <span className="text-xs tabular-nums text-faint">{tickets.length}</span>
        {dragging && !allowed && (
          <span className="ml-auto flex items-center text-faint" title="Not an allowed status change" aria-label="Not an allowed status change">
            <Lock className="size-3.5" />
          </span>
        )}
      </header>
      <div className="flex min-h-24 flex-1 flex-col gap-2 overflow-y-auto px-2 pb-2">
        {tickets.map((t) => <DraggableCard key={t._id} ticket={t} />)}
        {tickets.length === 0 && (
          <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-line-strong py-6 text-xs text-faint">
            {dragging && allowed && !isSource ? 'Drop here' : 'No issues'}
          </div>
        )}
      </div>
    </section>
  );
}

/**
 * Jira-style board. Columns are statuses; dragging a card asks the parent to
 * change its status. While dragging, columns that aren't a legal next status
 * (per the workflow) are dimmed and refuse the drop. The server re-checks.
 */
export default function IssueBoard({ tickets, onMove }) {
  const [dragging, setDragging] = useState(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor)
  );

  const onDragEnd = ({ active, over }) => {
    const ticket = tickets.find((t) => t._id === active.id);
    setDragging(null);
    if (!ticket || !over || over.id === ticket.status) return;
    if (canTransition(ticket.status, over.id)) onMove(ticket, over.id);
  };

  return (
    <DndContext
      sensors={sensors}
      onDragStart={({ active }) => setDragging(tickets.find((t) => t._id === active.id) || null)}
      onDragEnd={onDragEnd}
      onDragCancel={() => setDragging(null)}
    >
      <div className="flex h-[calc(100vh-11rem)] gap-3 overflow-x-auto pb-2">
        {STATUSES.map((s) => (
          <Column key={s} status={s} tickets={tickets.filter((t) => t.status === s)} dragging={dragging} />
        ))}
      </div>
      <DragOverlay dropAnimation={{ duration: 160 }}>
        {dragging && (
          <div className="w-56">
            <CardBody ticket={dragging} overlay />
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
