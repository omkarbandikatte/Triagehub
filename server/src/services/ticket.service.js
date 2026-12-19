'use strict';

const mongoose = require('mongoose');
const Ticket = require('../models/Ticket');
const Project = require('../models/Project');
const Comment = require('../models/Comment');
const ApiError = require('../utils/ApiError');
const { TICKET_STATUS, STATUS_TRANSITIONS, canTransition } = require('../utils/constants');
const { isAdmin, accessibleProjectIds, loadProjectForUser } = require('./access.service');

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Changes to these fields are written to the ticket's activity log.
const TRACKED_FIELDS = ['title', 'description', 'status', 'priority', 'assignee', 'dueDate', 'tags'];

const SORTS = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  priority: { priorityRank: -1, createdAt: -1 },
  updated: { updatedAt: -1 },
};

const populateTicket = (query) =>
  query
    .populate('project', 'key name')
    .populate('reporter', 'name email')
    .populate('assignee', 'name email');

// Activity entries store plain strings so the log reads the same even if a
// user is later renamed or deleted.
function toLogValue(value) {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.join(', ');
  return String(value);
}

function assertAssignable(project, assigneeId) {
  if (assigneeId && !project.hasMember(assigneeId)) {
    throw ApiError.badRequest('Assignee must be a member of the project');
  }
}

// Adds what the client needs to render the status buttons.
function withAllowedTransitions(ticket) {
  return { ...ticket.toJSON(), allowedTransitions: STATUS_TRANSITIONS[ticket.status] || [] };
}

async function listTickets(user, query) {
  const { page, limit, project, status, priority, assignee, search, sort } = query;
  const filter = {};

  if (project) {
    await loadProjectForUser(project, user);
    filter.project = project;
  } else {
    const ids = await accessibleProjectIds(user);
    if (ids) filter.project = { $in: ids };
  }

  if (status) filter.status = { $in: status };
  if (priority) filter.priority = { $in: priority };
  if (assignee === 'me') filter.assignee = user._id;
  else if (assignee === 'unassigned') filter.assignee = null;
  else if (assignee) filter.assignee = assignee;

  if (search) {
    const or = [{ title: new RegExp(escapeRegex(search), 'i') }];
    // Let people paste a reference like "API-12" and find that ticket.
    const ref = /^([A-Za-z][A-Za-z0-9]{1,9})-(\d+)$/.exec(search);
    if (ref) {
      const refProject = await Project.findOne({ key: ref[1].toUpperCase() }).select('_id');
      if (refProject) or.push({ project: refProject._id, number: Number(ref[2]) });
    }
    filter.$or = or;
  }

  const [items, total] = await Promise.all([
    populateTicket(
      Ticket.find(filter)
        .select('-activity -description')
        .sort(SORTS[sort])
        .skip((page - 1) * limit)
        .limit(limit)
    ),
    Ticket.countDocuments(filter),
  ]);

  return { items, total };
}

async function getTicket(user, id) {
  const ticket = await populateTicket(Ticket.findById(id)).populate('activity.actor', 'name');
  if (!ticket) throw ApiError.notFound('Ticket not found');
  await loadProjectForUser(ticket.project._id, user);
  return withAllowedTransitions(ticket);
}

async function createTicket(user, data) {
  const project = await loadProjectForUser(data.project, user);
  if (project.archived) throw ApiError.badRequest('Cannot add tickets to an archived project');
  assertAssignable(project, data.assignee);

  // Atomic increment: two concurrent creates always get different numbers.
  const { ticketCounter } = await Project.findByIdAndUpdate(
    project._id,
    { $inc: { ticketCounter: 1 } },
    { new: true }
  );

  const ticket = await Ticket.create({
    ...data,
    project: project._id,
    number: ticketCounter,
    reporter: user._id,
    activity: [{ actor: user._id, field: 'created', to: TICKET_STATUS.OPEN }],
  });

  return getTicket(user, ticket._id);
}

async function updateTicket(user, id, changes) {
  const ticket = await Ticket.findById(id);
  if (!ticket) throw ApiError.notFound('Ticket not found');
  const project = await loadProjectForUser(ticket.project, user);

  if (changes.status && !canTransition(ticket.status, changes.status)) {
    throw ApiError.badRequest(`Cannot move a ticket from '${ticket.status}' to '${changes.status}'`, [
      { field: 'body.status', message: `Allowed: ${STATUS_TRANSITIONS[ticket.status].join(', ')}` },
    ]);
  }
  if (changes.assignee) assertAssignable(project, changes.assignee);

  const previousStatus = ticket.status;

  for (const [field, value] of Object.entries(changes)) {
    const before = toLogValue(ticket[field]);
    ticket[field] = value;
    const after = toLogValue(ticket[field]);
    if (TRACKED_FIELDS.includes(field) && before !== after) {
      // Long text isn't copied into the log, only the fact that it changed.
      const isLongText = field === 'description';
      ticket.activity.push({
        actor: user._id,
        field,
        from: isLongText ? null : before,
        to: isLongText ? null : after,
      });
    }
  }

  if (ticket.status !== previousStatus) {
    if (ticket.status === TICKET_STATUS.RESOLVED) ticket.resolvedAt = new Date();
    else if (ticket.status !== TICKET_STATUS.CLOSED) ticket.resolvedAt = null; // reopened
  }

  // A status change only saves if the stored status is still the one checked
  // above; otherwise a concurrent request moved it and this one is stale.
  const guarded = changes.status !== undefined;
  if (guarded) ticket.$where = { status: previousStatus };

  try {
    await ticket.save();
  } catch (err) {
    // When nothing matches, Mongoose throws VersionError if the save also
    // pushed to an array (the activity log), DocumentNotFoundError otherwise.
    const noMatch =
      err instanceof mongoose.Error.DocumentNotFoundError || err instanceof mongoose.Error.VersionError;
    if (!guarded || !noMatch) throw err;
    if (!(await Ticket.exists({ _id: ticket._id }))) throw ApiError.notFound('Ticket not found');
    throw ApiError.conflict("This ticket's status was changed by someone else. Reload it and try again.");
  }
  return getTicket(user, ticket._id);
}

async function deleteTicket(user, id) {
  const ticket = await Ticket.findById(id);
  if (!ticket) throw ApiError.notFound('Ticket not found');
  const project = await loadProjectForUser(ticket.project, user);

  const allowed =
    isAdmin(user) ||
    String(ticket.reporter) === String(user._id) ||
    String(project.owner) === String(user._id);
  if (!allowed) throw ApiError.forbidden('Only the reporter, project owner or an admin can delete a ticket');

  // Delete comments and the ticket together so a failure can't leave
  // orphaned comments. Transactions need a replica set, so fall back to
  // sequential deletes on a standalone server (e.g. local dev).
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      await Comment.deleteMany({ ticket: ticket._id }, { session });
      await Ticket.deleteOne({ _id: ticket._id }, { session });
    });
  } catch (err) {
    if (!/replica set|Transaction numbers/i.test(err.message)) throw err;
    await Comment.deleteMany({ ticket: ticket._id });
    await Ticket.deleteOne({ _id: ticket._id });
  } finally {
    await session.endSession();
  }
}

module.exports = { listTickets, getTicket, createTicket, updateTicket, deleteTicket };
