process.env.NODE_ENV = 'test';
process.env.DB_DIALECT = 'sqlite';
process.env.DB_STORAGE = ':memory:';
process.env.JWT_SECRET = 'test-secret-that-is-at-least-thirty-two-characters-long';

const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const bcrypt = require('bcryptjs');
const app = require('../src/server');
const { sequelize, Role, User, Provider, ServiceArea, Household, CollectionRequest, CollectionRecord, Complaint } = require('../src/db/models');

let residentToken;
test.before(async () => {
  await sequelize.sync({ force: true });
  for (const name of ['ADMIN', 'RESIDENT', 'PROVIDER_MANAGER', 'COLLECTION_WORKER']) await Role.create({ name });
});
test.after(async () => { await sequelize.close(); });

test('private endpoints reject requests without a bearer token', async () => {
  const response = await request(app).get('/api/v1/auth/me').expect(401);
  assert.equal(response.body.success, false);
});

test('public registration always creates a resident and does not expose the password hash', async () => {
  const response = await request(app).post('/api/v1/auth/register').send({
    name: 'Resident One', email: 'resident@test.rw', role: 'ADMIN',
    password: 'a-strong-test-password',
  }).expect(201);
  residentToken = response.body.data.token;
  assert.equal(response.body.data.user.password, undefined);
  const user = await User.findOne({ where: { email: 'resident@test.rw' }, include: [{ model: Role, as: 'role' }] });
  assert.equal(user.role.name, 'RESIDENT');
});

test('resident cannot access user administration', async () => {
  await request(app).get('/api/v1/users').set('Authorization', `Bearer ${residentToken}`).expect(403);
});

test('request assignment, worker collection updates, and complaint resolution use database records', async () => {
  const plainPassword = 'another-strong-password';
  const password = await bcrypt.hash(plainPassword, 10);
  const adminRole = await Role.findOne({ where: { name: 'ADMIN' } });
  const managerRole = await Role.findOne({ where: { name: 'PROVIDER_MANAGER' } });
  const workerRole = await Role.findOne({ where: { name: 'COLLECTION_WORKER' } });
  const provider = await Provider.create({ name: 'Test Collector', contactPerson: 'Test Manager', phone: '+250780000000' });
  const area = await ServiceArea.create({ district: 'Gasabo', sector: 'Kimironko' });
  await provider.addServiceArea(area);
  await User.create({ name: 'Test Admin', email: 'admin@test.rw', password, roleId: adminRole.id });
  await User.create({ name: 'Test Manager', email: 'manager@test.rw', password, roleId: managerRole.id, providerId: provider.id });
  const workerUser = await User.create({ name: 'Test Worker', email: 'worker@test.rw', password, roleId: workerRole.id, providerId: provider.id });
  const login = async (email) => { const response = await request(app).post('/api/v1/auth/login').send({ email, password: plainPassword }); assert.equal(response.status, 200, `${email}: ${JSON.stringify(response.body)}`); return response.body.data.token; };
  const admin = await login('admin@test.rw'); const manager = await login('manager@test.rw'); const worker = await login('worker@test.rw');
  const householdResponse = await request(app).post('/api/v1/households').set('Authorization', `Bearer ${residentToken}`).send({ name: 'Test Home', reference: 'TEST-HOME-1', physical_address: 'Kimironko', service_area_id: area.id }).expect(201);
  const householdId = householdResponse.body.data.id;
  const teamResponse = await request(app).post('/api/v1/teams').set('Authorization', `Bearer ${manager}`).send({ name: 'Test Team', code: 'TEST-T1', member_ids: [workerUser.id] }).expect(201);
  const teamId = teamResponse.body.data.id;
  const futureDate = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
  const scheduleResponse = await request(app).post('/api/v1/schedules').set('Authorization', `Bearer ${manager}`).send({ service_area_id: area.id, collection_team_id: teamId, collection_date: futureDate, frequency: 'ONCE' }).expect(201);
  const requestResponse = await request(app).post('/api/v1/collection-requests').set('Authorization', `Bearer ${residentToken}`).send({ household_id: householdId, preferred_collection_date: futureDate, waste_category: 'GENERAL' }).expect(201);
  const requestId = requestResponse.body.data.id;
  await request(app).post(`/api/v1/collection-requests/${requestId}/assign`).set('Authorization', `Bearer ${manager}`).send({ collection_team_id: teamId, schedule_id: scheduleResponse.body.data.id }).expect(200);
  const record = await CollectionRecord.findOne({ where: { collectionRequestId: requestId } });
  assert.ok(record);
  await request(app).patch(`/api/v1/collections/${record.id}/status`).set('Authorization', `Bearer ${worker}`).send({ status: 'IN_PROGRESS' }).expect(200);
  await request(app).patch(`/api/v1/collections/${record.id}/status`).set('Authorization', `Bearer ${worker}`).send({ status: 'COMPLETED', completion_remarks: 'Collected' }).expect(200);
  assert.equal((await CollectionRequest.findByPk(requestId)).status, 'COMPLETED');
  const complaint = await request(app).post('/api/v1/complaints').set('Authorization', `Bearer ${residentToken}`).send({ household_id: householdId, collection_request_id: requestId, category: 'OTHER', description: 'Test service concern for resolution' }).expect(201);
  await request(app).post(`/api/v1/complaints/${complaint.body.data.id}/resolve`).set('Authorization', `Bearer ${manager}`).send({ resolution_notes: 'Reviewed and resolved by the provider' }).expect(200);
  assert.equal((await Complaint.findByPk(complaint.body.data.id)).status, 'RESOLVED');
  await request(app).get('/api/v1/reports/dashboard').set('Authorization', `Bearer ${admin}`).expect(200);
});

test('logout revokes the active bearer token', async () => {
  await request(app).post('/api/v1/auth/logout').set('Authorization', `Bearer ${residentToken}`).expect(200);
  await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${residentToken}`).expect(401);
});

test('unknown API routes return a structured 404 response', async () => {
  const auth = await request(app).post('/api/v1/auth/register').send({ name: 'Second Resident', email: 'second@test.rw', password: 'another-strong-password' }).expect(201);
  const response = await request(app).get('/api/v1/not-a-route').set('Authorization', `Bearer ${auth.body.data.token}`).expect(404);
  assert.deepEqual(response.body, { success: false, message: 'Route not found' });
});

test('health and Swagger documentation endpoints are available', async () => {
  await request(app).get('/up').expect(200);
  await request(app).get('/docs/').expect(200);
  const spec = await request(app).get('/docs/openapi.yaml').expect(200);
  assert.match(spec.text, /openapi: 3\.1\.0/);
});
