'use strict';

/**
 * Wraps an async route handler so a rejected promise is forwarded to
 * Express' error middleware. Without this, an `await` that throws inside a
 * handler results in an unhandled rejection and a request that never responds.
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = asyncHandler;
