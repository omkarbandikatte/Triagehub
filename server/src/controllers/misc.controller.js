'use strict';

const User = require('../models/User');
const commentService = require('../services/comment.service');
const dashboardService = require('../services/dashboard.service');

// Directory used by the member picker and assignee dropdowns.
async function listUsers(_req, res) {
  const users = await User.find().select('name email role').sort({ name: 1 });
  res.json({ success: true, data: users });
}

async function deleteComment(req, res) {
  await commentService.deleteComment(req.user, req.params.id);
  res.status(204).end();
}

async function dashboard(req, res) {
  res.json({ success: true, data: await dashboardService.getSummary(req.user, req.validatedQuery) });
}

module.exports = { listUsers, deleteComment, dashboard };
