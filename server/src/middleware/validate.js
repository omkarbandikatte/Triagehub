'use strict';

const ApiError = require('../utils/ApiError');

/**
 * Builds a middleware that validates parts of the request against Zod
 * schemas and replaces them with the parsed result.
 *
 * Validating at the edge means controllers can assume well-formed input, and
 * every malformed request produces the same 400 shape instead of whatever
 * error the downstream code happened to throw.
 *
 * @param {{ body?: import('zod').ZodTypeAny, query?: import('zod').ZodTypeAny, params?: import('zod').ZodTypeAny }} schemas
 */
const validate = (schemas) => (req, _res, next) => {
  const details = [];

  for (const source of ['params', 'query', 'body']) {
    const schema = schemas[source];
    if (!schema) continue;

    const result = schema.safeParse(req[source]);

    if (!result.success) {
      for (const issue of result.error.issues) {
        details.push({
          field: [source, ...issue.path].join('.'),
          message: issue.message,
        });
      }
      continue;
    }

    // `req.query` is a getter-only property on Express 5+, so assign the
    // parsed value onto a plain holder the controllers read from instead of
    // mutating it in place where that is not permitted.
    if (source === 'query') {
      req.validatedQuery = result.data;
    } else {
      req[source] = result.data;
    }
  }

  if (details.length > 0) {
    return next(ApiError.badRequest('Validation failed', details));
  }

  return next();
};

module.exports = validate;
