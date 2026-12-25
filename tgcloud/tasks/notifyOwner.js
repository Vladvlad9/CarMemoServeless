import { api, db } from 'sdk';
import { sql } from 'sdk/db';
import { preferences } from '../lib/preferences.js';
import { reminders, schedule } from '../lib/reminders.js';

export default async function ({ owner, at }) {
  const settings = await preferences(owner);
  if (
    !settings.enabled ||
    !settings.telegram ||
    settings.nextCheck !== at ||
    at > Date.now() / 1000
  )
    return;
  const next = await schedule(owner);
  const claim = await db.run(sql`UPDATE users SET next_reminder_check=${next}
 WHERE telegram_id=${owner} AND telegram_reminders=1 AND notifications_enabled=1 AND next_reminder_check=${at}
 RETURNING last_reminder`);
  if (!claim.rows.length) return;
  const items = await reminders(owner, settings);
  if (!items.length || claim.rows[0].last_reminder > at - settings.days * 86400)
    return;
  const current = await preferences(owner);
  if (!current.enabled || !current.telegram || current.nextCheck !== next)
    return;
  const text = items
    .slice(0, 10)
    .map((i) => i.car + ' · ' + i.text)
    .join('\n');
  try {
    await api.sendMessage({
      chat_id: owner,
      text: 'CarMemo · Напоминания\n\n' + text,
    });
    await db.run(
      sql`UPDATE users SET last_reminder=${at} WHERE telegram_id=${owner}`,
    );
  } catch (e) {
    if (e.code !== 403) throw e;
    await db.run(
      sql`UPDATE users SET telegram_reminders=0,next_reminder_check=NULL WHERE telegram_id=${owner} AND next_reminder_check=${next}`,
    );
  }
}
