'use strict';

const env = require('./config/env');
const createApp = require('./app');
const { connectDatabase, disconnectDatabase } = require('./config/db');

async function main() {
  await connectDatabase(env.MONGO_URI);
  // eslint-disable-next-line no-console
  console.log('[db] connected');

  const server = createApp().listen(env.PORT, () => {
    // eslint-disable-next-line no-console
    console.log(`[api] listening on http://localhost:${env.PORT}`);
  });

  // Stop accepting requests, let in-flight ones finish, then close the DB.
  const shutdown = (signal) => {
    // eslint-disable-next-line no-console
    console.log(`[api] ${signal} received, shutting down`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('[api] failed to start:', err.message);
  process.exit(1);
});
