'use strict';

const Project = require('../models/Project');
const ApiError = require('../utils/ApiError');
const { ROLES } = require('../utils/constants');

const isAdmin = (user) => user.role === ROLES.ADMIN;

/**
 * Ids of every project the user may see, or `null` meaning "all projects"
 * (admins). Callers turn this into a `project: { $in: ids }` filter.
 */
async function accessibleProjectIds(user) {
  if (isAdmin(user)) return null;
  const projects = await Project.find({ $or: [{ owner: user._id }, { members: user._id }] }).select('_id');
  return projects.map((p) => p._id);
}

/**
 * Loads a project the user is allowed to see. A project the user isn't a
 * member of answers 404, not 403, so ids of private projects aren't confirmed.
 */
async function loadProjectForUser(projectId, user) {
  const project = await Project.findById(projectId);
  if (!project || (!isAdmin(user) && !project.hasMember(user._id))) {
    throw ApiError.notFound('Project not found');
  }
  return project;
}

function assertCanManageProject(project, user) {
  if (!isAdmin(user) && String(project.owner) !== String(user._id)) {
    throw ApiError.forbidden('Only the project owner or an admin can do this');
  }
}

module.exports = { isAdmin, accessibleProjectIds, loadProjectForUser, assertCanManageProject };
