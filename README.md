# DevFlow — Collaborative Project Management Platform

A student-built project management SaaS using **React + Node.js + Express + PostgreSQL**.

## Monorepo
- `client/`: React + Vite frontend
- `server/`: Express API using MVC-style modules
- `docs/`: architecture, setup and contribution guides
- `docker-compose.yml`: local PostgreSQL

## Prerequisites
Node.js 20+, npm 10+, Docker Desktop (recommended).

## Quick start
1. Copy `server/.env.example` to `server/.env`.
2. Start PostgreSQL: `docker compose up -d`.
3. Install dependencies: `npm install`.
4. Generate Prisma client and migrate: `npm run db:generate && npm run db:migrate`.
5. Start both apps: `npm run dev`.

Frontend: http://localhost:5173  
API: http://localhost:5000/api  
Health: http://localhost:5000/api/health

## Activity Feed API

### Endpoint
`GET /api/projects/:projectId/activities`

Returns a paginated activity feed for a project.

### Authentication
Requires a valid JWT access token in the request header:

`Authorization: Bearer <token>`

The current middleware expects the authenticated user's ID in the JWT `sub` claim. The token issuer must use this claim format.

### Query parameters

| Parameter | Default | Description |
|---|---:|---|
| `page` | 1 | Positive page number |
| `limit` | 10 | Number of records per page; maximum 100 |

Example:

`GET /api/projects/project-123/activities?page=1&limit=10`

### Successful response

```json
{
  "success": true,
  "data": {
    "activities": [
      {
        "id": "activity-id",
        "action": "TASK_CREATED",
        "entityType": "TASK",
        "entityId": "task-id",
        "metadata": {
          "taskTitle": "Complete API"
        },
        "createdAt": "2026-12-10T10:00:00.000Z",
        "actor": {
          "id": "user-id",
          "name": "Example User"
        }
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 10,
      "total": 1,
      "totalPages": 1
    }
  }
}
```

### Error responses

- `400` — Invalid pagination parameters. `page` and `limit` must be positive integers; `limit` cannot exceed 100.
- `401` — Missing, invalid, or expired JWT.
- `404` — Project not found or the authenticated user is not a member of the project's organization.

### Authorization and tenant isolation
The API checks that the authenticated user has a membership in the organization that owns the requested project before querying its activity records. A project that is missing or inaccessible returns the same `404` response.

### Actor summaries and metadata
Activity responses include only the actor's `id` and `name`. Metadata is restricted to the following string fields, with each value limited to 200 characters:

- `taskTitle`
- `projectName`
- `oldStatus`
- `newStatus`
- `commentPreview`

Other metadata fields are omitted. Null or non-object metadata is returned as `null`.

## Student contribution
Read [CONTRIBUTING.md](CONTRIBUTING.md), choose an open issue, wait for assignment, create a feature branch, and submit a pull request referencing the issue. Do not work on an issue assigned to another student.

## Project status
This repository contains the initial working foundation. Features are intentionally divided into GitHub issues for student implementation.
