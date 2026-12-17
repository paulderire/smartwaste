const jwt = require('jsonwebtoken');
const { User, Role, RevokedToken } = require('../db/models');
const { asyncRoute, fail } = require('../lib/api');

const authenticate = asyncRoute(async (req, _res, next) => {
  const header = req.get('authorization') || '';
  if (!header.startsWith('Bearer ')) fail(401, 'Unauthenticated');
  let claims;
  try { claims = jwt.verify(header.slice(7), process.env.JWT_SECRET); }
  catch { fail(401, 'Invalid or expired token'); }
  if (await RevokedToken.findOne({ where: { jti: claims.jti } })) fail(401, 'Token has been revoked');
  const user = await User.findByPk(claims.sub, { include: [{ model: Role, as: 'role' }] });
  if (!user || !user.isActive) fail(401, 'Account is unavailable');
  req.user = user; req.token = claims; next();
});
const allow = (...roles) => (req, _res, next) => roles.includes(req.user.role.name) ? next() : next(Object.assign(new Error('Forbidden'), { status: 403 }));
module.exports = { authenticate, allow };
