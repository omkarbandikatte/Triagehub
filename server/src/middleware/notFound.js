'use strict';

const ApiError = require('../utils/ApiError');

/**
 * Terminal middleware for unmatched routes, so an unknown path returns the
 * same JSON error shape as everything else rather than Express' HTML page.
 */
const notFound = (req, _res, next) => {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
};

module.exports = notFound;
