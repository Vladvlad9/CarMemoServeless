import { isAdmin } from '../lib/admin.js';
import { db, EndpointError } from 'sdk';
import { users } from '../schema.js';

export default async function ensureUser(_input, ctx) {
  const user = ctx.initData?.user;
  if (!Number.isSafeInteger(user?.id) || user.id <= 0 || !user.first_name) {
    throw new EndpointError('Откройте приложение через Telegram', { code: 'USER_REQUIRED' });
  }

  await db.insert(users).values({
    telegramId: user.id,
    firstName: user.first_name,
    lastName: user.last_name ?? null,
    username: user.username ?? null,
    languageCode: user.language_code || 'ru',
  }).onConflictDoNothing({ target: users.telegramId }).run();

  return { firstName: user.first_name, isAdmin: isAdmin(ctx) };
}
