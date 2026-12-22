import { db, EndpointError } from 'sdk';
import { desc } from 'sdk/db';
import { users } from '../schema.js';
import { isAdmin } from '../lib/admin.js';

export default async function adminUsers(input, ctx) {
  if (!isAdmin(ctx)) {
    throw new EndpointError('Доступ запрещён', { code: 'FORBIDDEN' });
  }

  const page = input.page ?? 1;
  const size = 20;
  const offset = (page - 1) * size;
  if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(offset)) {
    throw new EndpointError('Некорректная страница', { code: 'INVALID_PAGE' });
  }

  const total = await db.$count(users);
  const rows = await db.select({
    telegramId: users.telegramId,
    firstName: users.firstName,
    lastName: users.lastName,
    username: users.username,
    createdAt: users.createdAt,
  }).from(users).orderBy(desc(users.createdAt), desc(users.telegramId))
    .limit(size).offset(offset).all();

  return {
    total,
    pages: Math.max(1, Math.ceil(total / size)),
    rows: rows.map(row => ({ ...row, createdAt: row.createdAt.toISOString() })),
  };
}
