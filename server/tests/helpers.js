'use strict';

const request = require('supertest');
const createApp = require('../src/app');

const app = createApp();
let counter = 0;

/** Registers a user through the API and returns { user, token, auth }. */
async function registerUser(overrides = {}) {
  counter += 1;
  const body = {
    name: `User ${counter}`,
    email: `user${counter}@example.com`,
    password: 'password123',
    ...overrides,
  };
  const res = await request(app).post('/api/auth/register').send(body);
  if (res.status !== 201) throw new Error(`register failed: ${JSON.stringify(res.body)}`);
  const { user, token } = res.body.data;
  return { user, token, auth: { Authorization: `Bearer ${token}` } };
}

async function createProject(owner, overrides = {}) {
  const res = await request(app)
    .post('/api/projects')
    .set(owner.auth)
    .send({ key: 'API', name: 'Public API', ...overrides });
  if (res.status !== 201) throw new Error(`createProject failed: ${JSON.stringify(res.body)}`);
  return res.body.data;
}

async function createTicket(user, projectId, overrides = {}) {
  const res = await request(app)
    .post('/api/tickets')
    .set(user.auth)
    .send({ project: projectId, title: 'Login page returns 500', ...overrides });
  if (res.status !== 201) throw new Error(`createTicket failed: ${JSON.stringify(res.body)}`);
  return res.body.data;
}

module.exports = { app, request, registerUser, createProject, createTicket };
