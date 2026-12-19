'use strict';

const { z } = require('zod');
const { objectId, idParam, pagination } = require('./common');

const createProjectSchema = {
  body: z.object({
    key: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z][A-Z0-9]{1,9}$/, 'Key must be 2-10 characters, start with a letter, letters and digits only'),
    name: z.string().trim().min(3, 'Name must be at least 3 characters').max(120),
    description: z.string().trim().max(1000).optional().default(''),
    members: z.array(objectId).max(50).optional().default([]),
  }),
};

const updateProjectSchema = {
  params: idParam,
  body: z
    .object({
      name: z.string().trim().min(3).max(120).optional(),
      description: z.string().trim().max(1000).optional(),
      members: z.array(objectId).max(50).optional(),
      archived: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided',
    }),
};

const listProjectsSchema = {
  query: z.object({
    ...pagination,
    includeArchived: z
      .enum(['true', 'false'])
      .optional()
      .default('false')
      .transform((v) => v === 'true'),
    search: z.string().trim().max(120).optional(),
  }),
};

module.exports = {
  createProjectSchema,
  updateProjectSchema,
  listProjectsSchema,
  projectIdSchema: { params: idParam },
};
