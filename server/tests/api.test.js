const { test, describe, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

// Guarantee tests never touch Atlas or any external database
delete process.env.MONGODB_URI;
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'apiguardian-test-secret';

const app = require('../src/app');
const User = require('../src/models/User');
const Project = require('../src/models/Project');
const Endpoint = require('../src/models/Endpoint');
const Consumer = require('../src/models/Consumer');
const Check = require('../src/models/Check');

let mongoServer;

before(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

after(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Project.deleteMany({}),
    Endpoint.deleteMany({}),
    Consumer.deleteMany({}),
    Check.deleteMany({}),
  ]);
});

async function registerUser(name, email, password = 'password123') {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name, email, password });
  assert.strictEqual(res.status, 201);
  return { token: res.body.token, user: res.body.user };
}

async function seedProjectFlow(token, baselineResponse = { user: { name: 'Ada', email: 'a@example.com' } }) {
  const projectRes = await request(app)
    .post('/api/projects')
    .set('Authorization', `Bearer ${token}`)
    .send({ name: 'Storefront API', description: 'Main web API' });
  assert.strictEqual(projectRes.status, 201);
  const project = projectRes.body.project;

  const endpointRes = await request(app)
    .post(`/api/projects/${project._id}/endpoints`)
    .set('Authorization', `Bearer ${token}`)
    .send({
      method: 'GET',
      path: '/api/profile',
      description: 'Fetch user profile',
      baselineResponse,
    });
  assert.strictEqual(endpointRes.status, 201);
  const endpoint = endpointRes.body.endpoint;

  const consumerRes = await request(app)
    .post(`/api/endpoints/${endpoint._id}/consumers`)
    .set('Authorization', `Bearer ${token}`)
    .send({
      name: 'Profile Screen',
      type: 'screen',
      usedFields: ['user.email'],
    });
  assert.strictEqual(consumerRes.status, 201);
  const consumer = consumerRes.body.consumer;

  return { project, endpoint, consumer };
}

