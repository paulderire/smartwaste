# Smart Waste Collection Management System (SWCMS)

REST API for coordinating household waste collection in Kigali. This repository is the backend for the Rwanda Polytechnic – Kigali College, ITLAD701 practical project.

## Stack

- PHP 8.2+
- Laravel 12
- Laravel Sanctum
- MySQL 8 (SQLite is also supported for local development)
- OpenAPI 3.1 and Postman

## Status

This workspace began empty. The API design, schema, security boundaries, and runnable Laravel setup are being implemented here. A PHP/Composer runtime is not installed in the authoring environment, so framework install, migrations, HTTP flows, and deployment cannot be executed here; see [verification notes](docs/VERIFICATION.md). Do not treat unexecuted source as a deployed system.

## Setup

Requires PHP 8.2+, Composer, and optionally MySQL 8. On Windows, install PHP and Composer using your institution's approved package manager or a PHP distribution.

```powershell
composer install
Copy-Item .env.example .env
php artisan key:generate
php artisan migrate --seed
php artisan serve
```

For MySQL, create a database and set `DB_CONNECTION=mysql`, `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, and `DB_PASSWORD` in `.env`. Never commit `.env`. SQLite is the default local option; create `database/database.sqlite` before migrating.

The seeded accounts use the local-only password `ChangeMe!2026` and emails `admin@swcms.local`, `manager@green-kigali.local`, `worker@green-kigali.local`, and `resident@example.rw`. Change these immediately for any shared environment. The seeder refuses to run in production.

## API

Base path: `/api/v1`. Authenticate with a Sanctum bearer token. Swagger UI: `/docs` (OpenAPI YAML: `/docs/openapi.yaml`). Import `postman/SWCMS.postman_collection.json` and `postman/SWCMS.local.postman_environment.json`; start with the Authentication folder.

Roles are `ADMIN`, `RESIDENT`, `PROVIDER_MANAGER`, and `COLLECTION_WORKER`. Public registration always creates a resident. Admin-only user provisioning assigns elevated roles.

## Scope

The pilot is Kigali, Rwanda. The data model supports additional districts later. The system is a proposed coordination improvement; operational assumptions should be validated with residents and service providers.

## Deployment

See [deployment](docs/DEPLOYMENT.md). Configure secrets and a managed MySQL instance with the host, then run migrations. No public URL is claimed until a deployment is configured and verified.

## Documentation

- [API and workflow](docs/API.md)
- [Entity relationship diagram](docs/ERD.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Verification status](docs/VERIFICATION.md)
- [OpenAPI](docs/openapi.yaml)
