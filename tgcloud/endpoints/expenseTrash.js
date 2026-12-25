import { db } from 'sdk';
import { sql } from 'sdk/db';
import { ownerId, validId } from '../lib/serviceRecords.js';
import { check } from '../lib/expenses.js';
export default async function ({ action, id, before = null }, ctx) {
  const owner = ownerId(ctx);
  if (action === 'restore') {
    check(validId(id), 'Выберите расход');
    const result =
      await db.run(sql`UPDATE expenses SET deleted_at=NULL, updated_at=unixepoch()
    WHERE id=${id} AND deleted_at IS NOT NULL AND vehicle_id IN
    (SELECT id FROM vehicles WHERE user_id=${owner} AND is_archived=0) RETURNING id`);
    check(
      result.rows.length,
      'Расход недоступен. Проверьте архив автомобилей.',
    );
    return result.rows[0];
  }
  check(
    action === 'list' && (before === null || validId(before)),
    'Проверьте страницу',
  );
  const rows =
    await db.all(sql`SELECT e.id,e.amount,e.currency,e.expense_date AS date,e.notes,c.name AS category,
 v.brand,v.model,v.is_archived AS archived FROM expenses e JOIN vehicles v ON e.vehicle_id=v.id
 JOIN expense_categories c ON c.id=e.category_id WHERE v.user_id=${owner} AND e.deleted_at IS NOT NULL
 AND (${before} IS NULL OR e.id<${before}) ORDER BY e.id DESC LIMIT 21`);
  return {
    items: rows.slice(0, 20),
    next: rows.length > 20 ? rows[19].id : null,
  };
}
