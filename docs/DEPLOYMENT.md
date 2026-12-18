# Deployment

The API is a Node.js 20+ Express service. The Railway project uses its existing PostgreSQL service. Keep runtime secrets in Railway variables.

## Create the first production administrator

Public registration always creates a `RESIDENT`. To create the first administrator directly in PostgreSQL, edit the three values in [`scripts/bootstrap-admin.sql`](../scripts/bootstrap-admin.sql) and run it once in the Railway PostgreSQL query console after the schema migration has completed. It uses `pgcrypto` to store a bcrypt-compatible password hash and refuses to promote or overwrite an existing account. Use a unique password and change it after first login. Do not use the demo seeder in production.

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
