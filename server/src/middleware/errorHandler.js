'use strict';

const ApiError = require('../utils/ApiError');
const env = require('../config/env');

/**
 * Translates every error raised in the application into one consistent JSON
 * response. Driver- and Mongoose-specific failures are mapped here so that
 * database concerns do not leak into controllers or into API consumers.
 */
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, _req, res, _next) => {
  let error = err;

  // Mongoose schema validation -> 400 with per-field messages.
  if (err.name === 'ValidationError' && err.errors) {
    const details = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    error = ApiError.badRequest('Validation failed', details);
  }

  // Malformed ObjectId in a path parameter -> 400 rather than a 500.
  else if (err.name === 'CastError') {
    error = ApiError.badRequest(`Invalid value for '${err.path}'`);
  }

  // Unique index violation -> 409 naming the offending field.
  else if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    error = ApiError.conflict(`A record with that ${field} already exists`);
  }

  // express.json() could not parse the request body.
  else if (err.type === 'entity.parse.failed') {
    error = ApiError.badRequest('Request body is not valid JSON');
  }

  if (!(error instanceof ApiError)) {
    error = new ApiError(err.statusCode || 500, err.message || 'Internal server error');
    error.isOperational = false;
  }

  // Unexpected failures are logged with a stack trace; expected ones
  // (validation, auth, not-found) would only be noise.
  if (!error.isOperational && !env.isTest) {
    // eslint-disable-next-line no-console
    console.error('[error]', err);
  }

  const body = {
    success: false,
    error: {
      message: error.statusCode >= 500 && env.isProduction ? 'Internal server error' : error.message,
    },
  };

  if (error.details) body.error.details = error.details;
  if (!env.isProduction && error.statusCode >= 500) body.error.stack = err.stack;

  res.status(error.statusCode).json(body);
};

module.exports = errorHandler;
