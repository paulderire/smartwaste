const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { randomUUID } = require('node:crypto');
const { authenticate, allow } = require('../middleware/auth');
const { fail, asyncRoute, success, body, required, page, serialize } = require('../lib/api');
const M = require('../db/models');

const router = express.Router();
const authThrottle = require('express-rate-limit').rateLimit({ windowMs: 60_000, limit: 6, standardHeaders: true, legacyHeaders: false });
const include = {
  users: [{ model: M.Role, as: 'role' }, { model: M.Provider, as: 'provider' }],
  households: [{ model: M.User, as: 'resident' }, { model: M.ServiceArea, as: 'serviceArea', include: [{ model: M.Provider, as: 'providers' }] }],
  providers: [{ model: M.ServiceArea, as: 'serviceAreas' }],
  serviceAreas: [{ model: M.Provider, as: 'providers' }],
  teams: [{ model: M.Provider, as: 'provider' }, { model: M.User, as: 'members', through: { attributes: ['isActive'] } }],
  schedules: [{ model: M.Provider, as: 'provider' }, { model: M.ServiceArea, as: 'serviceArea', include: [{ model: M.Household, as: 'households' }] }, { model: M.CollectionTeam, as: 'team', include: [{ model: M.User, as: 'members' }] }],
  requests: [{ model: M.Household, as: 'household', include: [{ model: M.User, as: 'resident' }, { model: M.ServiceArea, as: 'serviceArea' }] }, { model: M.Provider, as: 'provider' }, { model: M.CollectionTeam, as: 'team', include: [{ model: M.User, as: 'members' }] }],
  records: [{ model: M.CollectionRequest, as: 'request' }, { model: M.Household, as: 'household' }, { model: M.CollectionTeam, as: 'team' }, { model: M.User, as: 'worker' }],
  complaints: [{ model: M.User, as: 'resident' }, { model: M.Household, as: 'household' }, { model: M.CollectionRequest, as: 'request' }, { model: M.Provider, as: 'provider' }],
};
const resources = {
  users: { model: M.User, roles: ['ADMIN'], fields: ['name', 'email', 'phone', 'password', 'roleId', 'providerId', 'isActive'], create: ['name', 'email', 'password', 'roleId', 'providerId', 'phone', 'role'], update: ['name', 'email', 'phone', 'isActive', 'roleId', 'providerId', 'password'] },
  households: { model: M.Household, roles: ['ADMIN', 'RESIDENT'], fields: ['name', 'reference', 'physicalAddress', 'serviceAreaId', 'userId', 'status'], create: ['name', 'reference', 'physicalAddress', 'serviceAreaId', 'userId'], update: ['name', 'reference', 'physicalAddress', 'serviceAreaId', 'status'] },
  providers: { model: M.Provider, roles: ['ADMIN'], fields: ['name', 'registrationNumber', 'contactPerson', 'phone', 'email', 'address', 'status'], create: ['name', 'registrationNumber', 'contactPerson', 'phone', 'email', 'address', 'serviceAreaIds'], update: ['name', 'contactPerson', 'phone', 'email', 'address', 'status', 'serviceAreaIds'] },
  serviceAreas: { model: M.ServiceArea, roles: ['ADMIN'], fields: ['province', 'district', 'sector', 'cell', 'village', 'isActive'], create: ['province', 'district', 'sector', 'cell', 'village', 'providerIds'], update: ['province', 'district', 'sector', 'cell', 'village', 'isActive', 'providerIds'] },
  teams: { model: M.CollectionTeam, roles: ['ADMIN', 'PROVIDER_MANAGER'], fields: ['name', 'code', 'providerId', 'isActive'], create: ['name', 'code', 'providerId', 'memberIds'], update: ['name', 'isActive', 'memberIds'] },
  schedules: { model: M.CollectionSchedule, roles: ['ADMIN', 'PROVIDER_MANAGER'], fields: ['providerId', 'serviceAreaId', 'collectionTeamId', 'collectionDate', 'plannedTime', 'frequency', 'status', 'instructions'], create: ['providerId', 'serviceAreaId', 'collectionTeamId', 'collectionDate', 'plannedTime', 'frequency', 'instructions'], update: ['serviceAreaId', 'collectionTeamId', 'collectionDate', 'plannedTime', 'frequency', 'status', 'instructions'] },
  requests: { model: M.CollectionRequest, roles: ['ADMIN', 'RESIDENT', 'PROVIDER_MANAGER'], fields: ['householdId', 'providerId', 'collectionTeamId', 'preferredCollectionDate', 'wasteCategory', 'description', 'estimatedVolume', 'specialInstructions', 'status'], create: ['householdId', 'preferredCollectionDate', 'wasteCategory', 'description', 'estimatedVolume', 'specialInstructions'], update: ['preferredCollectionDate', 'wasteCategory', 'description', 'estimatedVolume', 'specialInstructions'] },
  records: { model: M.CollectionRecord, roles: ['ADMIN', 'PROVIDER_MANAGER', 'COLLECTION_WORKER'], fields: ['collectionRequestId', 'scheduleId', 'householdId', 'collectionTeamId', 'workerId', 'collectionDate', 'actualTime', 'status', 'notes', 'completionRemarks'], create: [], update: [] },
  complaints: { model: M.Complaint, roles: ['ADMIN', 'RESIDENT', 'PROVIDER_MANAGER'], fields: ['userId', 'householdId', 'collectionRequestId', 'providerId', 'category', 'description', 'status', 'resolutionNotes', 'resolvedAt'], create: ['householdId', 'collectionRequestId', 'category', 'description'], update: [] },
};
const readRoles = {
  households: ['ADMIN', 'RESIDENT', 'PROVIDER_MANAGER'], teams: ['ADMIN', 'PROVIDER_MANAGER', 'COLLECTION_WORKER'],
  schedules: ['ADMIN', 'RESIDENT', 'PROVIDER_MANAGER', 'COLLECTION_WORKER'],
  requests: ['ADMIN', 'RESIDENT', 'PROVIDER_MANAGER', 'COLLECTION_WORKER'],
  records: ['ADMIN', 'RESIDENT', 'PROVIDER_MANAGER', 'COLLECTION_WORKER'],
  complaints: ['ADMIN', 'RESIDENT', 'PROVIDER_MANAGER'],
};

