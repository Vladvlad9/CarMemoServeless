import { sql } from 'sdk/db';
import { ownerId, requireValid, validDate, validId } from './serviceRecords.js';

export function check(ok, message) {
  requireValid(ok, message, 'INVALID_EXPENSE');
}

export function currencyCode(value) {
  const code = typeof value === 'string' && value.toUpperCase();
  check(['BYN', 'EUR', 'USD'].includes(code), 'Выберите BYN, EUR или USD');
  return code;
}

export function expenseScope(
  { vehicleId, categoryId = null, currency = null, from = null, to = null },
  ctx,
) {
  const owner = ownerId(ctx);
  check(validId(vehicleId), 'Укажите автомобиль');
  check(categoryId === null || validId(categoryId), 'Проверьте категорию');
  check(
    [from, to].every((d) => d === null || validDate(d)) &&
      (!from || !to || from <= to),
    'Проверьте даты периода',
  );
  const code = currency === null ? null : currencyCode(currency);
  return sql`FROM expenses e JOIN vehicles v ON v.id=e.vehicle_id
    WHERE v.id=${vehicleId} AND v.user_id=${owner} AND v.is_archived=0 AND e.deleted_at IS NULL
    AND (${categoryId} IS NULL OR e.category_id=${categoryId})
    AND (${code} IS NULL OR e.currency=${code})
    AND (${from} IS NULL OR e.expense_date>=${from})
    AND (${to} IS NULL OR e.expense_date<=${to})`;
}

export function toExpense(row) {
  return {
    id: row.id,
    vehicleId: row.vehicle_id,
    categoryId: row.category_id,
    serviceRecordId: row.service_record_id,
    sparePartId: row.spare_part_id,
    amount: row.amount,
    currency: row.currency,
    expenseDate: row.expense_date,
    mileage: row.mileage,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
