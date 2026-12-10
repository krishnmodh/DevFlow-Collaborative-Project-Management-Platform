import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { createHmac } from 'node:crypto';

import { createRequireAuth } from '../src/middleware/require-auth.js';
import { createActivityService } from '../src/services/activity.service.js';
import { createActivityRouter } from '../src/routes/activity.routes.js';

const secret = 'integration-test-secret-with-more-than-32-characters';

const ids = {
  user: '11111111-1111-4111-8111-111111111111',
  inactive: '22222222-2222-4222-8222-222222222222',
  orgA: '33333333-3333-4333-8333-333333333333',
  orgB: '44444444-4444-4444-8444-444444444444',
  projectA: '55555555-5555-4555-8555-555555555555',
  projectB: '66666666-6666-4666-8666-666666666666',
};

function createDatabase() {
  const users = [
    { id: ids.user, name: 'Test User', email: 'user@test.dev', isActive: true },
    { id: ids.inactive, name: 'Inactive User', email: 'inactive@test.dev', isActive: false },
  ];

  const projects = [
    { id: ids.projectA, organizationId: ids.orgA },
    { id: ids.projectB, organizationId: ids.orgB },
  ];

  const memberships = [
    { userId: ids.user, organizationId: ids.orgA },
  ];

  const activities = [
    {
      id: 'event-3',
      projectId: ids.projectA,
      actorId: ids.user,
      action: 'TASK_CREATED',
      entityType: 'TASK',
      entityId: 'task-3',
      metadata: { taskTitle: 'Third task', privateData: 'secret' },
      createdAt: new Date('2026-12-10T12:00:00Z'),
      actor: { id: ids.user, name: 'Test User', isActive: true },
    },
    {
      id: 'event-2',
      projectId: ids.projectA,
      actorId: ids.inactive,
      action: 'TASK_STATUS_CHANGED',
      entityType: 'TASK',
      entityId: 'task-2',
      metadata: { oldStatus: 'TODO', newStatus: 'DONE', privateData: 'secret' },
      createdAt: new Date('2026-12-10T11:00:00Z'),
      actor: { id: ids.inactive, name: 'Inactive User', isActive: false },
    },
    {
      id: 'event-1',
      projectId: ids.projectA,
      actorId: ids.user,
      action: 'TASK_CREATED',
      entityType: 'TASK',
      entityId: 'task-1',
      metadata: { taskTitle: 'First task' },
      createdAt: new Date('2026-12-10T10:00:00Z'),
      actor: { id: ids.user, name: 'Test User', isActive: true },
    },
  ];

  const calls = {
    project: 0,
    findMany: 0,
    count: 0,
  };

  const db = {
    user: {
      async findUnique({ where }) {
        return users.find((user) => user.id === where.id) ?? null;
      },
    },

    project: {
      async findFirst({ where }) {
        calls.project += 1;

        const project = projects.find((item) => item.id === where.id);
        if (!project) return null;

        const requestedUser = where.organization.memberships.some.userId;

        const isMember = memberships.some(
          (membership) =>
            membership.organizationId === project.organizationId &&
            membership.userId === requestedUser
        );

        return isMember ? { id: project.id } : null;
      },
    },

    activity: {
      async findMany({ where, skip, take }) {
        calls.findMany += 1;

        return activities
          .filter((activity) => activity.projectId === where.projectId)
          .sort((a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id))
          .slice(skip, skip + take);
      },

      async count({ where }) {
        calls.count += 1;
        return activities.filter(
          (activity) => activity.projectId === where.projectId
        ).length;
      },
    },

    async $transaction(queries) {
      return Promise.all(queries);
    },
  };

  return { db, calls };
}

function signToken(userId) {
  const header = Buffer.from(
    JSON.stringify({ alg: 'HS256', typ: 'JWT' })
  ).toString('base64url');

  const payload = Buffer.from(
    JSON.stringify({
      sub: userId,
      exp: Math.floor(Date.now() / 1000) + 300,
    })
  ).toString('base64url');

  const body = `${header}.${payload}`;

  const signature = createHmac('sha256', secret)
    .update(body)
    .digest('base64url');

  return `${body}.${signature}`;
}

function createHarness() {
  const { db, calls } = createDatabase();

  const app = express();
  const authenticate = createRequireAuth({
    db,
    getSecret: () => secret,
  });

  const service = createActivityService(db);

  app.use(
    '/api/v1/projects',
    createActivityRouter({ service, authenticate })
  );

  app.use((error, _req, res, _next) => {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message,
    });
  });

  const server = app.listen(0, '127.0.0.1');
  return { server, calls };
}

let harness;
let baseUrl;

before(async () => {
  harness = createHarness();

  await new Promise((resolve, reject) => {
    harness.server.once('listening', resolve);
    harness.server.once('error', reject);
  });

  baseUrl = `http://127.0.0.1:${harness.server.address().port}`;
});

after(async () => {
  if (!harness) return;

  await new Promise((resolve, reject) => {
    harness.server.close((error) =>
      error ? reject(error) : resolve()
    );
  });
});

async function request(path, { userId = ids.user, token = undefined } = {}) {
  const accessToken = token === undefined ? signToken(userId) : token;

  return fetch(`${baseUrl}${path}`, {
    headers: accessToken
      ? { Authorization: `Bearer ${accessToken}` }
      : {},
  });
}

test('returns paginated project activities through the HTTP route', async () => {
  const response = await request(
    `/api/v1/projects/${ids.projectA}/activities?page=2&limit=1`
  );

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.message, 'Project activities fetched successfully');

  assert.equal(body.data.activities.length, 1);
  assert.equal(body.data.activities[0].id, 'event-2');

  assert.equal(body.data.activities[0].actor, null);

  assert.deepEqual(body.data.activities[0].metadata, {
    oldStatus: 'TODO',
    newStatus: 'DONE',
  });

  assert.deepEqual(body.data.pagination, {
    page: 2,
    limit: 1,
    total: 3,
    totalPages: 3,
  });

  assert.equal(harness.calls.project, 1);
  assert.equal(harness.calls.findMany, 1);
  assert.equal(harness.calls.count, 1);
});

test('rejects requests without authentication', async () => {
  const beforeCalls = harness.calls.project;

  const response = await request(
    `/api/v1/projects/${ids.projectA}/activities`,
    { token: null }
  );

  assert.equal(response.status, 401);
  assert.equal(harness.calls.project, beforeCalls);
});

test('rejects deactivated authenticated users', async () => {
  const beforeCalls = harness.calls.project;

  const response = await request(
    `/api/v1/projects/${ids.projectA}/activities`,
    { userId: ids.inactive }
  );

  assert.equal(response.status, 401);
  assert.equal(harness.calls.project, beforeCalls);
});

test('prevents access to another organization project', async () => {
  const beforeQueries = harness.calls.findMany;

  const response = await request(
    `/api/v1/projects/${ids.projectB}/activities`
  );

  assert.equal(response.status, 404);
  assert.equal(harness.calls.findMany, beforeQueries);
});

test('rejects invalid project identifiers', async () => {
  const response = await request(
    '/api/v1/projects/not-a-uuid/activities'
  );

  assert.equal(response.status, 400);
});

test('rejects invalid pagination and unknown query parameters', async () => {
  const invalidPage = await request(
    `/api/v1/projects/${ids.projectA}/activities?page=abc`
  );

  const unknownParameter = await request(
    `/api/v1/projects/${ids.projectA}/activities?unexpected=value`
  );

  assert.equal(invalidPage.status, 400);
  assert.equal(unknownParameter.status, 400);
});
