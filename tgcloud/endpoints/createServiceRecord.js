import { db } from 'sdk';
import { sql } from 'sdk/db';
import { ownerId, requireValid, validId, toRecord, validateRecord } from '../lib/serviceRecords.js';

export default async function createServiceRecord(input, ctx) {
  const owner = ownerId(ctx);
  validateRecord(input);
  const { vehicleId, categoryId, previousRecordId = null, title, mileage, serviceDate,
    partsCost = null, laborCost = null, currency, notes, intervalKm = null, intervalMonths = null } = input;

  const { purchasedPartIds = [] } = input;
  requireValid(Array.isArray(purchasedPartIds) && purchasedPartIds.every(validId)
    && new Set(purchasedPartIds).size === purchasedPartIds.length, 'Проверьте выбранные запчасти');
  const requested = JSON.stringify(purchasedPartIds);
  const total = (partsCost ?? 0) + (laborCost ?? 0);
  requireValid(Number.isSafeInteger(total), 'Проверьте общую стоимость');
  requireValid(!total || ['BYN','EUR','USD'].includes(currency?.toUpperCase()),
    'Для учёта расходов выберите BYN, EUR или USD');

  // Check ownership and the previous link in the same statement as the insert.
  // A new row can only point to an existing row, so inserts cannot create cycles.
  const result = await db.run(sql`INSERT INTO service_records
    (vehicle_id, category_id, previous_record_id, title, mileage, service_date,
     parts_cost, labor_cost, currency, notes, interval_km, interval_months, purchased_parts)
    SELECT v.id, c.id, ${previousRecordId}, ${title.trim()}, ${mileage}, ${serviceDate},
      ${partsCost}, ${laborCost}, ${currency?.toUpperCase() ?? null}, ${notes?.trim() || null},
      ${intervalKm}, ${intervalMonths}, CASE WHEN selected.n>0 THEN selected.snapshot END
    FROM vehicles v JOIN service_categories c ON c.id = ${categoryId}
    CROSS JOIN (
      SELECT count(*) AS n, json_group_array(json_object(
        'id',sp.id,'name',sp.name,'quantityMilli',sp.quantity_milli,'unit',sp.unit,'listName',l.name
      )) AS snapshot
      FROM spare_parts sp JOIN shopping_lists l ON l.id=sp.list_id
      WHERE sp.id IN (SELECT value FROM json_each(${requested}))
        AND l.vehicle_id=${vehicleId} AND l.is_archived=0
        AND sp.status='purchased' AND sp.service_record_id IS NULL
    ) selected
    WHERE selected.n=${purchasedPartIds.length} AND v.id = ${vehicleId} AND v.user_id = ${owner} AND v.is_archived = 0
      AND (${previousRecordId} IS NULL OR EXISTS (
        SELECT 1 FROM service_records p WHERE p.id = ${previousRecordId}
          AND p.vehicle_id = v.id AND p.category_id = c.id
          AND p.service_date <= ${serviceDate} AND p.mileage <= ${mileage}
      ))
    ON CONFLICT(previous_record_id) DO NOTHING RETURNING *`);
  requireValid(result.rows.length, purchasedPartIds.length ? 'Проверьте данные обслуживания и обновите список купленных запчастей.' : 'Проверьте автомобиль, категорию и предыдущую запись. Возможно, работу уже повторили.',
    'SERVICE_LINK_INVALID');
  return { record: toRecord(result.rows[0]) };
}
