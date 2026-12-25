import { isAdmin } from '../lib/admin.js';
import { db, EndpointError } from 'sdk';
import { eq } from 'sdk/db';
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

  const account = await db.select({ createdAt: users.createdAt })
    .from(users).where(eq(users.telegramId, user.id)).get();

  return {
    firstName: user.first_name,
    lastName: user.last_name || null,
    username: user.username || null,
    photoUrl: user.photo_url?.startsWith('https://') ? user.photo_url : null,
    createdAt: account.createdAt.toISOString(),
    isAdmin: isAdmin(ctx),
  };
}
