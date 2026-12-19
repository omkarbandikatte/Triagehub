'use strict';

const mongoose = require('mongoose');
const Ticket = require('../models/Ticket');
const { STATUS_VALUES, PRIORITY_VALUES, ACTIVE_STATUSES } = require('../utils/constants');
const { accessibleProjectIds, loadProjectForUser } = require('./access.service');

const zeroed = (keys) => Object.fromEntries(keys.map((k) => [k, 0]));

/**
 * Summary numbers for the dashboard, computed in a single aggregation.
 * Note: aggregate() does not cast types like find() does, so ids must
 * already be ObjectIds here.
 */
async function getSummary(user, { project } = {}) {
  const match = {};
  if (project) {
    await loadProjectForUser(project, user);
    match.project = new mongoose.Types.ObjectId(project);
  } else {
    const ids = await accessibleProjectIds(user);
    if (ids) match.project = { $in: ids };
  }

  const now = new Date();
  const active = { status: { $in: ACTIVE_STATUSES } };

  const [facets] = await Ticket.aggregate([
    { $match: match },
    {
      $facet: {
        byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
        activeByPriority: [{ $match: active }, { $group: { _id: '$priority', count: { $sum: 1 } } }],
        overdue: [{ $match: { ...active, dueDate: { $ne: null, $lt: now } } }, { $count: 'count' }],
        assignedToMe: [{ $match: { ...active, assignee: user._id } }, { $count: 'count' }],
        resolution: [
          { $match: { resolvedAt: { $ne: null } } },
          { $group: { _id: null, avgMs: { $avg: { $subtract: ['$resolvedAt', '$createdAt'] } } } },
        ],
      },
    },
  ]);

  const byStatus = zeroed(STATUS_VALUES);
  facets.byStatus.forEach((g) => { byStatus[g._id] = g.count; });
  const activeByPriority = zeroed(PRIORITY_VALUES);
  facets.activeByPriority.forEach((g) => { activeByPriority[g._id] = g.count; });

  const recent = await Ticket.find(match)
    .select('-activity -description')
    .sort({ updatedAt: -1 })
    .limit(5)
    .populate('project', 'key name')
    .populate('assignee', 'name');

  const avgMs = facets.resolution[0]?.avgMs;

  return {
    total: Object.values(byStatus).reduce((a, b) => a + b, 0),
    active: ACTIVE_STATUSES.reduce((sum, s) => sum + byStatus[s], 0),
    byStatus,
    activeByPriority,
    overdue: facets.overdue[0]?.count || 0,
    assignedToMe: facets.assignedToMe[0]?.count || 0,
    meanTimeToResolveHours: avgMs == null ? null : Math.round((avgMs / 36e5) * 10) / 10,
    recent,
  };
}

module.exports = { getSummary };
