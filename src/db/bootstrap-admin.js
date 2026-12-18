require('dotenv').config();
const bcrypt = require('bcryptjs');
const { sequelize, Role, User } = require('./models');

function requireProduction() {
  if (process.env.NODE_ENV !== 'production') {
    throw new Error('Admin bootstrap is restricted to NODE_ENV=production.');
  }
}

async function bootstrapAdmin() {
  requireProduction();
  const email = String(process.env.BOOTSTRAP_ADMIN_EMAIL || '').trim().toLowerCase();
  const name = String(process.env.BOOTSTRAP_ADMIN_NAME || '').trim();
  const password = String(process.env.BOOTSTRAP_ADMIN_PASSWORD || '');
  if (!email || !name || password.length < 12) {
    throw new Error('Set BOOTSTRAP_ADMIN_EMAIL, BOOTSTRAP_ADMIN_NAME, and BOOTSTRAP_ADMIN_PASSWORD (at least 12 characters).');
  }

  const existing = await User.unscoped().findOne({ where: { email } });
  if (existing) throw new Error('That email already has an account. Bootstrap will not promote or overwrite existing users.');

  await sequelize.transaction(async (transaction) => {
    const [adminRole] = await Role.findOrCreate({
      where: { name: 'ADMIN' }, defaults: { name: 'ADMIN' }, transaction,
    });
    await User.create({
      name,
      email,
      password: await bcrypt.hash(password, 12),
      roleId: adminRole.id,
      isActive: true,
    }, { transaction });
  });
  console.log(`Administrator account created for ${email}. Remove BOOTSTRAP_ADMIN_* variables after this command.`);
}

bootstrapAdmin()
  .catch((error) => { console.error(error.message); process.exitCode = 1; })
  .finally(async () => { await sequelize.close(); });
