# Assessment traceability

This document maps the official ITLAD701 practical assessment to the SWCMS implementation. The assessment PDF is the grading rubric; the pasted master prompt supplies the requested product scope and demonstration workflow.

## Official assessment requirements

| Assessment task | Marks | SWCMS evidence | Remaining evidence needed |
|---|---:|---|---|
| 1. Problem identification and requirements analysis | 4 | [README](../README.md) describes the Kigali household collection coordination problem, intended solution, pilot scope, and roles. | Add a locally validated problem statement if interviews or other field research are required; do not present assumptions as measured facts. |
| 2. Database design and implementation | 7 | [ERD](ERD.md), Sequelize models, relational associations, constraints, indexes, and demo seeder. | Run against the selected MySQL deployment and inspect the resulting schema. |
| 3. API design and development | 12 | Versioned `/api/v1` Express routes, Sequelize models, validation, JSON responses, and resource operations. | Run the application and exercise all CRUD and error cases against the hosted database. |
| 4. API security implementation | 7 | JWT bearer tokens, role middleware, ownership/provider scopes, bcrypt password hashes, rate limits, and environment-based configuration. | Execute the full security workflow and inspect production environment configuration. |
| 5. API documentation | 5 | `docs/API.md`, `docs/openapi.yaml`, and Postman collection/environment. | Compare Express routes and actual responses with the docs after runtime verification. |
| 7. API deployment | 5 | [Deployment guide](DEPLOYMENT.md) documents host configuration, migrations, and smoke checks. | No deployment is configured. Supply the production host/database, deploy, verify an accessible base URL, and record the observed URL. |
| 8. Project presentation and demonstration | 10 | Seeded demo accounts, Postman workflow, and [API guide](API.md). | Run the workflow against the live API and prepare/present the demonstration. |

The PDF labels the assessment tasks 1–5, then 7 and 8; it does not provide a Task 6 section. This map preserves the PDF numbering.

## Pasted master prompt scope

The pasted prompt expands the project with four roles, household/provider/service-area/team/schedule/request/collection/complaint/report modules, an ERD, Postman workflow, OpenAPI documentation, version control, and hosting. Implemented source and artifacts are linked above and in the README. The pasted text available in this workspace ends mid-sentence in its GitHub section, immediately after “Initialize Git if necess”; requirements after that point cannot be inferred from the missing text.

## Current verification boundary

The Node.js source and project assets are present. The in-memory SQLite feature tests, local schema creation, and local demo seeding have been run. Production MySQL migration behavior and live deployment have not been verified. See [verification notes](VERIFICATION.md) for the remaining checks. Demo seed data includes completed, pending, and missed collection records, with a complaint linked to the missed request.
