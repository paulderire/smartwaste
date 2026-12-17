const { Sequelize, DataTypes } = require('sequelize');
const path = require('node:path');
const fs = require('node:fs');
require('dotenv').config();

const dialect = process.env.DB_DIALECT || 'sqlite';
const storage = process.env.DB_STORAGE || path.resolve('database/swcms.sqlite');
if (dialect === 'sqlite') fs.mkdirSync(path.dirname(storage), { recursive: true });

const sequelize = dialect === 'sqlite'
  ? new Sequelize({ dialect, storage, logging: false })
  : dialect === 'postgres' && process.env.DATABASE_URL
    ? new Sequelize(process.env.DATABASE_URL, { dialect, logging: false, pool: { max: 10, min: 0, acquire: 30000, idle: 10000 } })
    : new Sequelize(process.env.DB_DATABASE, process.env.DB_USERNAME, process.env.DB_PASSWORD, {
      dialect, host: process.env.DB_HOST || '127.0.0.1', port: Number(process.env.DB_PORT || 3306),
      logging: false, pool: { max: 10, min: 0, acquire: 30000, idle: 10000 },
    });

const common = { timestamps: true, underscored: true };
const Role = sequelize.define('Role', { name: { type: DataTypes.STRING(40), unique: true, allowNull: false } }, { ...common, tableName: 'roles' });
const Provider = sequelize.define('Provider', {
  name: { type: DataTypes.STRING, allowNull: false }, registrationNumber: { type: DataTypes.STRING, unique: true, field: 'registration_number' },
  contactPerson: { type: DataTypes.STRING, allowNull: false, field: 'contact_person' }, phone: { type: DataTypes.STRING(40), allowNull: false },
  email: { type: DataTypes.STRING, unique: true }, address: DataTypes.STRING, status: { type: DataTypes.BOOLEAN, defaultValue: true },
}, { ...common, tableName: 'providers' });
const User = sequelize.define('User', {
  name: { type: DataTypes.STRING, allowNull: false }, email: { type: DataTypes.STRING, unique: true, allowNull: false },
  phone: DataTypes.STRING(40), password: { type: DataTypes.STRING, allowNull: false }, isActive: { type: DataTypes.BOOLEAN, defaultValue: true, field: 'is_active' },
}, { ...common, tableName: 'users', defaultScope: { attributes: { exclude: ['password'] } }, scopes: { withPassword: { attributes: { include: ['password'] } } } });
const ServiceArea = sequelize.define('ServiceArea', {
  province: { type: DataTypes.STRING(100), defaultValue: 'Kigali City' }, district: { type: DataTypes.STRING(100), allowNull: false },
  sector: { type: DataTypes.STRING(100), allowNull: false }, cell: DataTypes.STRING(100), village: DataTypes.STRING(100),
  isActive: { type: DataTypes.BOOLEAN, defaultValue: true, field: 'is_active' },
}, { ...common, tableName: 'service_areas' });
const Household = sequelize.define('Household', {
  name: { type: DataTypes.STRING, allowNull: false }, reference: { type: DataTypes.STRING, unique: true, allowNull: false },
  physicalAddress: { type: DataTypes.TEXT, allowNull: false, field: 'physical_address' }, status: { type: DataTypes.STRING(30), defaultValue: 'ACTIVE' },
}, { ...common, tableName: 'households' });
const CollectionTeam = sequelize.define('CollectionTeam', {
  name: { type: DataTypes.STRING, allowNull: false }, code: { type: DataTypes.STRING(80), allowNull: false },
  isActive: { type: DataTypes.BOOLEAN, defaultValue: true, field: 'is_active' },
}, { ...common, tableName: 'collection_teams', indexes: [{ unique: true, fields: ['provider_id', 'code'] }] });
const TeamMember = sequelize.define('TeamMember', {
  collectionTeamId: { type: DataTypes.INTEGER, allowNull: false, field: 'collection_team_id' },
  userId: { type: DataTypes.INTEGER, allowNull: false, field: 'user_id' },
  isActive: { type: DataTypes.BOOLEAN, defaultValue: true, field: 'is_active' },
}, { ...common, tableName: 'team_members', indexes: [{ unique: true, fields: ['collection_team_id', 'user_id'] }] });
const ProviderServiceArea = sequelize.define('ProviderServiceArea', {
  providerId: { type: DataTypes.INTEGER, allowNull: false, field: 'provider_id' },
  serviceAreaId: { type: DataTypes.INTEGER, allowNull: false, field: 'service_area_id' },
}, { ...common, tableName: 'provider_service_area', indexes: [{ unique: true, fields: ['provider_id', 'service_area_id'] }] });
const CollectionSchedule = sequelize.define('CollectionSchedule', {
  collectionDate: { type: DataTypes.DATEONLY, allowNull: false, field: 'collection_date' }, plannedTime: { type: DataTypes.TIME, field: 'planned_time' },
  frequency: { type: DataTypes.STRING(20), allowNull: false }, status: { type: DataTypes.STRING(30), defaultValue: 'PLANNED' }, instructions: DataTypes.TEXT,
}, { ...common, tableName: 'collection_schedules' });
const CollectionRequest = sequelize.define('CollectionRequest', {
  preferredCollectionDate: { type: DataTypes.DATEONLY, allowNull: false, field: 'preferred_collection_date' },
  wasteCategory: { type: DataTypes.STRING(50), allowNull: false, field: 'waste_category' }, description: DataTypes.TEXT,
  estimatedVolume: { type: DataTypes.DECIMAL(8, 2), field: 'estimated_volume' }, specialInstructions: { type: DataTypes.TEXT, field: 'special_instructions' },
  status: { type: DataTypes.STRING(30), defaultValue: 'SUBMITTED' },
}, { ...common, tableName: 'collection_requests' });
const CollectionRecord = sequelize.define('CollectionRecord', {
  collectionDate: { type: DataTypes.DATEONLY, allowNull: false, field: 'collection_date' }, actualTime: { type: DataTypes.TIME, field: 'actual_time' },
  status: { type: DataTypes.STRING(30), defaultValue: 'PENDING' }, notes: DataTypes.TEXT,
  completionRemarks: { type: DataTypes.TEXT, field: 'completion_remarks' },
}, { ...common, tableName: 'collection_records' });
const Complaint = sequelize.define('Complaint', {
  category: { type: DataTypes.STRING(40), allowNull: false }, description: { type: DataTypes.TEXT, allowNull: false },
  status: { type: DataTypes.STRING(30), defaultValue: 'SUBMITTED' }, resolutionNotes: { type: DataTypes.TEXT, field: 'resolution_notes' },
  resolvedAt: { type: DataTypes.DATE, field: 'resolved_at' },
}, { ...common, tableName: 'complaints' });
const RevokedToken = sequelize.define('RevokedToken', { jti: { type: DataTypes.STRING(64), unique: true, allowNull: false }, expiresAt: { type: DataTypes.DATE, allowNull: false, field: 'expires_at' } }, { ...common, tableName: 'revoked_tokens' });

