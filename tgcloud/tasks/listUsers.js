import { db } from 'sdk';
import { desc } from 'sdk/db';
import { users } from '../schema.js';

export default async function listUsers({ page = 1 } = {}) {
  if (!Number.isSafeInteger(page) || page < 1) throw new Error('Invalid page');
  return await db.select({
    telegramId: users.telegramId,
    firstName: users.firstName,
    username: users.username,
    createdAt: users.createdAt,
  }).from(users).orderBy(desc(users.createdAt), desc(users.telegramId))
    .limit(20).offset((page - 1) * 20).all();
}
