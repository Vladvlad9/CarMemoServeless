import { db } from 'sdk';
import { sql } from 'sdk/db';
import { ownerId, validId, requireValid } from '../lib/serviceRecords.js';
import { check } from '../lib/expenses.js';

export default async function deleteExpense({ id, vehicleId }, ctx) {
  const owner = ownerId(ctx);
  check(validId(id) && validId(vehicleId), 'Укажите расход и автомобиль');
  const result = await db.run(sql`UPDATE expenses
    SET deleted_at=unixepoch(), updated_at=unixepoch()
    WHERE id=${id} AND deleted_at IS NULL AND vehicle_id IN (
      SELECT id FROM vehicles WHERE id=${vehicleId} AND user_id=${owner} AND is_archived=0
    ) RETURNING id`);
  requireValid(
    result.rows.length,
    'Расход недоступен или уже удалён',
    'EXPENSE_NOT_FOUND',
  );
  return result.rows[0];
}