const pick = (data, keys) => Object.fromEntries(keys.filter((key) => Object.hasOwn(data, key)).map((key) => [key, data[key]]));
const role = (req) => req.user.role.name;
function itemReadable(req, key, item) {
  if (role(req) === 'ADMIN') return true;
  if (key === 'providers') return item.id === req.user.providerId;
  if (key === 'households') return role(req) === 'RESIDENT' ? item.userId === req.user.id : item.serviceArea?.providers?.some((p) => p.id === req.user.providerId);
  if (key === 'teams') return item.providerId === req.user.providerId && (role(req) !== 'COLLECTION_WORKER' || item.members?.some((u) => u.id === req.user.id && u.TeamMember?.isActive));
  if (key === 'schedules') return role(req) === 'RESIDENT' ? item.serviceArea?.households?.some((h) => h.userId === req.user.id) : item.providerId === req.user.providerId && (role(req) !== 'COLLECTION_WORKER' || item.team?.members?.some((u) => u.id === req.user.id));
  if (key === 'requests') return role(req) === 'RESIDENT' ? item.household?.userId === req.user.id : item.providerId === req.user.providerId && (role(req) !== 'COLLECTION_WORKER' || item.team?.members?.some((u) => u.id === req.user.id));
  if (key === 'records') return role(req) === 'RESIDENT' ? item.household?.userId === req.user.id : role(req) === 'COLLECTION_WORKER' ? item.workerId === req.user.id : item.team?.providerId === req.user.providerId;
  if (key === 'complaints') return role(req) === 'RESIDENT' ? item.userId === req.user.id : item.providerId === req.user.providerId;
  return false;
}
async function validateTeamWorkers(ids, providerId) {
  const workers = await M.User.findAll({ where: { id: ids, providerId }, include: [{ model: M.Role, as: 'role', where: { name: 'COLLECTION_WORKER' } }] });
  if (workers.length !== new Set(ids).size) fail(422, 'Every team member must be a worker for this provider');
}

