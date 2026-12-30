// API integration tests: real Express app + Supertest against an
// in-memory MongoDB (mongodb-memory-server), so no Atlas account is needed.
process.env.JWT_SECRET = 'test-secret';
process.env.NODE_ENV = 'test';

const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../src/app');
const { seedDemoData } = require('../src/seed');

let mongo;
let admin; let developer; let tester; let outsider;
let projectId; let bugId;

async function register(name, email, role) {
  const res = await request(app).post('/api/auth/register').send({ name, email, password: 'secret123', role });
  expect(res.status).toBe(201);
  return { token: res.body.token, user: res.body.user };
}
const auth = (person) => ({ Authorization: `Bearer ${person.token}` });

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

describe('BugBoard API', () => {
  test('health check', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  test('demo login before seed returns 404 with a clear message', async () => {
    const res = await request(app).post('/api/auth/demo').send({ role: 'tester' });
    expect(res.status).toBe(404);
    expect(res.body.message).toMatch(/seed/i);
  });

  test('register + login + me', async () => {
    admin = await register('Asha Admin', 'asha@test.dev', 'admin');
    developer = await register('Dev Developer', 'dev@test.dev', 'developer');
    tester = await register('Tara Tester', 'tara@test.dev', 'tester');
    outsider = await register('Omar Outsider', 'omar@test.dev', 'tester');
    expect(developer.user.role).toBe('developer');
    expect(developer.user.isDemo).toBe(false);

    const bad = await request(app).post('/api/auth/login').send({ email: 'dev@test.dev', password: 'wrong-pass' });
    expect(bad.status).toBe(401);

    const login = await request(app).post('/api/auth/login').send({ email: 'dev@test.dev', password: 'secret123' });
    expect(login.status).toBe(200);
    expect(login.body.token).toBeTruthy();

    const me = await request(app).get('/api/auth/me').set(auth(developer));
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('dev@test.dev');

    const noToken = await request(app).get('/api/auth/me');
    expect(noToken.status).toBe(401);
  });

  test('create project and add members', async () => {
    const res = await request(app).post('/api/projects').set(auth(admin))
      .send({ name: 'Test Project', description: 'For tests', repositoryUrl: 'https://github.com/example/test' });
    expect(res.status).toBe(201);
    projectId = res.body.project.id;
    expect(res.body.project.owner.email).toBe('asha@test.dev');
    expect(res.body.project.bugCounts).toEqual({ total: 0, open: 0 });

    for (const email of ['dev@test.dev', 'tara@test.dev']) {
      const add = await request(app).post(`/api/projects/${projectId}/members`).set(auth(admin)).send({ email });
      expect(add.status).toBe(200);
    }
    const missing = await request(app).post(`/api/projects/${projectId}/members`).set(auth(admin))
      .send({ email: 'nobody@test.dev' });
    expect(missing.status).toBe(404);

    const list = await request(app).get('/api/projects').set(auth(developer));
    expect(list.body.projects).toHaveLength(1);
    expect(list.body.projects[0].members).toHaveLength(3);
  });

  test('create bug gets sequential bugKey BUG-101', async () => {
    const res = await request(app).post('/api/bugs').set(auth(tester)).send({
      projectId,
      title: 'Checkout button crashes on submit',
      description: 'Clicking checkout crashes the page',
      severity: 'critical',
      priority: 'urgent',
      assigneeId: developer.user.id,
      labels: ['checkout'],
      dueDate: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(), // overdue
      codeContext: { affectedFile: 'src/checkout.js', branch: 'main', errorLog: 'TypeError' },
    });
    expect(res.status).toBe(201);
    bugId = res.body.bug.id;
    expect(res.body.bug.bugKey).toBe('BUG-101');
    expect(res.body.bug.status).toBe('open');
    expect(res.body.bug.isOverdue).toBe(true);
    expect(res.body.bug.assignee.id).toBe(developer.user.id);
    expect(res.body.bug.project.name).toBe('Test Project');
  });

  test('duplicate warning 409, then confirmDuplicate succeeds', async () => {
    const dup = await request(app).post('/api/bugs').set(auth(tester)).send({
      projectId, title: 'Checkout button crash when submitting', severity: 'high',
    });
    expect(dup.status).toBe(409);
    expect(dup.body.code).toBe('DUPLICATE_WARNING');
    expect(dup.body.duplicates[0].bugKey).toBe('BUG-101');

    const confirmed = await request(app).post('/api/bugs').set(auth(tester)).send({
      projectId, title: 'Checkout button crash when submitting', severity: 'high', confirmDuplicate: true,
    });
    expect(confirmed.status).toBe(201);
    expect(confirmed.body.bug.bugKey).toBe('BUG-102');
  });

  test('invalid transition open -> verified is 400', async () => {
    const res = await request(app).patch(`/api/bugs/${bugId}/status`).set(auth(tester)).send({ status: 'verified' });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/cannot move/i);
  });

  test('resolve without fix proof is 400, with proof succeeds', async () => {
    const start = await request(app).patch(`/api/bugs/${bugId}/status`).set(auth(developer)).send({ status: 'in_progress' });
    expect(start.status).toBe(200);

    const noProof = await request(app).patch(`/api/bugs/${bugId}/status`).set(auth(developer)).send({ status: 'resolved' });
    expect(noProof.status).toBe(400);
    expect(noProof.body.message).toMatch(/fix proof/i);

    const resolved = await request(app).patch(`/api/bugs/${bugId}/status`).set(auth(developer)).send({
      status: 'resolved',
      fixSummary: 'Added null check before submit',
      fixCommitUrl: 'https://github.com/example/test/commit/abc123',
    });
    expect(resolved.status).toBe(200);
    expect(resolved.body.bug.status).toBe('resolved');
    expect(resolved.body.bug.resolvedBy.id).toBe(developer.user.id);
    expect(resolved.body.bug.resolvedAt).toBeTruthy();
  });

  test('developer cannot verify own bug (403), tester can verify', async () => {
    const ownVerify = await request(app).patch(`/api/bugs/${bugId}/status`).set(auth(developer)).send({ status: 'verified' });
    expect(ownVerify.status).toBe(403);

    const verified = await request(app).patch(`/api/bugs/${bugId}/status`).set(auth(tester)).send({ status: 'verified' });
    expect(verified.status).toBe(200);
    expect(verified.body.bug.status).toBe('verified');
    expect(verified.body.bug.isOverdue).toBe(false); // verified = closed, never overdue
  });

  test('comments and activity are recorded', async () => {
    const comment = await request(app).post(`/api/bugs/${bugId}/comments`).set(auth(tester))
      .send({ text: 'Verified on staging, works now.' });
    expect(comment.status).toBe(201);
    expect(comment.body.comment.author.name).toBe('Tara Tester');

    const detail = await request(app).get(`/api/bugs/${bugId}`).set(auth(developer));
    expect(detail.status).toBe(200);
    expect(detail.body.comments).toHaveLength(1);
    const actions = detail.body.activity.map((a) => a.action);
    expect(actions).toContain('bug_created');
    expect(actions).toContain('status_changed');
    expect(actions).toContain('comment_added');
  });

  test('search and filters work', async () => {
    const search = await request(app).get('/api/bugs?search=checkout').set(auth(tester));
    expect(search.body.total).toBe(2);

    const byStatus = await request(app).get('/api/bugs?status=verified').set(auth(tester));
    expect(byStatus.body.total).toBe(1);
    expect(byStatus.body.bugs[0].bugKey).toBe('BUG-101');

    const mine = await request(app).get('/api/bugs?mine=true').set(auth(developer));
    expect(mine.body.bugs.every((b) => b.assignee && b.assignee.id === developer.user.id)).toBe(true);

    const paged = await request(app).get('/api/bugs?page=1&limit=1').set(auth(tester));
    expect(paged.body.bugs).toHaveLength(1);
    expect(paged.body.pages).toBe(2);
  });

  test('dashboard returns the expected shape and numbers', async () => {
    const res = await request(app).get('/api/dashboard').set(auth(developer));
    expect(res.status).toBe(200);
    expect(res.body.kpis).toEqual(expect.objectContaining({
      openCritical: expect.any(Number),
      inProgress: expect.any(Number),
      resolvedThisWeek: 1,
      overdue: expect.any(Number),
    }));
    expect(res.body.severityBreakdown.critical).toBe(1);
    expect(res.body.statusBreakdown.verified).toBe(1);
    expect(Array.isArray(res.body.recentActivity)).toBe(true);
    expect(Array.isArray(res.body.myBugs)).toBe(true);
    expect(typeof res.body.avgResolutionHours).toBe('number');
  });

  test('non-member cannot access project or its bugs', async () => {
    const bug = await request(app).get(`/api/bugs/${bugId}`).set(auth(outsider));
    expect([403, 404]).toContain(bug.status);

    const project = await request(app).get(`/api/projects/${projectId}`).set(auth(outsider));
    expect([403, 404]).toContain(project.status);

    const list = await request(app).get('/api/bugs').set(auth(outsider));
    expect(list.body.total).toBe(0);

    const users = await request(app).get('/api/users').set(auth(tester));
    expect(users.body.users.length).toBeGreaterThanOrEqual(4);
  });

  test('edit bug, reassign, member rules, delete project cascade', async () => {
    // Second project to exercise edit/delete without disturbing earlier data.
    const created = await request(app).post('/api/projects').set(auth(admin)).send({ name: 'Throwaway' });
    const throwawayId = created.body.project.id;
    await request(app).post(`/api/projects/${throwawayId}/members`).set(auth(admin)).send({ email: 'dev@test.dev' });

    const bugRes = await request(app).post('/api/bugs').set(auth(admin))
      .send({ projectId: throwawayId, title: 'Temporary glitch in settings page' });
    const tempBugId = bugRes.body.bug.id;

    const edited = await request(app).put(`/api/bugs/${tempBugId}`).set(auth(admin))
      .send({ severity: 'high', assigneeId: developer.user.id });
    expect(edited.status).toBe(200);
    expect(edited.body.bug.severity).toBe('high');
    expect(edited.body.bug.assignee.id).toBe(developer.user.id);

    const detail = await request(app).get(`/api/bugs/${tempBugId}`).set(auth(admin));
    expect(detail.body.activity.map((a) => a.action)).toContain('assigned');

    // Owner cannot be removed; a normal member can.
    const removeOwner = await request(app)
      .delete(`/api/projects/${throwawayId}/members/${admin.user.id}`).set(auth(admin));
    expect(removeOwner.status).toBe(400);
    const removeDev = await request(app)
      .delete(`/api/projects/${throwawayId}/members/${developer.user.id}`).set(auth(admin));
    expect(removeDev.status).toBe(200);

    const deleted = await request(app).delete(`/api/projects/${throwawayId}`).set(auth(admin));
    expect(deleted.status).toBe(200);
    const gone = await request(app).get(`/api/bugs/${tempBugId}`).set(auth(admin));
    expect(gone.status).toBe(404);
  });

  test('demo login works after seed and sees sample data', async () => {
    await seedDemoData();
    const res = await request(app).post('/api/auth/demo').send({ role: 'developer' });
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('developer@bugboard.demo');
    expect(res.body.user.isDemo).toBe(true);

    const projects = await request(app).get('/api/projects')
      .set({ Authorization: `Bearer ${res.body.token}` });
    expect(projects.body.projects).toHaveLength(2);
    const totalBugs = projects.body.projects.reduce((sum, p) => sum + p.bugCounts.total, 0);
    expect(totalBugs).toBe(12);

    // Seeding again is idempotent: still 2 projects / 12 bugs.
    await seedDemoData();
    const again = await request(app).get('/api/projects')
      .set({ Authorization: `Bearer ${res.body.token}` });
    // Old token's user was recreated, so log in fresh for the count check.
    const fresh = await request(app).post('/api/auth/demo').send({ role: 'developer' });
    const freshProjects = await request(app).get('/api/projects')
      .set({ Authorization: `Bearer ${fresh.body.token}` });
    expect(freshProjects.body.projects).toHaveLength(2);
    expect(again.status).toBe(401);
  });
});
