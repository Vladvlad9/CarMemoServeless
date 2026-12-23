import { table, blob, integer, text, boolean, index, uniqueIndex, check, sql } from 'sdk/db';

export const users = table('users', {
  telegramId: integer('telegram_id').primaryKey(),
  username: text('username'),
  firstName: text('first_name').notNull(),
  lastName: text('last_name'),
  languageCode: text('language_code').notNull().default('ru'),
  currency: text('currency').notNull().default('EUR'),
  distanceUnit: text('distance_unit').notNull().default('km'),
  timezone: text('timezone'),
  notificationsEnabled: boolean('notifications_enabled').notNull().default(true),
  mileageReminderDays: integer('mileage_reminder_days').notNull().default(7),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`),
  lastActiveAt: integer('last_active_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`),
}, (t) => ({
  unit: check('chk_users_distance_unit', sql`${t.distanceUnit} in ('km', 'mi')`),
  reminder: check('chk_users_reminder_days', sql`${t.mileageReminderDays} > 0`),
}));

export const vehicles = table('vehicles', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userId: integer('user_id').notNull(), // users.telegram_id, enforced by the application
  brand: text('brand').notNull(),
  model: text('model').notNull(),
  year: integer('year').notNull(),
  color: text('color'),
  photoId: text('photo_id'),

  fuelType: text('fuel_type'),
  engineCapacity: integer('engine_capacity'), // cm³
  engineCode: text('engine_code'),
  horsepower: integer('horsepower'),
  transmission: text('transmission'),
  driveType: text('drive_type'),
  bodyType: text('body_type'),

  mileage: integer('mileage').notNull(), // km
  mileageUpdatedAt: integer('mileage_updated_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`),
  purchaseDate: text('purchase_date'), // YYYY-MM-DD
  purchaseMileage: integer('purchase_mileage'), // km
  purchasePrice: integer('purchase_price'), // minor currency units
  purchaseCurrency: text('purchase_currency'),

  isDefault: boolean('is_default').notNull().default(false),
  isArchived: boolean('is_archived').notNull().default(false),
  notes: text('notes'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`),
}, (t) => ({
  owner: index('idx_vehicles_user').on(t.userId),
  primaryVehicle: uniqueIndex('uidx_vehicles_default').on(t.userId).where(sql`${t.isDefault} = 1`),
  activeDefault: check('chk_vehicles_default', sql`${t.isDefault} = 0 or ${t.isArchived} = 0`),
  mileage: check('chk_vehicles_mileage', sql`${t.mileage} >= 0`),
  purchaseMileage: check('chk_vehicles_purchase_mileage', sql`${t.purchaseMileage} >= 0`),
  price: check('chk_vehicles_price', sql`${t.purchasePrice} >= 0`),
}));

// One compressed JPEG per car. Ownership is checked through vehicles.
export const vehiclePhotos = table('vehicle_photos', {
  vehicleId: integer('vehicle_id').primaryKey(),
  image: blob('image').notNull(),
  attribution: text('attribution'), // Wikimedia Commons credit, null for personal uploads
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`),
}, (t) => ({
  size: check('chk_photo_size', sql`length(${t.image}) between 4 and 45000`),
}));

export const mileageHistory = table('mileage_history', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  vehicleId: integer('vehicle_id').notNull(),
  mileage: integer('mileage').notNull(), // km
  source: text('source').notNull(),
  recordedAt: integer('recorded_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`),
}, (t) => ({
  timeline: index('idx_mileage_history_vehicle_time').on(t.vehicleId, t.recordedAt, t.id),
  mileage: check('chk_history_mileage', sql`${t.mileage} >= 0`),
  source: check('chk_history_source', sql`${t.source} in ('initial', 'manual', 'service', 'bot')`),
}));
