'use strict';

const express = require('express');
const rateLimit = require('express-rate-limit');
const { z } = require('zod');

const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const env = require('../config/env');

const auth = require('../controllers/auth.controller');
const projects = require('../controllers/project.controller');
const tickets = require('../controllers/ticket.controller');
const misc = require('../controllers/misc.controller');

const { registerSchema, loginSchema } = require('../validators/auth.validators');
const {
  createProjectSchema,
  updateProjectSchema,
  listProjectsSchema,
  projectIdSchema,
} = require('../validators/project.validators');
const {
  createTicketSchema,
  updateTicketSchema,
  listTicketsSchema,
  createCommentSchema,
  ticketIdSchema,
} = require('../validators/ticket.validators');
const { objectId, idParam } = require('../validators/common');

const router = express.Router();
const h = asyncHandler;

// Slows down password guessing. Disabled in tests, which log in constantly.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => env.isTest,
  message: { success: false, error: { message: 'Too many attempts, please try again later' } },
});

router.get('/health', (_req, res) => res.json({ success: true, status: 'ok' }));

// --- auth (public) -------------------------------------------------------
router.post('/auth/register', authLimiter, validate(registerSchema), h(auth.register));
router.post('/auth/login', authLimiter, validate(loginSchema), h(auth.login));

// --- everything below requires a valid token ------------------------------
router.use(authenticate);

router.get('/auth/me', h(auth.me));
router.get('/users', h(misc.listUsers));
router.get(
  '/dashboard',
  validate({ query: z.object({ project: objectId.optional() }) }),
  h(misc.dashboard)
);

router.get('/projects', validate(listProjectsSchema), h(projects.list));
router.post('/projects', validate(createProjectSchema), h(projects.create));
router.get('/projects/:id', validate(projectIdSchema), h(projects.get));
router.patch('/projects/:id', validate(updateProjectSchema), h(projects.update));

router.get('/tickets', validate(listTicketsSchema), h(tickets.list));
router.post('/tickets', validate(createTicketSchema), h(tickets.create));
router.get('/tickets/:id', validate(ticketIdSchema), h(tickets.get));
router.patch('/tickets/:id', validate(updateTicketSchema), h(tickets.update));
router.delete('/tickets/:id', validate(ticketIdSchema), h(tickets.remove));

router.get('/tickets/:id/comments', validate(ticketIdSchema), h(tickets.listComments));
router.post('/tickets/:id/comments', validate(createCommentSchema), h(tickets.addComment));
router.delete('/comments/:id', validate({ params: idParam }), h(misc.deleteComment));

module.exports = router;
