# API Guide

API base path: `/api/v1`. Responses use `success`, `message`, and `data`; paginated responses also include `meta`. Validation errors return HTTP 422 with an `errors` object. Private endpoints require `Authorization: Bearer <token>`.

## Endpoint groups

| Group | Routes | Access |
|---|---|---|
| Authentication | `POST auth/register`, `POST auth/login`, `POST auth/logout`, `GET auth/me`, `PUT auth/password` | Register/login public; remaining authenticated |
| Users | `GET/POST users`, `GET/PUT/DELETE users/{id}` | ADMIN |
| Households | `GET/POST households`, `GET/PUT/DELETE households/{id}` | ADMIN, resident ownership, provider coverage |
| Providers | `GET/POST providers`, `GET/PUT/DELETE providers/{id}` | ADMIN or provider manager (provider scoped) |
| Service areas | `GET/POST service-areas`, `GET/PUT/DELETE service-areas/{id}` | ADMIN or provider manager |
| Teams | `GET/POST teams`, `GET/PUT/DELETE teams/{id}` | ADMIN, provider manager, assigned worker |
| Schedules | `GET/POST schedules`, `GET/PUT/DELETE schedules/{id}` | Authenticated; residents see their household areas, workers their team, managers their provider; admin writes |
| Requests | `GET/POST collection-requests`, `GET/PUT/DELETE collection-requests/{id}`, `PATCH collection-requests/{id}/status`, `POST collection-requests/{id}/assign` | Resident-owned, provider-scoped; state changes by manager/admin |
| Collections | `GET/POST collections`, `GET collections/{id}`, `PATCH collections/{id}/status` | Worker assigned records; provider scope |
| Complaints | `GET/POST complaints`, `GET complaints/{id}`, `PATCH complaints/{id}/status`, `POST complaints/{id}/resolve` | Resident-owned or provider scoped |
| Reports | `GET reports/dashboard`, `GET reports/collections`, `GET reports/providers`, `GET reports/complaints` | Authenticated; provider and resident scoped |

## Demonstration workflow

1. Seed the local database with `php artisan migrate --seed`.
2. Use the seeded admin, manager, worker, and resident accounts documented in README.
3. Log in via `POST /api/v1/auth/login`, save `data.token`, and send it as a bearer token.
4. Create or retrieve a resident household and ensure its service area is assigned to the provider.
5. Create a team and add a provider worker, then create a schedule.
6. Resident submits a collection request. Manager assigns it to the team and (optionally) schedule.
7. Assigned worker progresses its collection record to `IN_PROGRESS`, then `COMPLETED` or `MISSED`.
8. A resident may submit a complaint for the household. Provider manager advances or resolves it.
9. Retrieve `/reports/dashboard`.

## State transitions

Request: `SUBMITTED → APPROVED → ASSIGNED → SCHEDULED → IN_PROGRESS → COMPLETED`; `REJECTED`, `CANCELLED`, and `MISSED` are constrained terminal or recovery states.

Collection: `PENDING → IN_PROGRESS → COMPLETED|MISSED`.

Complaint: `SUBMITTED → UNDER_REVIEW → IN_PROGRESS → RESOLVED → CLOSED`, with rejection from early review.

Status timestamps are available through record timestamps; the current schema stores created/updated times on the resource and resolution time on complaints. A detailed per-transition audit table remains a future extension.
