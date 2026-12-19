'use strict';

const { MongoMemoryServer } = require('mongodb-memory-server');

// Starts one throwaway MongoDB for the whole test run, so tests never
// touch a real database and need no setup on the developer's machine.
module.exports = async () => {
  const mongod = await MongoMemoryServer.create();
  globalThis.__MONGOD__ = mongod;
  process.env.MONGO_URI = mongod.getUri();
  process.env.NODE_ENV = 'test';
};
