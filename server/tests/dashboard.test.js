'use strict';

const { app, request, registerUser, createProject, createTicket } = require('./helpers');
const Ticket = require('../src/models/Ticket');

describe('dashboard', () => {
  it('summarises only tickets the user can see', async () => {
    await registerUser(); // admin
    const alice = await registerUser({ name: 'Alice' });
    const eve = await registerUser({ name: 'Eve' });
    const project = await createProject(alice, { key: 'API' });
    const eveProject = await createProject(eve, { key: 'EVE', name: 'Eve project' });

    const t1 = await createTicket(alice, project._id, { priority: 'critical', assignee: alice.user._id });
    await createTicket(alice, project._id, { title: 'Overdue ticket', dueDate: '2020-01-01' });
    const t3 = await createTicket(alice, project._id, { title: 'Will be resolved' });
    await createTicket(eve, eveProject._id, { title: 'Not visible to Alice' });

    await request(app).patch(`/api/tickets/${t3._id}`).set(alice.auth).send({ status: 'in_progress' });
    await request(app).patch(`/api/tickets/${t3._id}`).set(alice.auth).send({ status: 'resolved' });
    // Pretend it was created two hours before it was resolved.
    const resolved = await Ticket.findById(t3._id);
    await Ticket.collection.updateOne(
      { _id: resolved._id },
      { $set: { createdAt: new Date(resolved.resolvedAt.getTime() - 2 * 36e5) } }
    );

    const res = await request(app).get('/api/dashboard').set(alice.auth);
    expect(res.status).toBe(200);
    const d = res.body.data;
    expect(d.total).toBe(3);
    expect(d.active).toBe(2);
    expect(d.byStatus).toMatchObject({ open: 2, resolved: 1, in_progress: 0 });
    expect(d.activeByPriority).toMatchObject({ critical: 1, medium: 1 });
    expect(d.overdue).toBe(1);
    expect(d.assignedToMe).toBe(1);
    expect(d.meanTimeToResolveHours).toBe(2);
    expect(d.recent.length).toBe(3);
    expect(d.recent.map((t) => t._id)).toContain(t1._id);
  });

  it('can be scoped to one project and returns zeros when empty', async () => {
    const owner = await registerUser();
    const project = await createProject(owner, { key: 'EMP', name: 'Empty' });
    const res = await request(app).get(`/api/dashboard?project=${project._id}`).set(owner.auth);
    expect(res.body.data.total).toBe(0);
    expect(res.body.data.meanTimeToResolveHours).toBeNull();
    expect(res.body.data.byStatus.open).toBe(0);
  });
});
