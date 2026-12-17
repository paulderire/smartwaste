require('dotenv').config();
const { sequelize } = require('./models');

(async () => {
  if (!['development', 'test'].includes(process.env.NODE_ENV) && process.env.ALLOW_SCHEMA_SYNC !== 'true') {
    throw new Error('Schema creation is limited to development/test. Use reviewed migrations for production.');
  }
  await sequelize.sync();
  console.log('SWCMS schema is ready.');
  await sequelize.close();
})().catch((error) => { console.error(error.message); process.exitCode = 1; });
