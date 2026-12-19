'use strict';

const mongoose = require('mongoose');

// Register every model so their indexes (e.g. unique email) exist in tests.
require('../src/models/User');
require('../src/models/Project');
require('../src/models/Ticket');
require('../src/models/Comment');

// Each test file gets its own database, and every test starts empty.
beforeAll(async () => {
  const dbName = `test_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  await mongoose.connect(process.env.MONGO_URI, { dbName });
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
});

afterEach(async () => {
  await Promise.all(Object.values(mongoose.connection.collections).map((c) => c.deleteMany({})));
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});
