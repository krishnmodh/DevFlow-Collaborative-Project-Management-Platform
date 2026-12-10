# DevFlow — Collaborative Project Management Platform

DevFlow is a collaborative project-management platform built with **React, Node.js, Express, Prisma, and PostgreSQL**. The repository is organized as an npm-workspaces monorepo, with a React frontend and an Express REST API.

## Tech stack

| Technology | Purpose |
|---|---|
| React + Vite | Frontend |
| Node.js | Backend runtime |
| Express | REST API |
| PostgreSQL | Relational database |
| Prisma ORM | Database schema, migrations, and queries |
| JSON Web Tokens (JWT) | API request authentication |
| Docker Compose | Local PostgreSQL environment |
| Zod | Request validation dependency |

## Repository structure

```text
DevFlow/
├── .github/
│   ├── ISSUE_TEMPLATE/
│   └── PULL_REQUEST_TEMPLATE.md
├── client/
│   └── src/
├── server/
│   ├── prisma/
│   │   ├── migrations/
│   │   └── schema.prisma
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── app.js
│   │   └── server.js
│   ├── test/
│   └── .env.example
├── ARCHITECTURE.md
├── CONTRIBUTING.md
├── IMPLEMENTATION_PLAN.md
├── docker-compose.yml
└── package.json
```

## Prerequisites

- Node.js 20 or later
- npm 10 or later
- Docker Desktop
- Git

## Local setup

### 1. Clone the repository

```bash
git clone https://github.com/krishnmodh/DevFlow-Collaborative-Project-Management-Platform.git
cd DevFlow-Collaborative-Project-Management-Platform
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure the backend environment

Copy the example file:

**Windows PowerShell**
```powershell
Copy-Item server/.env.example server/.env
```

Configure the values in `server/.env` for your local environment:

| Variable | Purpose |
|---|---|
| `NODE_ENV` | Runtime environment |
| `PORT` | Express server port |
| `CLIENT_URL` | Allowed frontend origin |
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Secret used to verify JWT signatures |
| `JWT_EXPIRES_IN` | Token lifetime setting for a compatible token issuer |

Use a strong secret of at least 32 characters. **Never commit `server/.env` or share its values.**

### 4. Start PostgreSQL

Make sure Docker Desktop is running, then execute:

```bash
docker compose up -d postgres
```

### 5. Generate Prisma Client and apply migrations

From the repository root:

```bash
npm run db:generate
npm run db:migrate
```

### 6. Start the frontend and backend

```bash
npm run dev
```

Local addresses:

| Service | Address |
|---|---|
| React frontend | http://localhost:5173 |
| Express API | http://localhost:5000 |
| API health check | http://localhost:5000/api/health |

## Activity Feed API

The Activity Feed API returns a paginated list of activity records for a project. Each record includes a limited actor summary and filtered metadata.

### Endpoint

```http
GET /api/projects/:projectId/activities
```

### Authentication

Send a JWT access token in the request header:

```http
Authorization: Bearer <access_token>
```

The Activity Feed authentication middleware verifies the token using `JWT_SECRET` and expects the authenticated user's ID in the JWT `sub` claim. The token issuer must use this claim format for compatibility.

### Query parameters

| Parameter | Default | Rules |
|---|---:|---|
| `page` | `1` | Must be a positive integer |
| `limit` | `10` | Must be a positive integer; maximum is `100` |

Example request:

```http
GET /api/projects/project-123/activities?page=1&limit=10
```

Example using cURL:

```bash
curl -X GET "http://localhost:5000/api/projects/project-123/activities?page=1&limit=10" \
  -H "Authorization: Bearer <access_token>"
```

### Successful response

The endpoint returns `200 OK` with the activity records and pagination details:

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

Activities are ordered newest first by `createdAt`, with `id` as a secondary sort key. Pagination uses `skip` and `take` at the database-query level.

### Actor summary

The API returns only the actor's `id` and `name`. It does not return the full User record.

### Metadata filtering

Only these string-valued metadata properties are exposed:

- `taskTitle`
- `projectName`
- `oldStatus`
- `newStatus`
- `commentPreview`

Each returned string is truncated to a maximum of 200 characters. Other metadata properties are excluded. Null or non-object metadata is returned as `null`.

### Project authorization and tenant isolation

Before querying activities, the service checks that the authenticated user has a membership in the organization that owns the requested project. A project that does not exist or is not accessible to the user returns the same `404` response.

### Error responses

| Status | Meaning |
|---|---|
| `400 Bad Request` | Invalid pagination values, including a limit greater than 100 |
| `401 Unauthorized` | Missing, invalid, or expired JWT |
| `404 Not Found` | Project does not exist or the user does not have project access |
| `500 Internal Server Error` | Unexpected server error |

## Database models

The Prisma schema defines the following domain models:

| Model | Purpose |
|---|---|
| `User` | User account data |
| `Organization` | Organization data |
| `Membership` | User-to-organization membership and role |
| `Project` | Organization-owned project |
| `Task` | Project task |
| `Activity` | Activity event associated with a project and actor |

Prisma schema: `server/prisma/schema.prisma`  
Migrations: `server/prisma/migrations/`

## Tests and quality checks

The backend uses Node.js's built-in test runner.

Run the backend tests:

```bash
npm test -w server
```

Run the configured root build:

```bash
npm run build
```

The Activity Feed unit tests cover JWT acceptance and rejection, paginated activity retrieval, actor summaries, metadata filtering, project membership checks, cross-organization denial, and invalid pagination inputs. Service tests use a mocked database; they are not a substitute for end-to-end tests against a live PostgreSQL instance.

## Security notes

- Keep environment secrets out of source control.
- Verify JWTs before accessing the Activity Feed endpoint.
- Check project membership before querying activity records.
- Return only the actor fields and metadata allowed by the API contract.
- Enforce a maximum page size to limit oversized requests.
- Keep the JWT issuer's subject claim consistent with the middleware's expected `sub` claim.

## Contributing

Contributions are organized through GitHub issues and mentor assignments.

1. Select an available issue and wait for assignment.
2. Create a branch using the repository's naming convention.
3. Implement the assigned change and add tests.
4. Update relevant documentation.
5. Push the branch and open a pull request referencing the issue.

Branch naming format:

```text
feature/issue-<number>-short-name
```

Example:

```text
feature/issue-65-activity-feed-api
```

Example commit message:

```text
feat(activity): build project activity feed API (#65)
```

For this issue, the pull request description should include:

```text
Closes #65
```

See [CONTRIBUTING.md](CONTRIBUTING.md), [ARCHITECTURE.md](ARCHITECTURE.md), and [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) for additional project guidance.
