import { db } from 'sdk';
import { users } from '../schema.js';

export default async function countUsers() {
  return { total: await db.$count(users) };
}
