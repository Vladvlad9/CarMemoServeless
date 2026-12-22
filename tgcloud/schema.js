import { table, integer, text, boolean, check, sql } from 'sdk/db';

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