router.post('/auth/register', authThrottle, asyncRoute(async (req, res) => {
  const data = body(req); required(data, ['name', 'email', 'password']);
  if (String(data.password).length < 12) fail(422, 'Validation failed', { password: ['Use at least 12 characters.'] });
  if (await M.User.findOne({ where: { email: data.email } })) fail(422, 'Validation failed', { email: ['This email is already registered.'] });
  const residentRole = await M.Role.findOne({ where: { name: 'RESIDENT' } });
  const user = await M.User.create({ name: data.name, email: data.email, phone: data.phone, password: await bcrypt.hash(data.password, 12), roleId: residentRole.id });
  return success(res, await issueToken(user), 'Resident account created', 201);
}));
router.post('/auth/login', authThrottle, asyncRoute(async (req, res) => {
  const data = body(req); required(data, ['email', 'password']);
  const user = await M.User.scope('withPassword').findOne({ where: { email: data.email }, include: [{ model: M.Role, as: 'role' }] });
  if (!user || !user.isActive || !(await bcrypt.compare(data.password, user.password))) fail(422, 'Invalid credentials');
  return success(res, await issueToken(user), 'Login successful');
}));
async function issueToken(user) {
  const jti = randomUUID(); const token = jwt.sign({ sub: user.id, jti }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_TTL || '8h' });
  return { token, token_type: 'Bearer', user: serialize(user) };
}
router.use(authenticate);
router.post('/auth/logout', asyncRoute(async (req, res) => { await M.RevokedToken.create({ jti: req.token.jti, expiresAt: new Date(req.token.exp * 1000) }); return success(res, null, 'Logged out'); }));
router.get('/auth/me', asyncRoute(async (req, res) => success(res, req.user)));
router.put('/auth/password', asyncRoute(async (req, res) => {
  const data = body(req); required(data, ['currentPassword', 'password']);
  const user = await M.User.scope('withPassword').findByPk(req.user.id);
  if (!(await bcrypt.compare(data.currentPassword, user.password))) fail(422, 'Current password is incorrect');
  if (String(data.password).length < 12) fail(422, 'Validation failed', { password: ['Use at least 12 characters.'] });
  user.password = await bcrypt.hash(data.password, 12); await user.save(); return success(res, null, 'Password changed');
}));

