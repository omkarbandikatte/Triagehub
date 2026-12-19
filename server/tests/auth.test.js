'use strict';

const { app, request, registerUser } = require('./helpers');
const User = require('../src/models/User');

describe('auth', () => {
  it('makes the first user an admin and later users members', async () => {
    const first = await registerUser();
    const second = await registerUser();
    expect(first.user.role).toBe('admin');
    expect(second.user.role).toBe('member');
  });

  it('ignores a role sent by the client', async () => {
    await registerUser(); // first user = admin
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Mallory', email: 'm@example.com', password: 'password123', role: 'admin' });
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('member');
  });

  it('stores a hash, never the plain password, and never returns it', async () => {
    const { user } = await registerUser({ email: 'hash@example.com' });
    expect(user.password).toBeUndefined();
    const stored = await User.findById(user._id).select('+password');
    expect(stored.password).not.toBe('password123');
    expect(stored.password).toMatch(/^\$2[aby]\$/);
  });

  it('rejects weak passwords and bad emails with field details', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'A', email: 'nope', password: 'short' });
    expect(res.status).toBe(400);
    const fields = res.body.error.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['body.name', 'body.email', 'body.password']));
  });

  it('rejects duplicate emails with 409', async () => {
    await registerUser({ email: 'dup@example.com' });
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Dup', email: 'DUP@example.com', password: 'password123' });
    expect(res.status).toBe(409);
  });

  it('logs in with correct credentials', async () => {
    await registerUser({ email: 'login@example.com' });
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'login@example.com', password: 'password123' });
    expect(res.status).toBe(200);
    expect(res.body.data.token).toEqual(expect.any(String));
  });

  it('gives the same error for wrong password and unknown email', async () => {
    await registerUser({ email: 'real@example.com' });
    const wrongPw = await request(app).post('/api/auth/login').send({ email: 'real@example.com', password: 'wrong1234' });
    const noUser = await request(app).post('/api/auth/login').send({ email: 'ghost@example.com', password: 'wrong1234' });
    expect(wrongPw.status).toBe(401);
    expect(noUser.status).toBe(401);
    expect(wrongPw.body.error.message).toBe(noUser.body.error.message);
  });

  it('protects routes and returns the current user from /me', async () => {
    const noToken = await request(app).get('/api/auth/me');
    expect(noToken.status).toBe(401);

    const badToken = await request(app).get('/api/auth/me').set('Authorization', 'Bearer garbage');
    expect(badToken.status).toBe(401);

    const u = await registerUser({ email: 'me@example.com' });
    const res = await request(app).get('/api/auth/me').set(u.auth);
    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe('me@example.com');
  });

  it('rejects a token whose user was deleted', async () => {
    const u = await registerUser();
    await User.deleteOne({ _id: u.user._id });
    const res = await request(app).get('/api/auth/me').set(u.auth);
    expect(res.status).toBe(401);
  });
});

describe('general error handling', () => {
  it('returns JSON 404 for unknown routes when signed in', async () => {
    const u = await registerUser();
    const res = await request(app).get('/api/does-not-exist').set(u.auth);
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  it('answers 401 for unknown /api routes when signed out, so routes cannot be probed', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(401);
  });

  it('returns JSON 404 outside /api', async () => {
    const res = await request(app).get('/nope');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  it('returns 400 for malformed JSON', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email":');
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/not valid JSON/);
  });
});
