import { db } from 'sdk';
import { sql } from 'sdk/db';

export async function preferences(owner) {
  const row =
    await db.get(sql`SELECT currency,accent_color AS accent,mileage_reminder_days AS days,
 service_alert_km AS km,notifications_enabled AS enabled,telegram_reminders AS telegram,
 next_reminder_check AS nextCheck,created_at AS createdAt FROM users WHERE telegram_id=${owner}`);
  return { ...row, enabled: !!row.enabled, telegram: !!row.telegram };
}