function registerResource(key, base, options = {}) {
  const cfg = resources[key]; const Model = cfg.model; const path = `/${base}`;
  const readable = (req) => Model.findAll({ include: include[key] || [] });
  router.get(path, asyncRoute(async (req, res) => {
    if (!(readRoles[key] || cfg.roles).includes(role(req))) fail(403, 'Forbidden');
    const rows = (await readable(req)).filter((item) => itemReadable(req, key, item));
    return res.json(page(req, rows.map(serialize)));
  }));
  router.post(path, allow(...cfg.roles.filter((r) => r !== 'COLLECTION_WORKER')), asyncRoute(async (req, res) => {
    let data = pick(body(req), cfg.create); required(data, options.required || []);
    data = await options.prepareCreate?.(req, data) || data;
    const item = await Model.create(pick(data, cfg.fields));
    await options.afterCreate?.(req, data, item);
    const created = await Model.findByPk(item.id, { include: include[key] || [] });
    return success(res, created, options.createdMessage || 'Resource created', 201);
  }));
  router.get(`${path}/:id`, asyncRoute(async (req, res) => {
    const item = await Model.findByPk(req.params.id, { include: include[key] || [] });
    if (!item) fail(404, 'Resource not found');
    if (!(readRoles[key] || cfg.roles).includes(role(req))) fail(403, 'Forbidden');
    if (!itemReadable(req, key, item)) fail(404, 'Resource not found');
    return success(res, item);
  }));
  router.put(`${path}/:id`, allow(...cfg.roles), asyncRoute(async (req, res) => {
    const item = await Model.findByPk(req.params.id, { include: include[key] || [] });
    if (!item) fail(404, 'Resource not found'); if (!itemReadable(req, key, item)) fail(404, 'Resource not found');
    if (key === 'requests' && role(req) === 'RESIDENT' && item.status !== 'SUBMITTED') fail(403, 'Request cannot be edited in its current state');
    let data = pick(body(req), cfg.update); data = await options.prepareUpdate?.(req, item, data) || data;
    await item.update(pick(data, cfg.fields)); await options.afterUpdate?.(req, data, item);
    return success(res, await Model.findByPk(item.id, { include: include[key] || [] }), 'Resource updated');
  }));
  router.delete(`${path}/:id`, allow(...cfg.roles), asyncRoute(async (req, res) => {
    const item = await Model.findByPk(req.params.id, { include: include[key] || [] });
    if (!item) fail(404, 'Resource not found'); if (!itemReadable(req, key, item)) fail(404, 'Resource not found');
    if (key === 'requests' && role(req) === 'RESIDENT' && item.status !== 'SUBMITTED') fail(403, 'Request cannot be removed in its current state');
    await item.destroy(); return res.status(204).end();
  }));
}

