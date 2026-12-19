'use strict';

const { z } = require('zod');

const registerSchema = {
  body: z.object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
    email: z.string().trim().toLowerCase().email('Email format is invalid'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(72, 'Password must be at most 72 characters')
      .regex(/[a-zA-Z]/, 'Password must contain a letter')
      .regex(/[0-9]/, 'Password must contain a number'),
    // No `role` here on purpose: registration is unauthenticated, so letting
    // the client choose a role would let anyone sign up as an admin.
    // The auth service makes the first account an admin; the rest are members.
  }),
};

const loginSchema = {
  body: z.object({
    email: z.string().trim().toLowerCase().email('Email format is invalid'),
    password: z.string().min(1, 'Password is required'),
  }),
};

module.exports = { registerSchema, loginSchema };
