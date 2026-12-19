'use strict';

const mongoose = require('mongoose');

/**
 * Opens the single shared Mongoose connection.
 *
 * `strictQuery` is enabled so that filter keys which are not in the schema
 * are stripped instead of silently widening a query -- this matters for the
 * ticket list endpoint, which builds filters from user-supplied query params.
 */
async function connectDatabase(uri) {
  mongoose.set('strictQuery', true);

  mongoose.connection.on('error', (err) => {
    // eslint-disable-next-line no-console
    console.error('[db] connection error:', err.message);
  });

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
  });

  return mongoose.connection;
}

async function disconnectDatabase() {
  await mongoose.connection.close();
}

module.exports = { connectDatabase, disconnectDatabase };