registerResource('users', 'users', { required: ['name', 'email', 'password'], prepareCreate: async (req, data) => {
  if (data.role) { data.roleId = (await M.Role.findOne({ where: { name: String(data.role).toUpperCase() } }))?.id; delete data.role; }
  required(data, ['roleId']);
  if (data.password) data.password = await bcrypt.hash(data.password, 12);
  const selected = await M.Role.findByPk(data.roleId); if (!selected) fail(422, 'Invalid role');
  if (selected.name !== 'ADMIN' && ['PROVIDER_MANAGER', 'COLLECTION_WORKER'].includes(selected.name) && !data.providerId) fail(422, 'Provider is required for this role');
  return data;
}, prepareUpdate: async (_req, _item, data) => { if (data.password) data.password = await bcrypt.hash(data.password, 12); return data; } });
registerResource('households', 'households', { required: ['name', 'reference', 'physicalAddress', 'serviceAreaId'], prepareCreate: async (req, data) => {
  if (role(req) === 'RESIDENT') data.userId = req.user.id;
  const area = await M.ServiceArea.findByPk(data.serviceAreaId); if (!area) fail(422, 'Service area not found'); return data;
}, prepareUpdate: (req, item, data) => { if (role(req) === 'RESIDENT' && item.userId !== req.user.id) fail(404, 'Household not found'); return data; } });
registerResource('providers', 'providers', { required: ['name', 'contactPerson', 'phone'], afterCreate: async (_req, data, item) => { if (data.serviceAreaIds) await item.setServiceAreas(data.serviceAreaIds); }, afterUpdate: async (_req, data, item) => { if (data.serviceAreaIds) await item.setServiceAreas(data.serviceAreaIds); } });
registerResource('serviceAreas', 'service-areas', { required: ['district', 'sector'], afterCreate: async (_req, data, item) => { if (data.providerIds) await item.setProviders(data.providerIds); }, afterUpdate: async (_req, data, item) => { if (data.providerIds) await item.setProviders(data.providerIds); } });
registerResource('teams', 'teams', { required: ['name', 'code'], prepareCreate: async (req, data) => {
  data.providerId = role(req) === 'ADMIN' ? data.providerId : req.user.providerId;
  if (!data.providerId) fail(422, 'Provider is required'); return data;
}, prepareUpdate: async (_req, item, data) => data, afterCreate: async (_req, data, item) => {
  if (data.memberIds) { await validateTeamWorkers(data.memberIds, item.providerId); await item.setMembers(data.memberIds); }
}, afterUpdate: async (_req, data, item) => { if (data.memberIds) { await validateTeamWorkers(data.memberIds, item.providerId); await item.setMembers(data.memberIds); } } });
registerResource('schedules', 'schedules', { required: ['serviceAreaId', 'collectionTeamId', 'collectionDate', 'frequency'], prepareCreate: async (req, data) => {
  const team = await M.CollectionTeam.findByPk(data.collectionTeamId, { include: [{ model: M.Provider, as: 'provider', include: [{ model: M.ServiceArea, as: 'serviceAreas' }] }] });
  if (!team || !team.isActive) fail(422, 'Active team is required'); data.providerId = role(req) === 'ADMIN' ? data.providerId : req.user.providerId;
  if (!data.providerId || team.providerId !== Number(data.providerId)) fail(403, 'Team does not belong to this provider');
  if (!team.provider.serviceAreas.some((a) => a.id === Number(data.serviceAreaId))) fail(422, 'Provider does not serve this area');
  if (await M.CollectionSchedule.findOne({ where: { collectionTeamId: team.id, collectionDate: data.collectionDate, status: 'PLANNED' } })) fail(409, 'Team already has a schedule for that date');
  return data;
}, prepareUpdate: async (_req, item, data) => { const teamId = data.collectionTeamId || item.collectionTeamId; const team = await M.CollectionTeam.findByPk(teamId); if (!team || team.providerId !== item.providerId) fail(422, 'Schedule team must belong to its provider'); return data; } });
registerResource('requests', 'collection-requests', { required: ['householdId', 'preferredCollectionDate', 'wasteCategory'], prepareCreate: async (req, data) => {
  const household = await M.Household.findByPk(data.householdId, { include: [{ model: M.ServiceArea, as: 'serviceArea', include: [{ model: M.Provider, as: 'providers' }] }] });
  if (!household) fail(404, 'Household not found'); if (role(req) === 'RESIDENT' && household.userId !== req.user.id) fail(403, 'Household is not yours');
  const provider = household.serviceArea.providers.find((p) => p.status); if (!provider) fail(422, 'No provider covers this household');
  data.providerId = provider.id; return data;
} });
registerResource('records', 'collections', { required: ['collectionRequestId', 'collectionDate'], prepareCreate: async (req, data) => {
  const request = await M.CollectionRequest.findByPk(data.collectionRequestId);
  if (!request || !request.collectionTeamId) fail(422, 'Request must be assigned to a team first');
  if (role(req) !== 'ADMIN' && request.providerId !== req.user.providerId) fail(404, 'Request not found');
  const team = await M.CollectionTeam.findByPk(request.collectionTeamId, { include: [{ model: M.User, as: 'members', through: { where: { isActive: true } } }] });
  if (!team?.members?.length) fail(422, 'Assign an active worker to the team first');
  return { ...data, householdId: request.householdId, collectionTeamId: team.id, workerId: team.members[0].id, status: 'PENDING' };
} });
registerResource('complaints', 'complaints', { required: ['householdId', 'category', 'description'], prepareCreate: async (req, data) => {
  const household = await M.Household.findByPk(data.householdId, { include: [{ model: M.ServiceArea, as: 'serviceArea', include: [{ model: M.Provider, as: 'providers' }] }] });
  if (!household) fail(404, 'Household not found'); if (role(req) === 'RESIDENT' && household.userId !== req.user.id) fail(403, 'Household is not yours');
  const provider = household.serviceArea.providers.find((p) => p.status); if (!provider) fail(422, 'No active provider serves this household');
  if (data.collectionRequestId) { const request = await M.CollectionRequest.findByPk(data.collectionRequestId); if (!request || request.householdId !== household.id || request.providerId !== provider.id) fail(422, 'Request does not match household'); }
  data.providerId = provider.id; data.userId = req.user.id; return data;
} });

