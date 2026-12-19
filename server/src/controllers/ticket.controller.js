'use strict';

const ticketService = require('../services/ticket.service');
const commentService = require('../services/comment.service');

async function list(req, res) {
  const { page, limit } = req.validatedQuery;
  const { items, total } = await ticketService.listTickets(req.user, req.validatedQuery);
  res.json({ success: true, data: items, pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 } });
}

async function get(req, res) {
  res.json({ success: true, data: await ticketService.getTicket(req.user, req.params.id) });
}

async function create(req, res) {
  res.status(201).json({ success: true, data: await ticketService.createTicket(req.user, req.body) });
}

async function update(req, res) {
  res.json({ success: true, data: await ticketService.updateTicket(req.user, req.params.id, req.body) });
}

async function remove(req, res) {
  await ticketService.deleteTicket(req.user, req.params.id);
  res.status(204).end();
}

async function listComments(req, res) {
  res.json({ success: true, data: await commentService.listComments(req.user, req.params.id) });
}

async function addComment(req, res) {
  const comment = await commentService.addComment(req.user, req.params.id, req.body.body);
  res.status(201).json({ success: true, data: comment });
}

module.exports = { list, get, create, update, remove, listComments, addComment };
