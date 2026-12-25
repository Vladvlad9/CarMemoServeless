import { db } from 'sdk';
import { sql } from 'sdk/db';
import { ownerId, validDate, validId } from '../lib/serviceRecords.js';
import { check, currencyCode, toExpense } from '../lib/expenses.js';

export default async function createExpense(input, ctx) {
  const owner = ownerId(ctx);
  const {
    vehicleId,
    categoryId,
    amount,
    expenseDate,
    mileage = null,
    notes = null,
    serviceRecordId = null,
    sparePartId = null,
  } = input;
  check(
    validId(vehicleId) && validId(categoryId),
    'Укажите автомобиль и категорию',
  );
  check(
    Number.isSafeInteger(amount) && amount > 0,
    'Укажите положительную сумму в копейках или центах',
  );
  const currency = currencyCode(input.currency);
  check(validDate(expenseDate), 'Укажите дату в формате ГГГГ-ММ-ДД');
  check(
    mileage === null ||
      (Number.isInteger(mileage) && mileage >= 0 && mileage <= 9999999),
    'Проверьте пробег',
  );
  check(
    notes === null || (typeof notes === 'string' && notes.length <= 2000),
    'Комментарий до 2000 символов',
  );
  check(
    [serviceRecordId, sparePartId].every((id) => id === null || validId(id)) &&
      !(serviceRecordId && sparePartId),
    'Укажите один источник расхода',
  );

  const result = await db.run(sql`INSERT INTO expenses
 (vehicle_id,category_id,amount,currency,expense_date,mileage,notes,service_record_id,spare_part_id)
 SELECT v.id,c.id,${amount},${currency},${expenseDate},${mileage},${notes?.trim() || null},${serviceRecordId},${sparePartId}
 FROM vehicles v JOIN expense_categories c ON c.id=${categoryId} AND c.is_active=1
 WHERE v.id=${vehicleId} AND v.user_id=${owner} AND v.is_archived=0
 AND (${serviceRecordId} IS NULL OR (c.code='service' AND EXISTS (
   SELECT 1 FROM service_records r WHERE r.id=${serviceRecordId} AND r.vehicle_id=v.id
   AND (r.currency IS NULL OR r.currency=${currency}))))
 AND (${sparePartId} IS NULL OR (c.code='parts' AND EXISTS (
   SELECT 1 FROM spare_parts p JOIN shopping_lists l ON l.id=p.list_id
   WHERE p.id=${sparePartId} AND l.vehicle_id=v.id AND l.currency=${currency}
   AND p.status IN ('purchased','installed'))))
 ON CONFLICT DO NOTHING RETURNING *`);
  check(
    result.rows.length,
    'Проверьте автомобиль, категорию и источник расхода. Возможно, расход уже записан.',
  );
  return { expense: toExpense(result.rows[0]) };
}
