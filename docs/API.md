# API guide

Base path: `/api/v1`. Requests and responses use JSON. Successful responses use `{ "success": true, "message": "...", "data": ... }`; paginated list responses include `meta`. Validation failures use HTTP 422 and an `errors` object. Private endpoints require `Authorization: Bearer <JWT>`.

Interactive documentation is available at `/docs`; the specification is served at `/docs/openapi.yaml`.

## Endpoints and access

| Group | Endpoints | Access |
|---|---|---|
| Authentication | `POST auth/register`, `POST auth/login`, `POST auth/logout`, `GET auth/me`, `PUT auth/password` | Register/login public; logout/profile/password require a token. Public registration always creates a resident. |
| Users | `GET/POST users`, `GET/PUT/DELETE users/{id}` | ADMIN |
| Households | `GET/POST households`, `GET/PUT/DELETE households/{id}` | ADMIN, resident ownership, provider coverage for reads; resident can create and edit only their own record. |
| Providers | `GET/POST providers`, `GET/PUT/DELETE providers/{id}` | ADMIN |
| Service areas | `GET/POST service-areas`, `GET/PUT/DELETE service-areas/{id}` | ADMIN |
| Teams | `GET/POST teams`, `GET/PUT/DELETE teams/{id}` | ADMIN or provider manager; reads are limited to the manager's provider. |
| Schedules | `GET/POST schedules`, `GET/PUT/DELETE schedules/{id}` | Reads are scoped to provider, worker team, or resident household area; ADMIN/provider manager manage schedules. |
| Requests | `GET/POST collection-requests`, `GET/PUT/DELETE collection-requests/{id}`, `PATCH collection-requests/{id}/status`, `POST collection-requests/{id}/assign` | Resident-owned or provider-scoped; managers/admin assign and change operational status. |
| Collections | `GET/POST collections`, `GET collections/{id}`, `PATCH collections/{id}/status` | Reads scoped to resident, assigned worker, or provider; managers/admin create records; assigned workers/admin update status. |
| Complaints | `GET/POST complaints`, `GET complaints/{id}`, `PATCH complaints/{id}/status`, `POST complaints/{id}/resolve` | Resident-owned or provider-scoped; provider manager/admin update and resolve. |
| Reports | `GET reports/dashboard`, `GET reports/collections`, `GET reports/providers`, `GET reports/complaints` | Authenticated; reports apply role and provider scoping. Provider report is ADMIN/provider manager only. |

All resource bodies use snake_case JSON names, such as `service_area_id`, `preferred_collection_date`, and `collection_team_id`. Query parameters include `page`, `per_page` (maximum 100), `search`, and supported resource filters. Status strings are uppercase.

## Request state transitions

- Request: `SUBMITTED → APPROVED → ASSIGNED → SCHEDULED → IN_PROGRESS → COMPLETED`; reject/cancel and missed/recovery states are restricted by the workflow.
- Collection record: `PENDING → IN_PROGRESS → COMPLETED|MISSED`.
- Complaint: `SUBMITTED → UNDER_REVIEW → IN_PROGRESS → RESOLVED → CLOSED`, or rejected from review states.

## Demonstration

1. Run `npm run setup`, start with `npm run dev`, and select the local Postman environment.
2. Log in as administrator and retrieve `/auth/me`.
3. Create or retrieve a resident and household; confirm the household service area has a provider.
4. Create a team, add its provider worker, then create a schedule.
5. Log in as the resident and submit a request.
6. Log in as provider manager, assign the request to a team/schedule, then use the worker account to update collection status.
7. Log back in as resident and confirm collection history; use the seeded missed scenario to submit or review a complaint.
8. Resolve the complaint as provider manager and retrieve dashboard counts.
9. Demonstrate unauthenticated access, wrong-role access, validation errors, and database-backed retrieval.

Use the demo accounts and local-only password listed in the README. Reset the local DB with `Remove-Item database/swcms.sqlite` followed by `npm run setup` if you need a clean seeded demonstration.
