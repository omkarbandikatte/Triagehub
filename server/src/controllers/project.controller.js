'use strict';

const projectService = require('../services/project.service');

async function list(req, res) {
  const { page, limit } = req.validatedQuery;
  const { items, total } = await projectService.listProjects(req.user, req.validatedQuery);
  res.json({ success: true, data: items, pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 } });
}

async function get(req, res) {
  res.json({ success: true, data: await projectService.getProject(req.user, req.params.id) });
}

async function create(req, res) {
  res.status(201).json({ success: true, data: await projectService.createProject(req.user, req.body) });
}

async function update(req, res) {
  res.json({ success: true, data: await projectService.updateProject(req.user, req.params.id, req.body) });
}

module.exports = { list, get, create, update };
