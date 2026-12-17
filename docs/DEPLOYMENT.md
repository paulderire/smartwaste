# Deployment

The API is a Node.js 20+ Express service. Deploy it to a Node-compatible host and provision MySQL 8. Keep runtime secrets in the host's secret manager.

## Configuration

Set `NODE_ENV=production`, `PORT` to the host-provided port, `DB_DIALECT=mysql`, and `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, and `DB_PASSWORD`. Generate a unique `JWT_SECRET` with at least 32 random characters. Configure `CORS_ORIGIN` for approved client origins. Keep `ALLOW_SCHEMA_SYNC` disabled and never run the demo seeder in production.

## Build and run

```sh
npm ci --omit=dev
npm start
```

Apply a reviewed production database migration before starting the service. `npm run migrate` creates missing Sequelize tables in development and test only; it is not a production schema migration tool. A migration history and reviewed production migration process must be established before a production launch.

## Smoke checks

After deployment, verify `GET /up`, `GET /docs`, login, database reads and writes, and role/ownership restrictions. Set the OpenAPI server URL to the verified public base URL only after these checks pass. No public URL is currently configured or claimed.
