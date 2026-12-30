// First demo login on a fresh database creates the labelled sample data.
process.env.JWT_SECRET = 'test-secret';
process.env.NODE_ENV = 'test';

const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../src/app');
const User = require('../src/models/User');
const Project = require('../src/models/Project');
const Bug = require('../src/models/Bug');

let mongo;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

describe('demo login auto-seed', () => {
  test('first demo login seeds sample data and returns a token', async () => {
    const res = await request(app).post('/api/auth/demo').send({ role: 'admin' });

    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.email).toBe('admin@bugboard.demo');
    expect(await User.countDocuments({ isDemo: true })).toBe(3);
    expect(await Project.countDocuments()).toBe(2);
    expect(await Bug.countDocuments()).toBe(12);
  });

  test('later demo logins reuse data instead of reseeding', async () => {
    const firstBug = await Bug.findOne().sort({ bugKey: 1 });
    const res = await request(app).post('/api/auth/demo').send({ role: 'tester' });

    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('tester@bugboard.demo');
    expect(await User.countDocuments({ isDemo: true })).toBe(3);
    expect(await Project.countDocuments()).toBe(2);
    expect(await Bug.countDocuments()).toBe(12);
    expect(String((await Bug.findOne().sort({ bugKey: 1 }))._id)).toBe(String(firstBug._id));
  });
});
