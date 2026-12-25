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
  accentColor: text('accent_color').notNull().default('platinum'),
  serviceAlertKm: integer('service_alert_km').notNull().default(500),
  telegramReminders: boolean('telegram_reminders').notNull().default(false),
  nextReminderCheck: integer('next_reminder_check'),
  lastReminder: integer('last_reminder'),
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


export const serviceCategories = table('service_categories', {
    id: integer('id').primaryKey({ autoIncrement: true }),
    code: text('code').notNull().unique(),
    name: text('name').notNull(),
    icon: text('icon'),
    sortOrder: integer('sort_order').notNull().default(0),
}, (t) => ({
  positiveOrder: check(
    'chk_service_categories_sort_order',
    sql`${t.sortOrder} >= 0`
  ),
  nonEmptyName: check(
    'chk_service_categories_name',
    sql`length(trim(${t.name})) > 0`
  ),
}));

export const serviceRecords = table('service_records', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  vehicleId: integer('vehicle_id').notNull(),
  categoryId: integer('category_id').notNull(),
  previousRecordId: integer('previous_record_id'),
  title: text('title').notNull(),
  mileage: integer('mileage').notNull(),
  serviceDate: text('service_date').notNull(), // YYYY-MM-DD
  purchasedParts: text('purchased_parts'), // JSON snapshot of installed purchases
  partsCost: integer('parts_cost'), // Minor currency units
  laborCost: integer('labor_cost'),
  currency: text('currency'),
  notes: text('notes'),
  intervalKm: integer('interval_km'),
  intervalMonths: integer('interval_months'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`),
}, (t) => ({
  timeline: index('idx_service_records_vehicle_date').on(t.vehicleId, t.serviceDate),
  category: index('idx_service_records_vehicle_category').on(t.vehicleId, t.categoryId),
  successor: uniqueIndex('uidx_service_records_previous').on(t.previousRecordId),
  previous: check('chk_service_records_previous', sql`${t.previousRecordId} <> ${t.id}`),
  title: check('chk_service_records_title', sql`length(trim(${t.title})) > 0`),
  date: check('chk_service_records_date', sql`date(${t.serviceDate}, '+0 days') IS ${t.serviceDate}`),
  mileage: check('chk_service_records_mileage', sql`${t.mileage} >= 0`),
  parts: check('chk_service_records_parts_cost', sql`${t.partsCost} >= 0`),
  labor: check('chk_service_records_labor_cost', sql`${t.laborCost} >= 0`),
  currency: check('chk_service_records_currency', sql`
    (${t.partsCost} IS NULL AND ${t.laborCost} IS NULL)
    OR (${t.currency} IS NOT NULL AND length(trim(${t.currency})) > 0)
  `),
  distance: check('chk_service_records_interval_km', sql`${t.intervalKm} > 0`),
  months: check('chk_service_records_interval_months', sql`${t.intervalMonths} > 0`),
}));

export const shoppingLists = table('shopping_lists', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  vehicleId: integer('vehicle_id').notNull(),
  name: text('name').notNull(),
  currency: text('currency').notNull(),
  isArchived: boolean('is_archived').notNull().default(false),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`),
}, (t) => ({
  vehicle: index('idx_shopping_lists_vehicle').on(t.vehicleId, t.isArchived),
  name: check('chk_shopping_list_name', sql`length(trim(${t.name})) BETWEEN 1 AND 100`),
}));

export const spareParts = table('spare_parts', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  listId: integer('list_id').notNull(),
  serviceRecordId: integer('service_record_id'),
  name: text('name').notNull(),
  quantityMilli: integer('quantity_milli').notNull().default(1000), // 1000 = one unit
  unit: text('unit').notNull(),
  price: integer('price'), // Minor currency units per unit
  status: text('status').notNull().default('planned'),
  purchasedAt: integer('purchased_at', { mode: 'timestamp' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`),
}, (t) => ({
  list: index('idx_spare_parts_list').on(t.listId),
  name: check('chk_spare_parts_name', sql`length(trim(${t.name})) BETWEEN 1 AND 100`),
  quantity: check('chk_spare_parts_quantity', sql`${t.quantityMilli} > 0`),
  price: check('chk_spare_parts_price', sql`${t.price} >= 0`),
  status: check('chk_spare_parts_status', sql`${t.status} IN ('planned','purchased','installed')`),
}));

export const expenseCategories = table('expense_categories', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  icon: text('icon'),
  sortOrder: integer('sort_order').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
}, (t) => ({
  positiveOrder: check('chk_expense_categories_sort_order', sql`${t.sortOrder} >= 0`),
  nonEmptyName: check('chk_expense_categories_name', sql`length(trim(${t.name})) > 0`),
  nonEmptyCode: check('chk_expense_categories_code', sql`length(trim(${t.code})) > 0`),
}));

export const expenses = table('expenses', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  vehicleId: integer('vehicle_id').notNull(),
  categoryId: integer('category_id').notNull(),
  serviceRecordId: integer('service_record_id').unique(),
  sparePartId: integer('spare_part_id').unique(),
  amount: integer('amount').notNull(), // Minor currency units
  currency: text('currency').notNull(),
  deletedAt: integer('deleted_at', { mode: 'timestamp' }),
  expenseDate: text('expense_date').notNull(), // YYYY-MM-DD
  mileage: integer('mileage'),
  notes: text('notes'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`),
}, (t) => ({
  timeline: index('idx_expenses_vehicle_date').on(t.vehicleId, t.expenseDate),
  category: index('idx_expenses_vehicle_category').on(t.vehicleId, t.categoryId),
  source: check('chk_expenses_source', sql`${t.serviceRecordId} IS NULL OR ${t.sparePartId} IS NULL`),
  amount: check('chk_expenses_amount', sql`typeof(${t.amount}) = 'integer' AND ${t.amount} > 0`),
  currency: check('chk_expenses_currency', sql`${t.currency} IN ('BYN', 'EUR', 'USD')`),
  date: check('chk_expenses_date', sql`date(${t.expenseDate}, '+0 days') IS ${t.expenseDate}`),
  mileage: check('chk_expenses_mileage', sql`${t.mileage} >= 0`),
}));
