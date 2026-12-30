// Tests for the one-time protected production seed endpoint.
process.env.JWT_SECRET = 'test-secret';
process.env.NODE_ENV = 'test';
delete process.env.SEED_SECRET;

const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../src/app');

let mongo;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
});

afterAll(async () => {
  delete process.env.SEED_SECRET;
  await mongoose.disconnect();
  await mongo.stop();
});

describe('protected seed endpoint', () => {
  test('is disabled when SEED_SECRET is not set', async () => {
    const res = await request(app).post('/api/admin/seed');
    expect(res.status).toBe(404);
  });

  test('rejects a wrong seed secret', async () => {
    process.env.SEED_SECRET = 'correct-test-seed-secret';
    const res = await request(app)
      .post('/api/admin/seed')
      .set('x-seed-secret', 'wrong-test-seed-secret');
    expect(res.status).toBe(403);
  });

  test('seeds demo users, projects and bugs with the correct secret', async () => {
    process.env.SEED_SECRET = 'correct-test-seed-secret';
    const res = await request(app)
      .post('/api/admin/seed')
      .set('x-seed-secret', 'correct-test-seed-secret');

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      message: 'Seed complete.',
      demoUsers: 3,
      sampleProjects: 2,
      sampleBugs: 12,
    });

    const demo = await request(app).post('/api/auth/demo').send({ role: 'admin' });
    expect(demo.status).toBe(200);
    expect(demo.body.user.email).toBe('admin@bugboard.demo');
  });
});
