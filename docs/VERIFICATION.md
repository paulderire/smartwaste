# Verification notes

The Node.js runtime is available in the authoring environment. The local SQLite schema and demo seed have been initialized. All seven automated API tests pass using an in-memory SQLite database.

The live local server was exercised on port 3000. Health check, seeded administrator login, Swagger UI, and OpenAPI YAML succeeded. A database-backed resident request was assigned by the provider manager and completed by the worker; the resident read back the completed request. A missed-collection complaint was submitted and resolved. Missing token, wrong-role access, and invalid request data returned HTTP 401, 403, and 422 respectively.

Run the checks with:

```sh
npm ci
npm test
npm run migrate
npm run seed
npm start
```

`npm run migrate` is for local development and test setup only. Production MySQL migration behavior and a hosted deployment have not been verified. Check the actual MySQL version, review schema migration strategy, and exercise the full Postman workflow against the target host before claiming deployment readiness.
