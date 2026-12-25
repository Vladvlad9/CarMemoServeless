import { db } from 'sdk';
import { ownerId } from '../lib/serviceRecords.js';

export default async function getServiceCategories(_input, ctx) {
  ownerId(ctx);
  const categories = await db.all(`SELECT id, code, name, icon, sort_order AS sortOrder
    FROM service_categories ORDER BY sort_order, id`);
  return { categories };
}