describe('Auth API', () => {
  test('registers, logs in, reads /me, and rejects invalid credentials', async () => {
    const registerRes = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Alice', email: 'alice@example.com', password: 'secretpassword' });

    assert.strictEqual(registerRes.status, 201);
    assert.ok(registerRes.body.token);
    assert.strictEqual(registerRes.body.user.email, 'alice@example.com');
    assert.strictEqual(registerRes.body.user.passwordHash, undefined);

    const dupRes = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Alice Again', email: 'alice@example.com', password: 'secretpassword' });
    assert.strictEqual(dupRes.status, 409);

    const badPassRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'alice@example.com', password: 'wrong' });
    assert.strictEqual(badPassRes.status, 401);

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'alice@example.com', password: 'secretpassword' });
    assert.strictEqual(loginRes.status, 200);
    assert.ok(loginRes.body.token);

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${loginRes.body.token}`);
    assert.strictEqual(meRes.status, 200);
    assert.strictEqual(meRes.body.user.email, 'alice@example.com');

    const unauthRes = await request(app).get('/api/auth/me');
    assert.strictEqual(unauthRes.status, 401);

    const logoutRes = await request(app).post('/api/auth/logout');
    assert.strictEqual(logoutRes.status, 200);
  });

  test('validates malformed registration input', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: '', email: 'not-an-email', password: '123' });

    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.errors.length, 3);
  });
});

describe('Access control between users', () => {
  test("user A cannot read, update, delete, run checks on, or approve user B's data", async () => {
    const userA = await registerUser('Alice', 'alice@example.com');
    const userB = await registerUser('Bob', 'bob@example.com');

    const { project, endpoint, consumer } = await seedProjectFlow(userB.token);

    const checkRes = await request(app)
      .post(`/api/endpoints/${endpoint._id}/checks`)
      .set('Authorization', `Bearer ${userB.token}`)
      .send({ newResponse: { user: { name: 'Ada' } } });
    assert.strictEqual(checkRes.status, 201);
    const check = checkRes.body.check;

    const authHeader = `Bearer ${userA.token}`;

    // Projects
    const listProjects = await request(app).get('/api/projects').set('Authorization', authHeader);
    assert.strictEqual(listProjects.status, 200);
    assert.strictEqual(listProjects.body.projects.length, 0);

    assert.strictEqual(
      (await request(app).get(`/api/projects/${project._id}`).set('Authorization', authHeader)).status,
      404
    );
    assert.strictEqual(
      (await request(app).put(`/api/projects/${project._id}`).set('Authorization', authHeader).send({ name: 'Hacked' })).status,
      404
    );
    assert.strictEqual(
      (await request(app).delete(`/api/projects/${project._id}`).set('Authorization', authHeader)).status,
      404
    );

    // Endpoints
    assert.strictEqual(
      (await request(app).get(`/api/projects/${project._id}/endpoints`).set('Authorization', authHeader)).status,
      404
    );
    assert.strictEqual(
      (await request(app).post(`/api/projects/${project._id}/endpoints`).set('Authorization', authHeader).send({ method: 'GET', path: '/hacked' })).status,
      404
    );
    assert.strictEqual(
      (await request(app).get(`/api/endpoints/${endpoint._id}`).set('Authorization', authHeader)).status,
      404
    );
    assert.strictEqual(
      (await request(app).put(`/api/endpoints/${endpoint._id}`).set('Authorization', authHeader).send({ path: '/hacked' })).status,
      404
    );
    assert.strictEqual(
      (await request(app).delete(`/api/endpoints/${endpoint._id}`).set('Authorization', authHeader)).status,
      404
    );

    // Consumers
    assert.strictEqual(
      (await request(app).get(`/api/endpoints/${endpoint._id}/consumers`).set('Authorization', authHeader)).status,
      404
    );
    assert.strictEqual(
      (await request(app).post(`/api/endpoints/${endpoint._id}/consumers`).set('Authorization', authHeader).send({ name: 'Evil', type: 'service', usedFields: ['user'] })).status,
      404
    );
    assert.strictEqual(
      (await request(app).put(`/api/consumers/${consumer._id}`).set('Authorization', authHeader).send({ name: 'Evil' })).status,
      404
    );
    assert.strictEqual(
      (await request(app).delete(`/api/consumers/${consumer._id}`).set('Authorization', authHeader)).status,
      404
    );

    // Checks & approve
    assert.strictEqual(
      (await request(app).get(`/api/endpoints/${endpoint._id}/checks`).set('Authorization', authHeader)).status,
      404
    );
    assert.strictEqual(
      (await request(app).post(`/api/endpoints/${endpoint._id}/checks`).set('Authorization', authHeader).send({ newResponse: {} })).status,
      404
    );
    assert.strictEqual(
      (await request(app).get(`/api/checks/${check._id}`).set('Authorization', authHeader)).status,
      404
    );
    assert.strictEqual(
      (await request(app).post(`/api/checks/${check._id}/approve`).set('Authorization', authHeader)).status,
      404
    );

    // Confirm user B's records were never modified
    const intactProject = await Project.findById(project._id);
    const intactEndpoint = await Endpoint.findById(endpoint._id);
    const intactConsumer = await Consumer.findById(consumer._id);
    const intactCheck = await Check.findById(check._id);

    assert.strictEqual(intactProject.name, 'Storefront API');
    assert.strictEqual(intactEndpoint.path, '/api/profile');
    assert.deepStrictEqual(intactEndpoint.baselineResponse, { user: { name: 'Ada', email: 'a@example.com' } });
    assert.strictEqual(intactConsumer.name, 'Profile Screen');
    assert.strictEqual(intactCheck.isApproved, false);
  });
});

describe('Checks, baseline approval, and error handling', () => {
  test('runs a check, preserves kind and breaking fields, and records affected consumers', async () => {
    const user = await registerUser('Alice', 'alice@example.com');
    const { endpoint } = await seedProjectFlow(user.token);

    // Add a second consumer with empty usedFields to verify (root) behavior too
    await request(app)
      .post(`/api/endpoints/${endpoint._id}/consumers`)
      .set('Authorization', `Bearer ${user.token}`)
      .send({ name: 'Status Widget', type: 'screen', usedFields: [] });

    // Remove parent object "user" and add "active"
    const res = await request(app)
      .post(`/api/endpoints/${endpoint._id}/checks`)
      .set('Authorization', `Bearer ${user.token}`)
      .send({ newResponse: { active: true } });

    assert.strictEqual(res.status, 201);
    const { check } = res.body;
    assert.strictEqual(check.status, 'breaking');
    assert.strictEqual(check.breakingCount, 1);
    assert.strictEqual(check.safeCount, 1);
    assert.strictEqual(check.isApproved, false);

    const removed = check.changes.find((c) => c.path === 'user');
    assert.strictEqual(removed.kind, 'removed');
    assert.strictEqual(removed.breaking, true);
    assert.deepStrictEqual(removed.affectedConsumers.map((c) => c.name), ['Profile Screen']);

    const added = check.changes.find((c) => c.path === 'active');
    assert.strictEqual(added.kind, 'added');
    assert.strictEqual(added.breaking, false);
    assert.deepStrictEqual(added.affectedConsumers, []);

    // Root type change affects EVERY consumer, including the one with empty usedFields
    const rootRes = await request(app)
      .post(`/api/endpoints/${endpoint._id}/checks`)
      .set('Authorization', `Bearer ${user.token}`)
      .send({ newResponse: [{ id: 1 }] });

    assert.strictEqual(rootRes.status, 201);
    const [rootChange] = rootRes.body.check.changes;
    assert.strictEqual(rootChange.path, '(root)');
    assert.strictEqual(rootChange.kind, 'type_changed');
    assert.strictEqual(rootChange.breaking, true);
    assert.deepStrictEqual(
      rootChange.affectedConsumers.map((c) => c.name).sort(),
      ['Profile Screen', 'Status Widget']
    );

    // History lists both checks newest first
    const historyRes = await request(app)
      .get(`/api/endpoints/${endpoint._id}/checks`)
      .set('Authorization', `Bearer ${user.token}`);
    assert.strictEqual(historyRes.status, 200);
    assert.strictEqual(historyRes.body.checks.length, 2);
  });

  test('reports safe when only fields are added', async () => {
    const user = await registerUser('Alice', 'alice@example.com');
    const { endpoint } = await seedProjectFlow(user.token);

    const res = await request(app)
      .post(`/api/endpoints/${endpoint._id}/checks`)
      .set('Authorization', `Bearer ${user.token}`)
      .send({ newResponse: { user: { name: 'Ada', email: 'a@example.com', role: 'admin' } } });

    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.check.status, 'safe');
    assert.strictEqual(res.body.check.breakingCount, 0);
    assert.strictEqual(res.body.check.safeCount, 1);
  });

  test('rejects check when endpoint has no baseline yet', async () => {
    const user = await registerUser('Alice', 'alice@example.com');
    const projectRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${user.token}`)
      .send({ name: 'No Baseline Project' });

    const endpointRes = await request(app)
      .post(`/api/projects/${projectRes.body.project._id}/endpoints`)
      .set('Authorization', `Bearer ${user.token}`)
      .send({ method: 'GET', path: '/api/items' });

    const checkRes = await request(app)
      .post(`/api/endpoints/${endpointRes.body.endpoint._id}/checks`)
      .set('Authorization', `Bearer ${user.token}`)
      .send({ newResponse: { items: [] } });

    assert.strictEqual(checkRes.status, 400);
  });

  test('rejects invalid JSON body and oversized payloads', async () => {
    const user = await registerUser('Alice', 'alice@example.com');
    const { endpoint } = await seedProjectFlow(user.token);

    const badJsonRes = await request(app)
      .post(`/api/endpoints/${endpoint._id}/checks`)
      .set('Authorization', `Bearer ${user.token}`)
      .set('Content-Type', 'application/json')
      .send('{not-valid-json');
    assert.strictEqual(badJsonRes.status, 400);

    const bigPayload = JSON.stringify({ newResponse: { blob: 'x'.repeat(1100000) } });
    const tooLargeRes = await request(app)
      .post(`/api/endpoints/${endpoint._id}/checks`)
      .set('Authorization', `Bearer ${user.token}`)
      .set('Content-Type', 'application/json')
      .send(bigPayload);
    assert.strictEqual(tooLargeRes.status, 413);
  });

  test('rejects approving an old check after a newer baseline was approved', async () => {
    const user = await registerUser('Alice', 'alice@example.com');
    const { endpoint } = await seedProjectFlow(user.token, { version: 1, name: 'v1' });

    // Create two checks against baseline version 1
    const oldCheckRes = await request(app)
      .post(`/api/endpoints/${endpoint._id}/checks`)
      .set('Authorization', `Bearer ${user.token}`)
      .send({ newResponse: { version: 2, name: 'old-check' } });
    assert.strictEqual(oldCheckRes.status, 201);

    const newCheckRes = await request(app)
      .post(`/api/endpoints/${endpoint._id}/checks`)
      .set('Authorization', `Bearer ${user.token}`)
      .send({ newResponse: { version: 3, name: 'new-check' } });
    assert.strictEqual(newCheckRes.status, 201);

    // Approve the newer check first
    const approveNewRes = await request(app)
      .post(`/api/checks/${newCheckRes.body.check._id}/approve`)
      .set('Authorization', `Bearer ${user.token}`);
    assert.strictEqual(approveNewRes.status, 200);
    assert.strictEqual(approveNewRes.body.check.isApproved, true);
    assert.deepStrictEqual(approveNewRes.body.endpoint.baselineResponse, { version: 3, name: 'new-check' });

    // Re-approving the already approved check must fail
    const reApproveRes = await request(app)
      .post(`/api/checks/${newCheckRes.body.check._id}/approve`)
      .set('Authorization', `Bearer ${user.token}`);
    assert.strictEqual(reApproveRes.status, 409);

    // Approving the old check must be rejected so it cannot overwrite the newer baseline
    const approveOldRes = await request(app)
      .post(`/api/checks/${oldCheckRes.body.check._id}/approve`)
      .set('Authorization', `Bearer ${user.token}`);
    assert.strictEqual(approveOldRes.status, 409);

    const latestEndpoint = await Endpoint.findById(endpoint._id);
    const oldCheckInDb = await Check.findById(oldCheckRes.body.check._id);
    assert.deepStrictEqual(latestEndpoint.baselineResponse, { version: 3, name: 'new-check' });
    assert.strictEqual(oldCheckInDb.isApproved, false);
  });

  test('rejects approving a check after baseline was manually updated', async () => {
    const user = await registerUser('Alice', 'alice@example.com');
    const { endpoint } = await seedProjectFlow(user.token, { version: 1 });

    const checkRes = await request(app)
      .post(`/api/endpoints/${endpoint._id}/checks`)
      .set('Authorization', `Bearer ${user.token}`)
      .send({ newResponse: { version: 2 } });
    assert.strictEqual(checkRes.status, 201);

    const updateRes = await request(app)
      .put(`/api/endpoints/${endpoint._id}`)
      .set('Authorization', `Bearer ${user.token}`)
      .send({ baselineResponse: { version: 99 } });
    assert.strictEqual(updateRes.status, 200);

    const approveOldRes = await request(app)
      .post(`/api/checks/${checkRes.body.check._id}/approve`)
      .set('Authorization', `Bearer ${user.token}`);
    assert.strictEqual(approveOldRes.status, 409);

    const latestEndpoint = await Endpoint.findById(endpoint._id);
    assert.deepStrictEqual(latestEndpoint.baselineResponse, { version: 99 });
  });

  test('allows only one approval when approving the same check twice simultaneously', async () => {
    const user = await registerUser('Alice', 'alice@example.com');
    const { endpoint } = await seedProjectFlow(user.token, { version: 1 });

    const checkRes = await request(app)
      .post(`/api/endpoints/${endpoint._id}/checks`)
      .set('Authorization', `Bearer ${user.token}`)
      .send({ newResponse: { version: 2 } });
    assert.strictEqual(checkRes.status, 201);
    const checkId = checkRes.body.check._id;

    const [res1, res2] = await Promise.all([
      request(app)
        .post(`/api/checks/${checkId}/approve`)
        .set('Authorization', `Bearer ${user.token}`),
      request(app)
        .post(`/api/checks/${checkId}/approve`)
        .set('Authorization', `Bearer ${user.token}`),
    ]);

    const statuses = [res1.status, res2.status].sort((a, b) => a - b);
    assert.deepStrictEqual(statuses, [200, 409]);

    const latestEndpoint = await Endpoint.findById(endpoint._id);
    assert.strictEqual(latestEndpoint.baselineVersion, 2);
    assert.deepStrictEqual(latestEndpoint.baselineResponse, { version: 2 });

    const checkInDb = await Check.findById(checkId);
    assert.strictEqual(checkInDb.isApproved, true);
  });

  test('allows only one approval when approving two checks from the same baseline version simultaneously', async () => {
    const user = await registerUser('Alice', 'alice@example.com');
    const { endpoint } = await seedProjectFlow(user.token, { version: 1 });

    const checkARes = await request(app)
      .post(`/api/endpoints/${endpoint._id}/checks`)
      .set('Authorization', `Bearer ${user.token}`)
      .send({ newResponse: { version: 2, branch: 'A' } });
    const checkBRes = await request(app)
      .post(`/api/endpoints/${endpoint._id}/checks`)
      .set('Authorization', `Bearer ${user.token}`)
      .send({ newResponse: { version: 2, branch: 'B' } });
    assert.strictEqual(checkARes.status, 201);
    assert.strictEqual(checkBRes.status, 201);

    const checkAId = checkARes.body.check._id;
    const checkBId = checkBRes.body.check._id;

    const [resA, resB] = await Promise.all([
      request(app)
        .post(`/api/checks/${checkAId}/approve`)
        .set('Authorization', `Bearer ${user.token}`),
      request(app)
        .post(`/api/checks/${checkBId}/approve`)
        .set('Authorization', `Bearer ${user.token}`),
    ]);

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    assert.deepStrictEqual(statuses, [200, 409]);

    const latestEndpoint = await Endpoint.findById(endpoint._id);
    assert.strictEqual(latestEndpoint.baselineVersion, 2);

    const checkAInDb = await Check.findById(checkAId);
    const checkBInDb = await Check.findById(checkBId);
    const approvedChecks = [checkAInDb, checkBInDb].filter((c) => c.isApproved);
    assert.strictEqual(approvedChecks.length, 1);

    assert.deepStrictEqual(latestEndpoint.baselineResponse, approvedChecks[0].newResponse);
  });
});

