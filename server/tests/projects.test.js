'use strict';

const { app, request, registerUser, createProject } = require('./helpers');

describe('projects', () => {
  let admin;
  let alice;
  let bob;

  beforeEach(async () => {
    admin = await registerUser({ name: 'Admin' });
    alice = await registerUser({ name: 'Alice' });
    bob = await registerUser({ name: 'Bob' });
  });

  it('creates a project with the owner as a member and an uppercased key', async () => {
    const project = await createProject(alice, { key: 'web', name: 'Website' });
    expect(project.key).toBe('WEB');
    expect(project.owner._id).toBe(alice.user._id);
    expect(project.members.map((m) => m._id)).toContain(alice.user._id);
  });

  it('rejects an invalid or duplicate key', async () => {
    const bad = await request(app).post('/api/projects').set(alice.auth).send({ key: '1X', name: 'Bad key' });
    expect(bad.status).toBe(400);

    await createProject(alice, { key: 'DUP' });
    const dup = await request(app).post('/api/projects').set(bob.auth).send({ key: 'DUP', name: 'Another' });
    expect(dup.status).toBe(409);
  });

  it('rejects members that do not exist', async () => {
    const res = await request(app)
      .post('/api/projects')
      .set(alice.auth)
      .send({ key: 'GHO', name: 'Ghosts', members: ['0123456789abcdef01234567'] });
    expect(res.status).toBe(400);
  });

  it('only lists projects the user belongs to, but admins see all', async () => {
    await createProject(alice, { key: 'ALI', name: 'Alice only' });
    await createProject(bob, { key: 'BOB', name: 'Bob only' });

    const aliceList = await request(app).get('/api/projects').set(alice.auth);
    expect(aliceList.body.data.map((p) => p.key)).toEqual(['ALI']);

    const adminList = await request(app).get('/api/projects').set(admin.auth);
    expect(adminList.body.data.map((p) => p.key).sort()).toEqual(['ALI', 'BOB']);
  });

  it('hides other people\'s projects with 404', async () => {
    const project = await createProject(alice, { key: 'PRV', name: 'Private' });
    const res = await request(app).get(`/api/projects/${project._id}`).set(bob.auth);
    expect(res.status).toBe(404);
  });

  it('lets only the owner or an admin update a project', async () => {
    const project = await createProject(alice, { key: 'UPD', name: 'Update me', members: [bob.user._id] });

    const asMember = await request(app).patch(`/api/projects/${project._id}`).set(bob.auth).send({ name: 'Hacked' });
    expect(asMember.status).toBe(403);

    const asOwner = await request(app).patch(`/api/projects/${project._id}`).set(alice.auth).send({ name: 'Renamed' });
    expect(asOwner.status).toBe(200);
    expect(asOwner.body.data.name).toBe('Renamed');

    const asAdmin = await request(app).patch(`/api/projects/${project._id}`).set(admin.auth).send({ archived: true });
    expect(asAdmin.status).toBe(200);
    expect(asAdmin.body.data.archived).toBe(true);
  });

  it('keeps the owner as a member when members are replaced', async () => {
    const project = await createProject(alice, { key: 'MEM', name: 'Members' });
    const res = await request(app)
      .patch(`/api/projects/${project._id}`)
      .set(alice.auth)
      .send({ members: [bob.user._id] });
    expect(res.body.data.members.map((m) => m._id).sort()).toEqual([alice.user._id, bob.user._id].sort());
  });

  it('hides archived projects unless asked', async () => {
    const project = await createProject(alice, { key: 'ARC', name: 'Archived' });
    await request(app).patch(`/api/projects/${project._id}`).set(alice.auth).send({ archived: true });

    const def = await request(app).get('/api/projects').set(alice.auth);
    expect(def.body.data).toHaveLength(0);
    const all = await request(app).get('/api/projects?includeArchived=true').set(alice.auth);
    expect(all.body.data).toHaveLength(1);
  });
});
