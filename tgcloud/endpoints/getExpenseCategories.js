import { db } from 'sdk';
import { ownerId } from '../lib/serviceRecords.js';

export default async function getExpenseCategories(_input, ctx) {
  ownerId(ctx);
  const categories =
    await db.all(`SELECT id,code,name,icon,sort_order AS sortOrder
    FROM expense_categories WHERE is_active=1 ORDER BY sort_order,id`);
  return { categories };
}
