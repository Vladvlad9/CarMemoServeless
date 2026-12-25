import { isAdmin } from '../lib/admin.js';
import { db, EndpointError } from 'sdk';
import { preferences } from '../lib/preferences.js';
import { schedule } from '../lib/reminders.js';
import { sql } from 'sdk/db';
import { users } from '../schema.js';

export default async function ensureUser(_input, ctx) {
  const user = ctx.initData?.user;
  if (!Number.isSafeInteger(user?.id) || user.id <= 0 || !user.first_name) {
    throw new EndpointError('Откройте приложение через Telegram', {
      code: 'USER_REQUIRED',
    });
  }

  await db
    .insert(users)
    .values({
      telegramId: user.id,
      firstName: user.first_name,
      lastName: user.last_name ?? null,
      username: user.username ?? null,
      languageCode: user.language_code || 'ru',
    })
    .onConflictDoNothing({ target: users.telegramId })
    .run();

  const { createdAt, nextCheck, ...settings } = await preferences(user.id);
  // Resume an interrupted task chain when an opted-in owner returns.
  if (
    settings.enabled &&
    settings.telegram &&
    nextCheck < Date.now() / 1000 - 3600
  ) {
    try {
      const at = await schedule(user.id);
      await db.run(sql`UPDATE users SET next_reminder_check=${at} WHERE telegram_id=${user.id}
        AND telegram_reminders=1 AND next_reminder_check IS ${nextCheck}`);
    } catch {
      // A temporary queue error should not prevent opening the garage.
    }
  }
  return {
    firstName: user.first_name,
    lastName: user.last_name || null,
    username: user.username || null,
    photoUrl: user.photo_url?.startsWith('https://') ? user.photo_url : null,
    createdAt: new Date(createdAt * 1000).toISOString(),
    settings,
    isAdmin: isAdmin(ctx),
  };
}