// Role and provider assignment operations
router.post('/collection-requests/:id/assign', allow('ADMIN', 'PROVIDER_MANAGER'), asyncRoute(async (req, res) => {
  const data = body(req); required(data, ['collectionTeamId']); const request = await M.CollectionRequest.findByPk(req.params.id, { include: [{ model: M.Household, as: 'household' }] });
  if (!request) fail(404, 'Collection request not found'); if (role(req) !== 'ADMIN' && request.providerId !== req.user.providerId) fail(404, 'Collection request not found');
  const team = await M.CollectionTeam.findByPk(data.collectionTeamId, { include: [{ model: M.User, as: 'members', through: { where: { isActive: true } } }] });
  if (!team || !team.isActive || team.providerId !== request.providerId) fail(422, 'Active team for this provider is required');
  const worker = team.members[0]; if (!worker) fail(422, 'Assign an active worker to the team first');
  if (data.scheduleId) { const schedule = await M.CollectionSchedule.findByPk(data.scheduleId); if (!schedule || schedule.providerId !== request.providerId || schedule.collectionTeamId !== team.id || schedule.serviceAreaId !== request.household.serviceAreaId) fail(422, 'Schedule does not match request'); }
  if (!['SUBMITTED', 'APPROVED', 'MISSED', 'ASSIGNED', 'SCHEDULED'].includes(request.status)) fail(422, 'Request cannot be assigned in this state');
  await request.update({ collectionTeamId: team.id, status: 'SCHEDULED' });
  const [record] = await M.CollectionRecord.findOrCreate({ where: { collectionRequestId: request.id }, defaults: { scheduleId: data.scheduleId, householdId: request.householdId, collectionTeamId: team.id, workerId: worker.id, collectionDate: request.preferredCollectionDate, status: 'PENDING' } });
  if (record.status === 'MISSED') await record.update({ status: 'PENDING', scheduleId: data.scheduleId, collectionTeamId: team.id, workerId: worker.id });
  return success(res, { request, collection: record }, 'Request assigned');
}));
const requestTransitions = { SUBMITTED: ['APPROVED', 'REJECTED', 'CANCELLED'], APPROVED: ['ASSIGNED', 'CANCELLED'], ASSIGNED: ['SCHEDULED', 'CANCELLED'], SCHEDULED: ['IN_PROGRESS', 'CANCELLED', 'MISSED'], IN_PROGRESS: ['COMPLETED', 'MISSED'], MISSED: ['SCHEDULED'], COMPLETED: [], REJECTED: [], CANCELLED: [] };
router.patch('/collection-requests/:id/status', allow('ADMIN', 'PROVIDER_MANAGER'), asyncRoute(async (req, res) => {
  const request = await M.CollectionRequest.findByPk(req.params.id); if (!request) fail(404, 'Request not found');
  if (role(req) !== 'ADMIN' && request.providerId !== req.user.providerId) fail(404, 'Request not found');
  const status = body(req).status; if (!(requestTransitions[request.status] || []).includes(status)) fail(422, 'Invalid request status transition');
  await request.update({ status }); return success(res, request, 'Request status updated');
}));
router.patch('/collections/:id/status', allow('ADMIN', 'COLLECTION_WORKER'), asyncRoute(async (req, res) => {
  const record = await M.CollectionRecord.findByPk(req.params.id); if (!record) fail(404, 'Collection not found');
  if (role(req) === 'COLLECTION_WORKER' && record.workerId !== req.user.id) fail(403, 'Collection is not assigned to this worker');
  const status = body(req).status; const allowed = { PENDING: ['IN_PROGRESS'], IN_PROGRESS: ['COMPLETED', 'MISSED'] };
  if (!(allowed[record.status] || []).includes(status)) fail(422, 'Invalid collection status transition');
  const transaction = await M.sequelize.transaction();
  try { await record.update({ status, notes: body(req).notes ?? record.notes, completionRemarks: body(req).completionRemarks, actualTime: status === 'COMPLETED' ? new Date().toTimeString().slice(0, 8) : record.actualTime }, { transaction });
    const request = await M.CollectionRequest.findByPk(record.collectionRequestId, { transaction }); await request.update({ status }, { transaction }); await transaction.commit();
  } catch (error) { await transaction.rollback(); throw error; }
  return success(res, await M.CollectionRecord.findByPk(record.id, { include: include.records }), 'Collection status updated');
}));
router.patch('/complaints/:id/status', allow('ADMIN', 'PROVIDER_MANAGER'), asyncRoute(async (req, res) => {
  const item = await M.Complaint.findByPk(req.params.id); if (!item) fail(404, 'Complaint not found'); if (role(req) !== 'ADMIN' && item.providerId !== req.user.providerId) fail(404, 'Complaint not found');
  const status = body(req).status; const allowed = { SUBMITTED: ['UNDER_REVIEW', 'REJECTED'], UNDER_REVIEW: ['IN_PROGRESS', 'REJECTED'], IN_PROGRESS: ['CLOSED'], RESOLVED: ['CLOSED'] };
  if (!(allowed[item.status] || []).includes(status)) fail(422, 'Invalid complaint status transition'); await item.update({ status }); return success(res, item, 'Complaint status updated');
}));
router.post('/complaints/:id/resolve', allow('ADMIN', 'PROVIDER_MANAGER'), asyncRoute(async (req, res) => {
  const item = await M.Complaint.findByPk(req.params.id); if (!item) fail(404, 'Complaint not found'); if (role(req) !== 'ADMIN' && item.providerId !== req.user.providerId) fail(404, 'Complaint not found');
  const { resolutionNotes } = body(req); required({ resolutionNotes }, ['resolutionNotes']); if (resolutionNotes.length < 5) fail(422, 'Resolution notes must contain at least five characters');
  if (['RESOLVED', 'CLOSED', 'REJECTED'].includes(item.status)) fail(422, 'Complaint is already resolved'); await item.update({ resolutionNotes, status: 'RESOLVED', resolvedAt: new Date() }); return success(res, item, 'Complaint resolved');
}));

