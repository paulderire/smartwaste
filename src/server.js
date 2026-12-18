require('dotenv').config();
const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit').rateLimit;
const swaggerUi = require('swagger-ui-express');
const YAML = require('yaml');
const apiRoutes = require('./routes/api');
const { HttpError } = require('./lib/api');

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32 || process.env.JWT_SECRET.startsWith('replace-this')) {
  if (process.env.NODE_ENV === 'production') throw new Error('Set a unique JWT_SECRET of at least 32 characters.');
  process.env.JWT_SECRET ||= require('node:crypto').randomBytes(48).toString('hex');
}
const app = express();
app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: { directives: {
  defaultSrc: ["'self'"], scriptSrc: ["'self'", "'unsafe-inline'"], styleSrc: ["'self'", "'unsafe-inline'"],
  imgSrc: ["'self'", 'data:'], connectSrc: ["'self'"],
} } }));
app.use(cors({ origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : false }));
app.use(express.json({ limit: '1mb' }));
app.use('/api/v1', rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: true, legacyHeaders: false }));
app.get('/up', (_req, res) => res.json({ status: 'ok' }));
const openapiPath = path.resolve('docs/openapi.yaml');
const openapi = YAML.parse(fs.readFileSync(openapiPath, 'utf8'));
app.get('/docs/openapi.yaml', (_req, res) => res.type('text/yaml').send(fs.readFileSync(openapiPath, 'utf8')));
app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapi, { swaggerOptions: { url: '/docs/openapi.yaml' } }));
app.use(express.static(path.resolve(__dirname, '..', 'public')));
app.use('/api/v1', apiRoutes);
app.use((_req, _res, next) => next(new HttpError(404, 'Route not found')));
app.use((error, _req, res, _next) => {
  if (res.headersSent) return;
  let status = error.status || 500;
  let message = status === 500 ? 'Internal server error' : error.message;
  let errors = error.errors;
  if (error.name === 'SequelizeValidationError') { status = 422; message = 'Validation failed'; errors = Object.fromEntries(error.errors.map((e) => [e.path, [e.message]])); }
  if (error.name === 'SequelizeUniqueConstraintError') { status = 409; message = 'A record with these details already exists'; errors = Object.fromEntries(error.errors.map((e) => [e.path, [e.message]])); }
  if (status >= 500) console.error(error);
  return res.status(status).json({ success: false, message, ...(errors ? { errors } : {}) });
});

if (require.main === module) {
  const { sequelize } = require('./db/models');
  const port = Number(process.env.PORT || 3000);
  sequelize.authenticate().then(() => app.listen(port, () => console.log(`SWCMS API listening on port ${port}`)))
    .catch((error) => { console.error('Database connection failed:', error.message); process.exit(1); });
}
module.exports = app;