describe('Cascade deletes', () => {
  test('deleting a project removes its endpoints, consumers, and checks only', async () => {
    const user = await registerUser('Alice', 'alice@example.com');
    const target = await seedProjectFlow(user.token);
    const other = await seedProjectFlow(user.token);

    await request(app)
      .post(`/api/endpoints/${target.endpoint._id}/checks`)
      .set('Authorization', `Bearer ${user.token}`)
      .send({ newResponse: { user: { name: 'Ada' } } });

    await request(app)
      .post(`/api/endpoints/${other.endpoint._id}/checks`)
      .set('Authorization', `Bearer ${user.token}`)
      .send({ newResponse: { user: { name: 'Ada' } } });

    const deleteRes = await request(app)
      .delete(`/api/projects/${target.project._id}`)
      .set('Authorization', `Bearer ${user.token}`);
    assert.strictEqual(deleteRes.status, 200);

    // Target resources are all gone
    assert.strictEqual(await Project.countDocuments({ _id: target.project._id }), 0);
    assert.strictEqual(await Endpoint.countDocuments({ project: target.project._id }), 0);
    assert.strictEqual(await Consumer.countDocuments({ endpoint: target.endpoint._id }), 0);
    assert.strictEqual(await Check.countDocuments({ endpoint: target.endpoint._id }), 0);

    // Other project resources remain intact
    assert.strictEqual(await Project.countDocuments({ _id: other.project._id }), 1);
    assert.strictEqual(await Endpoint.countDocuments({ project: other.project._id }), 1);
    assert.strictEqual(await Consumer.countDocuments({ endpoint: other.endpoint._id }), 1);
    assert.strictEqual(await Check.countDocuments({ endpoint: other.endpoint._id }), 1);
  });
});
