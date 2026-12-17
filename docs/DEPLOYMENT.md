# Deployment

## Build and deploy

Use a PHP 8.2+ Laravel-compatible host such as Railway or an equivalent managed service. Provision MySQL 8 and configure the application environment through the host's secret manager:

- `APP_ENV=production`, `APP_DEBUG=false`, `APP_URL`, a generated `APP_KEY`
- `DB_CONNECTION=mysql`, database host/port/name/user/password
- `LOG_LEVEL=warning`, a durable cache/session store as required by the host

Build command: `composer install --no-dev --optimize-autoloader`. Release/migration command: `php artisan migrate --force`. Start command: `php artisan serve --host=0.0.0.0 --port=$PORT` (or use the host's supported PHP web server).

Seed demo data only in a local environment. Never set the documented demo password on production. Create the first administrator through a controlled, secret-backed deployment process and rotate credentials.

After deploy, verify `GET /up`, `GET /docs`, login, database read/write, and role restrictions before publishing the base URL. Swagger UI loads its viewer bundle from unpkg; host the Swagger UI assets locally if external CDN use is not acceptable. Do not publish a URL until it is configured and checked.
