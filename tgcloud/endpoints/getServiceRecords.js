import { db } from 'sdk';
import { sql } from 'sdk/db';
import { ownerId, requireValid, validId, validDate, toRecord } from '../lib/serviceRecords.js';

export default async function getServiceRecords({ vehicleId, categoryId = null, before }, ctx) {
  const owner = ownerId(ctx);
  requireValid(validId(vehicleId), 'Укажите автомобиль');
  requireValid(categoryId === null || validId(categoryId), 'Проверьте категорию');
  requireValid(before == null || (validDate(before.serviceDate) && validId(before.id)), 'Проверьте страницу истории');
  const rows = await db.all(sql`SELECT r.* FROM service_records r
    JOIN vehicles v ON v.id = r.vehicle_id
    WHERE v.id = ${vehicleId} AND v.user_id = ${owner} AND v.is_archived = 0
      AND (${categoryId} IS NULL OR r.category_id = ${categoryId})
      AND (${before?.id ?? null} IS NULL OR
        (r.service_date, r.id) < (${before?.serviceDate ?? null}, ${before?.id ?? null}))
    ORDER BY r.service_date DESC, r.id DESC LIMIT 21`);
  const records = rows.slice(0, 20).map(toRecord);
  const last = records[19];
  return { records, next: rows.length > 20 ? { serviceDate: last.serviceDate, id: last.id } : null };
}
