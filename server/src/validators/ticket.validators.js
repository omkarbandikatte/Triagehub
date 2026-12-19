'use strict';

const { z } = require('zod');
const { objectId, idParam, pagination } = require('./common');
const { STATUS_VALUES, PRIORITY_VALUES } = require('../utils/constants');

// Accepts a single value or a repeated query param (?status=open&status=blocked)
// and always yields an array, so the list controller has one shape to handle.
const multiEnum = (values) =>
  z
    .union([z.enum(values), z.array(z.enum(values))])
    .optional()
    .transform((v) => (v === undefined ? undefined : Array.isArray(v) ? v : [v]));

const createTicketSchema = {
  body: z.object({
    project: objectId,
    title: z.string().trim().min(5, 'Title must be at least 5 characters').max(160),
    description: z.string().trim().max(5000).optional().default(''),
    priority: z.enum(PRIORITY_VALUES).optional(),
    assignee: objectId.nullable().optional(),
    tags: z.array(z.string().trim().min(1).max(24)).max(10).optional().default([]),
    dueDate: z.coerce.date().nullable().optional(),
  }),
};

const updateTicketSchema = {
  params: idParam,
  body: z
    .object({
      title: z.string().trim().min(5).max(160).optional(),
      description: z.string().trim().max(5000).optional(),
      status: z.enum(STATUS_VALUES).optional(),
      priority: z.enum(PRIORITY_VALUES).optional(),
      assignee: objectId.nullable().optional(),
      tags: z.array(z.string().trim().min(1).max(24)).max(10).optional(),
      dueDate: z.coerce.date().nullable().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided',
    }),
};

const listTicketsSchema = {
  query: z.object({
    ...pagination,
    project: objectId.optional(),
    status: multiEnum(STATUS_VALUES),
    priority: multiEnum(PRIORITY_VALUES),
    assignee: z.union([objectId, z.literal('me'), z.literal('unassigned')]).optional(),
    search: z.string().trim().max(160).optional(),
    sort: z.enum(['newest', 'oldest', 'priority', 'updated']).optional().default('newest'),
  }),
};

const createCommentSchema = {
  params: idParam,
  body: z.object({
    body: z.string().trim().min(1, 'Comment cannot be empty').max(2000),
  }),
};

module.exports = {
  createTicketSchema,
  updateTicketSchema,
  listTicketsSchema,
  createCommentSchema,
  ticketIdSchema: { params: idParam },
};
