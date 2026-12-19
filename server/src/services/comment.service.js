'use strict';

const Comment = require('../models/Comment');
const Ticket = require('../models/Ticket');
const ApiError = require('../utils/ApiError');
const { isAdmin, loadProjectForUser } = require('./access.service');

async function loadTicketForUser(ticketId, user) {
  const ticket = await Ticket.findById(ticketId).select('project');
  if (!ticket) throw ApiError.notFound('Ticket not found');
  await loadProjectForUser(ticket.project, user);
  return ticket;
}

async function listComments(user, ticketId) {
  await loadTicketForUser(ticketId, user);
  return Comment.find({ ticket: ticketId }).sort({ createdAt: 1 }).populate('author', 'name email');
}

async function addComment(user, ticketId, body) {
  await loadTicketForUser(ticketId, user);
  const comment = await Comment.create({ ticket: ticketId, author: user._id, body });
  // Touch the ticket so "recently updated" sorting reflects new discussion.
  await Ticket.updateOne({ _id: ticketId }, { $currentDate: { updatedAt: true } });
  return comment.populate('author', 'name email');
}

async function deleteComment(user, commentId) {
  const comment = await Comment.findById(commentId);
  if (!comment) throw ApiError.notFound('Comment not found');
  await loadTicketForUser(comment.ticket, user);
  if (!isAdmin(user) && String(comment.author) !== String(user._id)) {
    throw ApiError.forbidden('You can only delete your own comments');
  }
  await comment.deleteOne();
}

module.exports = { listComments, addComment, deleteComment };
