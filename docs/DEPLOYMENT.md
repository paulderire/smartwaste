# Deployment

The API is a Node.js 20+ Express service. The Railway project uses its existing PostgreSQL service. Keep runtime secrets in Railway variables.

## Create the first production administrator

Public registration always creates a `RESIDENT`. To create the first administrator, run the one-time `npm run bootstrap-admin` command in the Railway service console after deploying this version. Set `NODE_ENV=production`, `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_NAME`, and a unique `BOOTSTRAP_ADMIN_PASSWORD` of at least 12 characters for that command. The script creates a new account only; it refuses to promote or overwrite an existing user and never logs the password. Remove the `BOOTSTRAP_ADMIN_*` variables immediately after the account is created. Do not use the demo seeder in production.

## Configuration

Set `NODE_ENV=production`, `DB_DIALECT=postgres`, `DATABASE_URL=${{Postgres.DATABASE_URL}}`, and a unique `JWT_SECRET` with at least 32 random characters. Railway supplies `PORT`. Configure `CORS_ORIGIN` only for an approved client origin. The Railway pre-deploy command runs `npm run migrate`; `ALLOW_SCHEMA_SYNC=true` is required for this initial `sequelize.sync()` setup. Never run the demo seeder in production.

## Build and run

```sh
npm ci --omit=dev
npm start
```

`railway.json` defines the start command, `/up` health check, and pre-deploy schema setup. `sequelize.sync()` creates missing tables but does not update existing ones. Add versioned migrations before changing production schema.

## Smoke checks

After deployment, verify `GET /up`, `GET /docs`, login, database reads and writes, and role/ownership restrictions. Set the OpenAPI server URL to the verified public base URL only after these checks pass. No public URL is currently configured or claimed.
