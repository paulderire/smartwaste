require('dotenv').config();
const { sequelize, Role } = require('./models');

(async () => {
  // This command runs as Railway's pre-deploy step against the persistent
  // production database. Sequelize sync creates missing tables without
  // dropping or altering existing tables, then role rows are seeded below.
  await sequelize.sync();
  for (const name of ['ADMIN', 'RESIDENT', 'PROVIDER_MANAGER', 'COLLECTION_WORKER']) {
    await Role.findOrCreate({ where: { name }, defaults: { name } });
  }
  console.log('SWCMS schema is ready.');
  await sequelize.close();
})().catch((error) => { console.error(error.message); process.exitCode = 1; });
