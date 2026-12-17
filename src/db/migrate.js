require('dotenv').config();
const { sequelize, Role } = require('./models');

(async () => {
  if (!['development', 'test'].includes(process.env.NODE_ENV) && process.env.ALLOW_SCHEMA_SYNC !== 'true') {
    throw new Error('Schema creation is limited to development/test. Use reviewed migrations for production.');
  }
  await sequelize.sync();
  for (const name of ['ADMIN', 'RESIDENT', 'PROVIDER_MANAGER', 'COLLECTION_WORKER']) {
    await Role.findOrCreate({ where: { name }, defaults: { name } });
  }
  console.log('SWCMS schema is ready.');
  await sequelize.close();
})().catch((error) => { console.error(error.message); process.exitCode = 1; });
