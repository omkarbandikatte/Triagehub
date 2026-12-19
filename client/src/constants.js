// Mirrors server/src/utils/constants.js. The server is the source of truth
// and re-checks every change; the client copy only drives the UI (which
// columns accept a dragged card, which options a menu shows).

export const STATUSES = ['open', 'in_progress', 'blocked', 'resolved', 'closed'];
export const PRIORITIES = ['low', 'medium', 'high', 'critical'];
export const ACTIVE_STATUSES = ['open', 'in_progress', 'blocked'];

export const STATUS_TRANSITIONS = {
  open: ['in_progress', 'blocked', 'closed'],
  in_progress: ['blocked', 'resolved', 'open', 'closed'],
  blocked: ['in_progress', 'open', 'closed'],
  resolved: ['closed', 'in_progress'],
  closed: ['open'],
};

export const canTransition = (from, to) => from === to || (STATUS_TRANSITIONS[from] || []).includes(to);

export const STATUS_LABELS = {
  open: 'Open',
  in_progress: 'In progress',
  blocked: 'Blocked',
  resolved: 'Resolved',
  closed: 'Closed',
};

export const PRIORITY_LABELS = { low: 'Low', medium: 'Medium', high: 'High', critical: 'Critical' };

export const FIELD_LABELS = {
  created: 'opened this issue',
  title: 'renamed the issue',
  description: 'edited the description',
  status: 'changed status',
  priority: 'changed priority',
  assignee: 'changed assignee',
  dueDate: 'changed the due date',
  tags: 'updated labels',
};
