'use strict';

const ROLES = Object.freeze({
  ADMIN: 'admin',
  MEMBER: 'member',
});

const TICKET_STATUS = Object.freeze({
  OPEN: 'open',
  IN_PROGRESS: 'in_progress',
  BLOCKED: 'blocked',
  RESOLVED: 'resolved',
  CLOSED: 'closed',
});

const TICKET_PRIORITY = Object.freeze({
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
  CRITICAL: 'critical',
});

/**
 * Allowed status transitions.
 *
 * A ticket's status is a small state machine rather than a free-form field:
 * a ticket cannot jump straight from `open` to `resolved` without someone
 * having picked it up, and a `closed` ticket must be explicitly reopened.
 * Enforcing this on the server keeps the audit trail meaningful even if a
 * client sends an arbitrary value.
 */
const STATUS_TRANSITIONS = Object.freeze({
  [TICKET_STATUS.OPEN]: [TICKET_STATUS.IN_PROGRESS, TICKET_STATUS.BLOCKED, TICKET_STATUS.CLOSED],
  [TICKET_STATUS.IN_PROGRESS]: [
    TICKET_STATUS.BLOCKED,
    TICKET_STATUS.RESOLVED,
    TICKET_STATUS.OPEN,
    TICKET_STATUS.CLOSED,
  ],
  [TICKET_STATUS.BLOCKED]: [TICKET_STATUS.IN_PROGRESS, TICKET_STATUS.OPEN, TICKET_STATUS.CLOSED],
  [TICKET_STATUS.RESOLVED]: [TICKET_STATUS.CLOSED, TICKET_STATUS.IN_PROGRESS],
  [TICKET_STATUS.CLOSED]: [TICKET_STATUS.OPEN],
});

// Higher number = more urgent. Used for sorting and stored on each ticket.
const PRIORITY_RANK = Object.freeze({
  [TICKET_PRIORITY.LOW]: 1,
  [TICKET_PRIORITY.MEDIUM]: 2,
  [TICKET_PRIORITY.HIGH]: 3,
  [TICKET_PRIORITY.CRITICAL]: 4,
});

// Statuses that still need work (used by dashboard and "overdue" logic).
const ACTIVE_STATUSES = Object.freeze([
  TICKET_STATUS.OPEN,
  TICKET_STATUS.IN_PROGRESS,
  TICKET_STATUS.BLOCKED,
]);

function canTransition(from, to) {
  if (from === to) return true;
  return (STATUS_TRANSITIONS[from] || []).includes(to);
}

module.exports = {
  ROLES,
  TICKET_STATUS,
  TICKET_PRIORITY,
  STATUS_TRANSITIONS,
  PRIORITY_RANK,
  ACTIVE_STATUSES,
  canTransition,
  ROLE_VALUES: Object.values(ROLES),
  STATUS_VALUES: Object.values(TICKET_STATUS),
  PRIORITY_VALUES: Object.values(TICKET_PRIORITY),
};
