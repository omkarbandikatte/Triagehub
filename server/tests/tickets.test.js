'use strict';

const { app, request, registerUser, createProject, createTicket } = require('./helpers');
const Ticket = require('../src/models/Ticket');
const Comment = require('../src/models/Comment');

describe('tickets', () => {
  let admin;
  let alice; // project owner
  let bob; // project member
  let eve; // outsider
  let project;

  beforeEach(async () => {
    admin = await registerUser({ name: 'Admin' });
    alice = await registerUser({ name: 'Alice' });
    bob = await registerUser({ name: 'Bob' });
    eve = await registerUser({ name: 'Eve' });
    project = await createProject(alice, { key: 'API', members: [bob.user._id] });
  });

  describe('create', () => {
    it('creates a ticket with sequential numbers and a readable reference', async () => {
      const t1 = await createTicket(bob, project._id);
      const t2 = await createTicket(bob, project._id, { title: 'Second ticket here' });
      expect(t1.number).toBe(1);
      expect(t2.number).toBe(2);
      expect(t1.reference).toBe('API-1');
      expect(t1.status).toBe('open');
      expect(t1.priority).toBe('medium');
      expect(t1.reporter._id).toBe(bob.user._id);
      expect(t1.activity[0].field).toBe('created');
    });

    it('never hands out duplicate numbers under concurrent creates', async () => {
      await Promise.all(
        Array.from({ length: 10 }, (_, i) => createTicket(bob, project._id, { title: `Concurrent ticket ${i}` }))
      );
      const numbers = (await Ticket.find({ project: project._id })).map((t) => t.number).sort((a, b) => a - b);
      expect(numbers).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    });

    it('validates input', async () => {
      const res = await request(app)
        .post('/api/tickets')
        .set(bob.auth)
        .send({ project: project._id, title: 'abc', priority: 'urgent' });
      expect(res.status).toBe(400);
      const fields = res.body.error.details.map((d) => d.field);
      expect(fields).toEqual(expect.arrayContaining(['body.title', 'body.priority']));
    });

    it('rejects outsiders and non-member assignees', async () => {
      const outsider = await request(app)
        .post('/api/tickets')
        .set(eve.auth)
        .send({ project: project._id, title: 'Sneaky ticket' });
      expect(outsider.status).toBe(404);

      const badAssignee = await request(app)
        .post('/api/tickets')
        .set(bob.auth)
        .send({ project: project._id, title: 'Assign to Eve', assignee: eve.user._id });
      expect(badAssignee.status).toBe(400);
    });

    it('refuses tickets on archived projects', async () => {
      await request(app).patch(`/api/projects/${project._id}`).set(alice.auth).send({ archived: true });
      const res = await request(app)
        .post('/api/tickets')
        .set(bob.auth)
        .send({ project: project._id, title: 'Too late now' });
      expect(res.status).toBe(400);
    });
  });

  describe('status workflow', () => {
    it('follows allowed transitions, logs them, and tracks resolvedAt', async () => {
      const t = await createTicket(bob, project._id);
      expect(t.allowedTransitions).toEqual(['in_progress', 'blocked', 'closed']);

      const started = await request(app).patch(`/api/tickets/${t._id}`).set(bob.auth).send({ status: 'in_progress' });
      expect(started.status).toBe(200);

      const resolved = await request(app).patch(`/api/tickets/${t._id}`).set(bob.auth).send({ status: 'resolved' });
      expect(resolved.body.data.resolvedAt).not.toBeNull();

      const reopened = await request(app).patch(`/api/tickets/${t._id}`).set(bob.auth).send({ status: 'in_progress' });
      expect(reopened.body.data.resolvedAt).toBeNull();

      const statusLog = reopened.body.data.activity.filter((a) => a.field === 'status');
      expect(statusLog.map((a) => `${a.from}->${a.to}`)).toEqual([
        'open->in_progress',
        'in_progress->resolved',
        'resolved->in_progress',
      ]);
      expect(statusLog[0].actor.name).toBe('Bob');
    });

    it('rejects an illegal transition and leaves the ticket unchanged', async () => {
      const t = await createTicket(bob, project._id);
      const res = await request(app).patch(`/api/tickets/${t._id}`).set(bob.auth).send({ status: 'resolved' });
      expect(res.status).toBe(400);
      expect(res.body.error.message).toMatch(/Cannot move a ticket from 'open' to 'resolved'/);
      expect((await Ticket.findById(t._id)).status).toBe('open');
    });

    // Holds every ticket save until `n` requests have reached it, so concurrent
    // PATCHes have all read the ticket before any of them writes. This makes
    // the race happen on every run rather than by chance.
    function holdSavesUntil(n) {
      const originalSave = Ticket.prototype.save;
      let arrived = 0;
      let release;
      const gate = new Promise((resolve) => {
        release = resolve;
      });
      return jest.spyOn(Ticket.prototype, 'save').mockImplementation(async function heldSave(...args) {
        arrived += 1;
        if (arrived >= n) release();
        await gate;
        return originalSave.apply(this, args);
      });
    }

    it('rejects the losing side of two simultaneous conflicting status changes with 409', async () => {
      const t = await createTicket(bob, project._id);
      await request(app).patch(`/api/tickets/${t._id}`).set(bob.auth).send({ status: 'in_progress' });

      const spy = holdSavesUntil(2);
      let responses;
      try {
        responses = await Promise.all([
          request(app).patch(`/api/tickets/${t._id}`).set(bob.auth).send({ status: 'resolved' }),
          request(app).patch(`/api/tickets/${t._id}`).set(alice.auth).send({ status: 'closed' }),
        ]);
      } finally {
        spy.mockRestore();
      }

      expect(responses.map((r) => r.status).sort()).toEqual([200, 409]);
      const winner = responses.find((r) => r.status === 200);
      const loser = responses.find((r) => r.status === 409);
      expect(loser.body.error.message).toMatch(/status was changed by someone else/);

      const stored = await Ticket.findById(t._id);
      expect(stored.status).toBe(winner.body.data.status);
      expect(['resolved', 'closed']).toContain(stored.status);
      if (stored.status === 'resolved') expect(stored.resolvedAt).not.toBeNull();
      else expect(stored.resolvedAt).toBeNull();

      const statusLog = stored.activity.filter((a) => a.field === 'status');
      expect(statusLog.map((a) => `${a.from}->${a.to}`)).toEqual([
        'open->in_progress',
        `in_progress->${stored.status}`,
      ]);
    });

    it('does not guard simultaneous updates that leave status alone', async () => {
      const t = await createTicket(bob, project._id);

      const spy = holdSavesUntil(2);
      let responses;
      try {
        responses = await Promise.all([
          request(app).patch(`/api/tickets/${t._id}`).set(bob.auth).send({ priority: 'high' }),
          request(app).patch(`/api/tickets/${t._id}`).set(alice.auth).send({ priority: 'critical' }),
        ]);
      } finally {
        spy.mockRestore();
      }

      expect(responses.map((r) => r.status)).toEqual([200, 200]);
    });
  });

  describe('update', () => {
    it('updates fields, logs changes, and keeps priority rank in sync', async () => {
      const t = await createTicket(bob, project._id);
      const res = await request(app)
        .patch(`/api/tickets/${t._id}`)
        .set(bob.auth)
        .send({ priority: 'critical', assignee: alice.user._id });
      expect(res.status).toBe(200);
      expect(res.body.data.assignee.name).toBe('Alice');
      expect((await Ticket.findById(t._id)).priorityRank).toBe(4);
      const fields = res.body.data.activity.map((a) => a.field);
      expect(fields).toEqual(expect.arrayContaining(['priority', 'assignee']));
    });

    it('does not log a change when the value is the same', async () => {
      const t = await createTicket(bob, project._id);
      const res = await request(app).patch(`/api/tickets/${t._id}`).set(bob.auth).send({ priority: 'medium' });
      expect(res.body.data.activity).toHaveLength(1); // only "created"
    });

    it('unassigns with null and rejects an empty update', async () => {
      const t = await createTicket(bob, project._id, { assignee: bob.user._id });
      const res = await request(app).patch(`/api/tickets/${t._id}`).set(bob.auth).send({ assignee: null });
      expect(res.body.data.assignee).toBeNull();

      const empty = await request(app).patch(`/api/tickets/${t._id}`).set(bob.auth).send({});
      expect(empty.status).toBe(400);
    });

    it('returns 400 for a malformed id and 404 for a missing one', async () => {
      expect((await request(app).get('/api/tickets/123').set(bob.auth)).status).toBe(400);
      expect((await request(app).get('/api/tickets/0123456789abcdef01234567').set(bob.auth)).status).toBe(404);
    });

    it('hides tickets from outsiders', async () => {
      const t = await createTicket(bob, project._id);
      expect((await request(app).get(`/api/tickets/${t._id}`).set(eve.auth)).status).toBe(404);
      expect((await request(app).patch(`/api/tickets/${t._id}`).set(eve.auth).send({ priority: 'low' })).status).toBe(404);
    });
  });

  describe('list', () => {
    beforeEach(async () => {
      await createTicket(bob, project._id, { title: 'Low priority bug', priority: 'low' });
      await createTicket(bob, project._id, { title: 'Critical outage now', priority: 'critical', assignee: bob.user._id });
      await createTicket(bob, project._id, { title: 'High priority thing', priority: 'high' });
      const other = await createProject(eve, { key: 'EVE', name: 'Eve project' });
      await createTicket(eve, other._id, { title: 'Eve private ticket' });
    });

    it('only shows tickets from accessible projects', async () => {
      const bobs = await request(app).get('/api/tickets').set(bob.auth);
      expect(bobs.body.pagination.total).toBe(3);
      const admins = await request(app).get('/api/tickets').set(admin.auth);
      expect(admins.body.pagination.total).toBe(4);
    });

    it('sorts by real priority, not alphabetically', async () => {
      const res = await request(app).get('/api/tickets?sort=priority').set(bob.auth);
      expect(res.body.data.map((t) => t.priority)).toEqual(['critical', 'high', 'low']);
    });

    it('filters by multiple priorities, assignee and search', async () => {
      const multi = await request(app).get('/api/tickets?priority=low&priority=high').set(bob.auth);
      expect(multi.body.data).toHaveLength(2);

      const mine = await request(app).get('/api/tickets?assignee=me').set(bob.auth);
      expect(mine.body.data.map((t) => t.title)).toEqual(['Critical outage now']);

      const unassigned = await request(app).get('/api/tickets?assignee=unassigned').set(bob.auth);
      expect(unassigned.body.data).toHaveLength(2);

      const search = await request(app).get('/api/tickets?search=OUTAGE').set(bob.auth);
      expect(search.body.data).toHaveLength(1);
    });

    it('finds a ticket by its reference', async () => {
      const res = await request(app).get('/api/tickets?search=api-2').set(bob.auth);
      expect(res.body.data.map((t) => t.reference)).toEqual(['API-2']);
    });

    it('treats regex characters in search literally', async () => {
      const res = await request(app).get('/api/tickets?search=.*').set(bob.auth);
      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(0);
    });

    it('paginates and rejects bad query params', async () => {
      const page = await request(app).get('/api/tickets?limit=2&page=2').set(bob.auth);
      expect(page.body.data).toHaveLength(1);
      expect(page.body.pagination).toEqual({ page: 2, limit: 2, total: 3, pages: 2 });

      const bad = await request(app).get('/api/tickets?status=nope&limit=1000').set(bob.auth);
      expect(bad.status).toBe(400);
    });

    it('rejects filtering by a project the user cannot see', async () => {
      const eveProject = (await request(app).get('/api/projects').set(eve.auth)).body.data[0];
      const res = await request(app).get(`/api/tickets?project=${eveProject._id}`).set(bob.auth);
      expect(res.status).toBe(404);
    });
  });

  describe('delete', () => {
    it('lets reporter/owner/admin delete, and removes comments too', async () => {
      const t = await createTicket(bob, project._id);
      await request(app).post(`/api/tickets/${t._id}/comments`).set(alice.auth).send({ body: 'Looking into it' });

      const t2 = await createTicket(alice, project._id, { title: 'Owned by Alice' });
      const forbidden = await request(app).delete(`/api/tickets/${t2._id}`).set(bob.auth);
      expect(forbidden.status).toBe(403);

      const ok = await request(app).delete(`/api/tickets/${t._id}`).set(bob.auth);
      expect(ok.status).toBe(204);
      expect(await Ticket.findById(t._id)).toBeNull();
      expect(await Comment.countDocuments({ ticket: t._id })).toBe(0);
    });
  });

  describe('comments', () => {
    it('adds, lists, and restricts deletion to the author or an admin', async () => {
      const t = await createTicket(bob, project._id);

      const empty = await request(app).post(`/api/tickets/${t._id}/comments`).set(bob.auth).send({ body: '   ' });
      expect(empty.status).toBe(400);

      const created = await request(app).post(`/api/tickets/${t._id}/comments`).set(bob.auth).send({ body: 'Repro steps attached' });
      expect(created.status).toBe(201);
      expect(created.body.data.author.name).toBe('Bob');

      const list = await request(app).get(`/api/tickets/${t._id}/comments`).set(alice.auth);
      expect(list.body.data).toHaveLength(1);

      const outsider = await request(app).get(`/api/tickets/${t._id}/comments`).set(eve.auth);
      expect(outsider.status).toBe(404);

      const notAuthor = await request(app).delete(`/api/comments/${created.body.data._id}`).set(alice.auth);
      expect(notAuthor.status).toBe(403);

      const byAdmin = await request(app).delete(`/api/comments/${created.body.data._id}`).set(admin.auth);
      expect(byAdmin.status).toBe(204);
    });
  });
});
