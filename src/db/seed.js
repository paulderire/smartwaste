require('dotenv').config();
const bcrypt = require('bcryptjs');
const M = require('./models');

async function findOrCreate(model, where, defaults) { const [item] = await model.findOrCreate({ where, defaults }); return item; }
async function seed() {
  if (process.env.NODE_ENV === 'production') throw new Error('Demo seed data is disabled in production.');
  const roles = {};
  for (const name of ['ADMIN', 'RESIDENT', 'PROVIDER_MANAGER', 'COLLECTION_WORKER']) roles[name] = await findOrCreate(M.Role, { name }, {});
  const password = await bcrypt.hash(process.env.DEMO_PASSWORD || 'ChangeMe!2026', 12);
  const green = await findOrCreate(M.Provider, { name: 'Green Kigali Collectors' }, { registrationNumber: 'DEMO-GKC-001', contactPerson: 'Demo Manager', phone: '+250788000101', email: 'office@green-kigali.local', address: 'Kigali City', status: true });
  const clean = await findOrCreate(M.Provider, { name: 'Clean City Services' }, { registrationNumber: 'DEMO-CCS-002', contactPerson: 'Demo Contact', phone: '+250788000202', email: 'office@clean-city.local', address: 'Kigali City', status: true });
  const areaA = await findOrCreate(M.ServiceArea, { province: 'Kigali City', district: 'Gasabo', sector: 'Kimironko', cell: 'Bibare' }, {});
  const areaB = await findOrCreate(M.ServiceArea, { province: 'Kigali City', district: 'Nyarugenge', sector: 'Nyarugenge', cell: 'Kiyovu' }, {});
  await green.addServiceArea(areaA); await clean.addServiceArea(areaB);
  const makeUser = async (email, name, roleName, provider = null) => {
    const existing = await M.User.findOne({ where: { email } });
    if (existing) return existing;
    return M.User.create({ email, name, roleId: roles[roleName].id, providerId: provider?.id, password, isActive: true });
  };
  const admin = await makeUser('admin@swcms.local', 'SWCMS Administrator', 'ADMIN');
  const manager = await makeUser('manager@green-kigali.local', 'Demo Manager', 'PROVIDER_MANAGER', green);
  const worker = await makeUser('worker@green-kigali.local', 'Demo Worker', 'COLLECTION_WORKER', green);
  const resident = await makeUser('resident@example.rw', 'Demo Resident', 'RESIDENT');
  const resident2 = await makeUser('resident2@example.rw', 'Demo Resident Two', 'RESIDENT');
  const team = await findOrCreate(M.CollectionTeam, { providerId: green.id, code: 'TEAM-01' }, { name: 'Kimironko Team', isActive: true });
  await team.addMember(worker, { through: { isActive: true } });
  const household = await findOrCreate(M.Household, { reference: 'DEMO-HH-001' }, { userId: resident.id, serviceAreaId: areaA.id, name: 'Demo Household One', physicalAddress: 'Kimironko, Gasabo', status: 'ACTIVE' });
  const household2 = await findOrCreate(M.Household, { reference: 'DEMO-HH-002' }, { userId: resident2.id, serviceAreaId: areaA.id, name: 'Demo Household Two', physicalAddress: 'Kimironko, Gasabo', status: 'ACTIVE' });
  const schedule = await findOrCreate(M.CollectionSchedule, { providerId: green.id, collectionTeamId: team.id, collectionDate: dateOffset(2) }, { serviceAreaId: areaA.id, plannedTime: '09:00', frequency: 'WEEKLY', status: 'PLANNED', instructions: 'Demo seed schedule' });
  const completed = await findOrCreate(M.CollectionRequest, { householdId: household.id, description: 'Seeded completed collection' }, { providerId: green.id, collectionTeamId: team.id, preferredCollectionDate: dateOffset(-1), wasteCategory: 'GENERAL', status: 'COMPLETED' });
  const pending = await findOrCreate(M.CollectionRequest, { householdId: household2.id, description: 'Seeded pending collection' }, { providerId: green.id, preferredCollectionDate: dateOffset(2), wasteCategory: 'RECYCLABLE', status: 'SUBMITTED' });
  const missed = await findOrCreate(M.CollectionRequest, { householdId: household2.id, description: 'Seeded missed collection scenario' }, { providerId: green.id, collectionTeamId: team.id, preferredCollectionDate: dateOffset(-2), wasteCategory: 'GENERAL', status: 'MISSED' });
  for (const [request, status, notes, collectionDate] of [[completed, 'COMPLETED', 'Collection completed in demo seed data.', dateOffset(-1)], [pending, 'PENDING', null, dateOffset(2)], [missed, 'MISSED', 'Collection was missed in the demo scenario.', dateOffset(-2)]]) {
    await findOrCreate(M.CollectionRecord, { collectionRequestId: request.id }, { scheduleId: request.id === pending.id ? schedule.id : null, householdId: request.householdId, collectionTeamId: team.id, workerId: worker.id, collectionDate, status, notes, completionRemarks: status === 'COMPLETED' ? 'Waste collected successfully.' : null });
  }
  await findOrCreate(M.Complaint, { userId: resident2.id, description: 'Seeded missed collection complaint' }, { householdId: household2.id, collectionRequestId: missed.id, providerId: green.id, category: 'MISSED_COLLECTION', status: 'SUBMITTED' });
  console.log(`Seeded accounts: ${admin.email}, ${manager.email}, ${worker.email}, ${resident.email}`);
  console.log(`Demo password: ${process.env.DEMO_PASSWORD || 'ChangeMe!2026'}`);
}
function dateOffset(days) { const date = new Date(); date.setDate(date.getDate() + days); return date.toISOString().slice(0, 10); }
seed().then(() => M.sequelize.close()).catch(async (error) => { console.error(error); await M.sequelize.close(); process.exitCode = 1; });
