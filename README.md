# Smart Waste Collection Management System (SWCMS)

Node.js REST API for coordinating household waste collection in Kigali. This is the backend project for Rwanda Polytechnic – Kigali College, ITLAD701.

## Stack

- Node.js 20 or later and Express
- Sequelize ORM
- SQLite for local development; PostgreSQL for Railway deployments
- JWT bearer authentication and bcrypt password hashing
- OpenAPI 3.1 with Swagger UI
- Postman collection and Node's built-in test runner

## Problem and requirements

Residents request waste collection, providers plan service coverage and schedules, and collection teams report what happened. Fragmented communication and records can make it harder to follow requests through collection and review missed service. This Kigali pilot proposes a shared API to coordinate those steps; it does not claim that every household or provider currently experiences the same problem.

The objective is to improve coordination of household service requests, schedules, team assignments, collection status, complaints, and operational reporting.

- **Residents** manage household information, request and track collection, review history, and submit complaints.
- **Provider managers** manage their provider's teams and schedules, assign requests, monitor collections, and respond to complaints.
- **Collection workers** view assigned work and record progress, completion, or a missed collection.
- **Administrators** manage users, providers, service areas, and platform-wide reporting.

Backend authorization enforces roles, account ownership, worker assignments, and provider scope.

## Local setup

Requires Node.js 20+. SQLite runs locally without a separate database server.

```powershell
npm ci
Copy-Item .env.example .env
npm run setup
npm run dev
```

The local API and dashboard are served at `http://127.0.0.1:3000`. The dashboard provides sign-in, resident registration, and role-scoped views for requests, collections, and complaints. Health check: `/up`. Swagger UI: `/docs`. OpenAPI YAML: `/docs/openapi.yaml`.

Seeded local demo accounts share the password `ChangeMe!2026`:

- `admin@swcms.local` — ADMIN
- `manager@green-kigali.local` — PROVIDER_MANAGER
- `worker@green-kigali.local` — COLLECTION_WORKER
- `resident@example.rw` — RESIDENT

The seeder refuses to run in production. Do not use demo credentials on a shared or production system. Set a unique `JWT_SECRET` in `.env` before exposing the API.

## API and demo workflow

API base path: `/api/v1`. Authenticate with `Authorization: Bearer <token>`. Import `postman/SWCMS.postman_collection.json` and `postman/SWCMS.local.postman_environment.json`; login stores the token automatically.

The collection covers authentication, users, households, providers, service areas, teams, schedules, requests, collection tracking, complaints, reports, and unauthorized access. See the [API guide](docs/API.md) for roles, workflows, and status transitions.

## Database and configuration

SQLite is the default local database at `database/swcms.sqlite`. Railway uses its PostgreSQL service through `DB_DIALECT=postgres` and a `DATABASE_URL` service reference. MySQL remains supported through `DB_DIALECT=mysql` and the `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, and `DB_PASSWORD` settings. The Railway configuration runs `npm run migrate` before deployment; `sequelize.sync()` creates missing tables but does not alter existing tables, so use reviewed migrations for future production schema changes.

## Deployment and assessment

No hosted environment or public API URL is configured yet. See [deployment](docs/DEPLOYMENT.md), [verification status](docs/VERIFICATION.md), and the [assessment traceability map](docs/ASSESSMENT_TRACEABILITY.md). The system is a proposed coordination improvement; validate its assumptions with actual residents and service providers.

## Main files

- [OpenAPI specification](docs/openapi.yaml)
- [Entity relationship diagram](docs/ERD.md)
- [Postman collection](postman/SWCMS.postman_collection.json)
- [Postman environment](postman/SWCMS.local.postman_environment.json)