User.belongsTo(Role, { as: 'role', foreignKey: { name: 'roleId', field: 'role_id', allowNull: false } });
Role.hasMany(User, { foreignKey: { name: 'roleId', field: 'role_id' } });
User.belongsTo(Provider, { as: 'provider', foreignKey: { name: 'providerId', field: 'provider_id' } });
Provider.hasMany(User, { as: 'users', foreignKey: { name: 'providerId', field: 'provider_id' } });
Provider.belongsToMany(ServiceArea, { through: ProviderServiceArea, as: 'serviceAreas', foreignKey: 'providerId', otherKey: 'serviceAreaId' });
ServiceArea.belongsToMany(Provider, { through: ProviderServiceArea, as: 'providers', foreignKey: 'serviceAreaId', otherKey: 'providerId' });
Household.belongsTo(User, { as: 'resident', foreignKey: { name: 'userId', field: 'user_id', allowNull: false } });
User.hasMany(Household, { as: 'households', foreignKey: { name: 'userId', field: 'user_id' } });
Household.belongsTo(ServiceArea, { as: 'serviceArea', foreignKey: { name: 'serviceAreaId', field: 'service_area_id', allowNull: false } });
ServiceArea.hasMany(Household, { as: 'households', foreignKey: { name: 'serviceAreaId', field: 'service_area_id' } });
CollectionTeam.belongsTo(Provider, { as: 'provider', foreignKey: { name: 'providerId', field: 'provider_id', allowNull: false } });
Provider.hasMany(CollectionTeam, { as: 'teams', foreignKey: { name: 'providerId', field: 'provider_id' } });
CollectionTeam.belongsToMany(User, { as: 'members', through: TeamMember, foreignKey: 'collectionTeamId', otherKey: 'userId' });
User.belongsToMany(CollectionTeam, { as: 'teams', through: TeamMember, foreignKey: 'userId', otherKey: 'collectionTeamId' });
CollectionSchedule.belongsTo(Provider, { as: 'provider', foreignKey: { name: 'providerId', field: 'provider_id', allowNull: false } });
CollectionSchedule.belongsTo(ServiceArea, { as: 'serviceArea', foreignKey: { name: 'serviceAreaId', field: 'service_area_id', allowNull: false } });
CollectionSchedule.belongsTo(CollectionTeam, { as: 'team', foreignKey: { name: 'collectionTeamId', field: 'collection_team_id', allowNull: false } });
CollectionRequest.belongsTo(Household, { as: 'household', foreignKey: { name: 'householdId', field: 'household_id', allowNull: false } });
CollectionRequest.belongsTo(Provider, { as: 'provider', foreignKey: { name: 'providerId', field: 'provider_id', allowNull: false } });
CollectionRequest.belongsTo(CollectionTeam, { as: 'team', foreignKey: { name: 'collectionTeamId', field: 'collection_team_id' } });
CollectionRecord.belongsTo(CollectionRequest, { as: 'request', foreignKey: { name: 'collectionRequestId', field: 'collection_request_id', allowNull: false } });
CollectionRecord.belongsTo(CollectionSchedule, { as: 'schedule', foreignKey: { name: 'scheduleId', field: 'schedule_id' } });
CollectionRecord.belongsTo(Household, { as: 'household', foreignKey: { name: 'householdId', field: 'household_id', allowNull: false } });
CollectionRecord.belongsTo(CollectionTeam, { as: 'team', foreignKey: { name: 'collectionTeamId', field: 'collection_team_id', allowNull: false } });
CollectionRecord.belongsTo(User, { as: 'worker', foreignKey: { name: 'workerId', field: 'worker_id', allowNull: false } });
Complaint.belongsTo(User, { as: 'resident', foreignKey: { name: 'userId', field: 'user_id', allowNull: false } });
Complaint.belongsTo(Household, { as: 'household', foreignKey: { name: 'householdId', field: 'household_id', allowNull: false } });
Complaint.belongsTo(CollectionRequest, { as: 'request', foreignKey: { name: 'collectionRequestId', field: 'collection_request_id' } });
Complaint.belongsTo(Provider, { as: 'provider', foreignKey: { name: 'providerId', field: 'provider_id', allowNull: false } });

module.exports = { sequelize, Role, Provider, ServiceArea, ProviderServiceArea, User, Household, CollectionTeam, TeamMember, CollectionSchedule, CollectionRequest, CollectionRecord, Complaint, RevokedToken };
