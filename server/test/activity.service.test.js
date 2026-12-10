import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createActivityService } from '../src/services/activity.service.js';

function createMockDatabase() {
  const mockActivity = {
    id: 'activity-1',
    action: 'TASK_CREATED',
    entityType: 'TASK',
    entityId: 'task-1',
    metadata: {
      taskTitle: 'Complete API',
      password: 'secret-value',
      taskDescription: 'Private information'
    },
    createdAt: new Date('2026-12-10T10:00:00Z'),
    actor: {
      id: 'user-1',
      name: 'Rahul'
    }
  };

  return {
    project: {
      findFirst: async () => ({ id: 'project-1' })
    },
    activity: {
      findMany: async () => [mockActivity],
      count: async () => 21
    },
    $transaction: async (queries) => Promise.all(queries)
  };
}

test('returns paginated activities with actor summary', async () => {
  const database = createMockDatabase();
  const service = createActivityService(database);

  const result = await service.getProjectActivities({
    projectId: 'project-1',
    userId: 'user-1',
    page: 2,
    limit: 10
  });

  assert.equal(result.activities.length, 1);
  assert.deepEqual(result.activities[0].actor, {
    id: 'user-1',
    name: 'Rahul'
  });

  assert.deepEqual(result.pagination, {
    page: 2,
    limit: 10,
    total: 21,
    totalPages: 3
  });
});

test('removes unsafe metadata fields', async () => {
  const service = createActivityService(createMockDatabase());

  const result = await service.getProjectActivities({
    projectId: 'project-1',
    userId: 'user-1'
  });

  assert.deepEqual(result.activities[0].metadata, {
    taskTitle: 'Complete API'
  });
});

test('rejects users without project membership', async () => {
  const database = createMockDatabase();

  database.project.findFirst = async () => null;

  const service = createActivityService(database);

  await assert.rejects(
    service.getProjectActivities({
      projectId: 'private-project',
      userId: 'unauthorized-user'
    }),
    {
      message: 'Project not found',
      statusCode: 404
    }
  );
});

test('rejects invalid pagination parameters', async () => {
  const service = createActivityService(createMockDatabase());

  await assert.rejects(
    service.getProjectActivities({
      projectId: 'project-1',
      userId: 'user-1',
      page: 0,
      limit: 10
    }),
    {
      message: 'Invalid pagination parameters',
      statusCode: 400
    }
  );
});

test('rejects limits greater than 100', async () => {
  const service = createActivityService(createMockDatabase());

  await assert.rejects(
    service.getProjectActivities({
      projectId: 'project-1',
      userId: 'user-1',
      page: 1,
      limit: 101
    }),
    {
      message: 'Invalid pagination parameters',
      statusCode: 400
    }
  );
});

test('prevents access across organizations', async () => {
  let activityQueryCalled = false;

  const database = createMockDatabase();

  database.project.findFirst = async ({ where }) => {
    assert.equal(where.id, 'organization-b-project');

    // User belongs to Organization A, not Organization B.
    return null;
  };

  database.activity.findMany = async () => {
    activityQueryCalled = true;
    return [];
  };

  const service = createActivityService(database);

  await assert.rejects(
    service.getProjectActivities({
      projectId: 'organization-b-project',
      userId: 'organization-a-user'
    }),
    {
      message: 'Project not found',
      statusCode: 404
    }
  );

  assert.equal(activityQueryCalled, false);
});