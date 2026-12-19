'use strict';

/**
 * Fills the database with demo data so the app can be explored right away.
 * WARNING: deletes all existing users, projects, tickets and comments.
 *
 *   npm run seed
 *
 * Demo logins (password for all: password123):
 *   admin@triagehub.dev  (admin)
 *   priya@triagehub.dev  (member)
 *   sam@triagehub.dev    (member)
 */
const env = require('../src/config/env');
const { connectDatabase, disconnectDatabase } = require('../src/config/db');
const User = require('../src/models/User');
const Project = require('../src/models/Project');
const Ticket = require('../src/models/Ticket');
const Comment = require('../src/models/Comment');

const DAY = 24 * 60 * 60 * 1000;
const daysAgo = (n) => new Date(Date.now() - n * DAY);

async function seed() {
  if (env.isProduction) throw new Error('Refusing to seed a production database');

  await connectDatabase(env.MONGO_URI);
  await Promise.all([User.deleteMany({}), Project.deleteMany({}), Ticket.deleteMany({}), Comment.deleteMany({})]);

  // create() one by one so the password-hashing hook runs for each user.
  const admin = await User.create({ name: 'Ada Admin', email: 'admin@triagehub.dev', password: 'password123', role: 'admin' });
  const priya = await User.create({ name: 'Priya Shah', email: 'priya@triagehub.dev', password: 'password123' });
  const sam = await User.create({ name: 'Sam Lee', email: 'sam@triagehub.dev', password: 'password123' });

  const api = await Project.create({
    key: 'API',
    name: 'Public API',
    description: 'REST API serving the web and mobile apps.',
    owner: priya._id,
    members: [priya._id, sam._id, admin._id],
  });
  const web = await Project.create({
    key: 'WEB',
    name: 'Customer Web App',
    description: 'React storefront and account pages.',
    owner: sam._id,
    members: [sam._id, priya._id],
  });

  // [project, title, status, priority, assignee, reporter, createdDaysAgo, extra]
  const rows = [
    [api, 'Checkout endpoint returns 502 under load', 'in_progress', 'critical', priya, sam, 2, { tags: ['payments', 'performance'] }],
    [api, 'Rate limiter blocks legitimate mobile clients', 'open', 'high', null, sam, 1, { tags: ['mobile'] }],
    [api, 'Add pagination to /orders endpoint', 'open', 'medium', sam, priya, 6, { dueDate: daysAgo(-5) }],
    [api, 'Password reset emails delayed by 10+ minutes', 'blocked', 'high', priya, admin, 4, { tags: ['email'] }],
    [api, 'Upgrade Mongoose to v8', 'resolved', 'low', sam, priya, 12, { resolvedDaysAgo: 9 }],
    [api, 'Orders export times out for large accounts', 'open', 'medium', priya, sam, 9, { dueDate: daysAgo(2) }],
    [api, 'Log noise from health checks in production', 'closed', 'low', sam, sam, 20, { resolvedDaysAgo: 18 }],
    [web, 'Cart badge does not update after removing item', 'open', 'medium', sam, priya, 3, { tags: ['cart'] }],
    [web, 'Login form allows double submit', 'in_progress', 'medium', sam, sam, 5, {}],
    [web, 'Dark mode contrast fails WCAG on buttons', 'open', 'low', null, priya, 7, { tags: ['a11y'] }],
    [web, 'Product images 404 on Safari', 'resolved', 'high', priya, sam, 8, { resolvedDaysAgo: 7 }],
  ];

  const counters = new Map();
  const tickets = [];
  for (const [project, title, status, priority, assignee, reporter, created, extra] of rows) {
    const number = (counters.get(String(project._id)) || 0) + 1;
    counters.set(String(project._id), number);
    const { resolvedDaysAgo, ...fields } = extra;
    tickets.push({
      project: project._id,
      number,
      title,
      description: `Seeded demo ticket.\n\nSteps to reproduce, impact and notes would go here.`,
      status,
      priority,
      assignee: assignee?._id || null,
      reporter: reporter._id,
      createdAt: daysAgo(created),
      resolvedAt: resolvedDaysAgo !== undefined ? daysAgo(resolvedDaysAgo) : null,
      activity: [{ actor: reporter._id, field: 'created', to: 'open', at: daysAgo(created) }],
      ...fields,
    });
  }

  // Ticket.create runs the pre-validate hook that sets priorityRank.
  const created = await Ticket.create(tickets);
  await Promise.all(
    [...counters].map(([projectId, count]) => Project.updateOne({ _id: projectId }, { ticketCounter: count }))
  );

  await Comment.create([
    { ticket: created[0]._id, author: priya._id, body: 'Reproduced with k6 at 200 rps. Connection pool is exhausted.' },
    { ticket: created[0]._id, author: sam._id, body: 'Bumping pool size to 50 as a stopgap; proper fix in progress.' },
    { ticket: created[3]._id, author: priya._id, body: 'Blocked on the email provider raising our sending quota.' },
  ]);

  // eslint-disable-next-line no-console
  console.log(`Seeded ${await User.countDocuments()} users, ${await Project.countDocuments()} projects, ${created.length} tickets.`);
  // eslint-disable-next-line no-console
  console.log('Log in as admin@triagehub.dev / password123');
}

seed()
  .catch((err) => {
    // eslint-disable-next-line no-console
    console.error('Seed failed:', err);
    process.exitCode = 1;
  })
  .finally(() => disconnectDatabase());