router.get('/reports/dashboard', asyncRoute(async (req, res) => {
  const [requests, records, complaints, households] = await Promise.all([
    M.CollectionRequest.findAll({ include: include.requests }), M.CollectionRecord.findAll({ include: include.records }),
    M.Complaint.findAll({ include: include.complaints }), M.Household.findAll({ include: include.households }),
  ]);
  return success(res, {
    collection_requests: requests.filter((item) => itemReadable(req, 'requests', item)).length,
    collections: records.filter((item) => itemReadable(req, 'records', item)).length,
    complaints: complaints.filter((item) => itemReadable(req, 'complaints', item)).length,
    households: households.filter((item) => itemReadable(req, 'households', item)).length,
  });
}));
router.get('/reports/collections', asyncRoute(async (req, res) => {
  const records = await M.CollectionRecord.findAll({ include: include.records });
  return success(res, records.filter((item) => itemReadable(req, 'records', item)));
}));
router.get('/reports/providers', allow('ADMIN', 'PROVIDER_MANAGER'), asyncRoute(async (req, res) => success(res, await M.Provider.findAll({ include: include.providers, ...(role(req) === 'ADMIN' ? {} : { where: { id: req.user.providerId } }) }))));
router.get('/reports/complaints', asyncRoute(async (req, res) => success(res, await M.Complaint.findAll({ where: role(req) === 'ADMIN' ? {} : role(req) === 'RESIDENT' ? { userId: req.user.id } : { providerId: req.user.providerId }, include: include.complaints }))));

module.exports = router;
