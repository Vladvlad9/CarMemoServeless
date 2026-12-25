import { db } from 'sdk';
import { sql } from 'sdk/db';
import { ownerId, requireValid } from '../lib/serviceRecords.js';
import { preferences } from '../lib/preferences.js';
import { reminders, schedule } from '../lib/reminders.js';

export default async function (input, ctx) {
  const owner = ownerId(ctx);
  const current = await preferences(owner);
  if (input.action === 'reminders')
    return { items: current.enabled ? await reminders(owner, current) : [] };
  const { currency, accent, days, km, enabled, telegram } = input;
  requireValid(
    input.action === 'save' &&
      ['BYN', 'USD', 'EUR'].includes(currency) &&
      ['platinum', 'ocean', 'sunset', 'racing', 'violet', 'emerald'].includes(
        accent,
      ) &&
      [3, 7, 14, 30].includes(days) &&
      [250, 500, 1000, 2000].includes(km) &&
      typeof enabled === 'boolean' &&
      typeof telegram === 'boolean' &&
      (!telegram || enabled),
    'Проверьте настройки',
    'INVALID_SETTINGS',
  );
  const at = telegram
    ? current.telegram && current.nextCheck > Date.now() / 1000
      ? current.nextCheck
      : await schedule(owner)
    : null;
  await db.run(sql`UPDATE users SET currency=${currency},accent_color=${accent},
 mileage_reminder_days=${days},service_alert_km=${km},notifications_enabled=${Number(enabled)},
 telegram_reminders=${Number(telegram)},next_reminder_check=${at},updated_at=unixepoch()
 WHERE telegram_id=${owner}`);
  return { settings: await preferences(owner) };
}
