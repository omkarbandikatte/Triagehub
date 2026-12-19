'use strict';

const Project = require('../models/Project');
const User = require('../models/User');
const Ticket = require('../models/Ticket');
const ApiError = require('../utils/ApiError');
const { ACTIVE_STATUSES } = require('../utils/constants');
const { accessibleProjectIds, loadProjectForUser, assertCanManageProject } = require('./access.service');

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function assertUsersExist(ids) {
  const unique = [...new Set(ids.map(String))];
  const found = await User.countDocuments({ _id: { $in: unique } });
  if (found !== unique.length) {
    throw ApiError.badRequest('One or more members do not exist');
  }
  return unique;
}

const populateProject = (query) =>
  query.populate('owner', 'name email').populate('members', 'name email');

async function listProjects(user, { page, limit, includeArchived, search }) {
  const filter = {};
  const ids = await accessibleProjectIds(user);
  if (ids) filter._id = { $in: ids };
  if (!includeArchived) filter.archived = false;
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: rx }, { key: rx }];
  }

  const [items, total] = await Promise.all([
    populateProject(Project.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit)),
    Project.countDocuments(filter),
  ]);

  // Attach open-ticket counts in one query instead of one per project.
  const counts = await Ticket.aggregate([
    { $match: { project: { $in: items.map((p) => p._id) }, status: { $in: ACTIVE_STATUSES } } },
    { $group: { _id: '$project', count: { $sum: 1 } } },
  ]);
  const countById = new Map(counts.map((c) => [String(c._id), c.count]));

  return {
    items: items.map((p) => ({ ...p.toJSON(), openTickets: countById.get(String(p._id)) || 0 })),
    total,
  };
}

async function getProject(user, id) {
  await loadProjectForUser(id, user);
  return populateProject(Project.findById(id));
}

async function createProject(user, { key, name, description, members }) {
  const memberIds = await assertUsersExist(members);
  const project = await Project.create({
    key,
    name,
    description,
    owner: user._id,
    // The owner is always a member, which keeps "who can see this" to one list.
    members: [...new Set([String(user._id), ...memberIds])],
  });
  return populateProject(Project.findById(project._id));
}

async function updateProject(user, id, changes) {
  const project = await loadProjectForUser(id, user);
  assertCanManageProject(project, user);

  if (changes.members) {
    const memberIds = await assertUsersExist(changes.members);
    changes.members = [...new Set([String(project.owner), ...memberIds])];
  }

  Object.assign(project, changes);
  await project.save();
  return populateProject(Project.findById(project._id));
}

module.exports = { listProjects, getProject, createProject, updateProject };
