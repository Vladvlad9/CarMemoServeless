import { db } from 'sdk';
import { sql } from 'sdk/db';
import { ownerId, requireValid, validId } from '../lib/serviceRecords.js';

export default async function getServiceIntervals({ vehicleId }, ctx) {
  const owner = ownerId(ctx);
  requireValid(validId(vehicleId), 'Укажите автомобиль');
  const rows = await db.all(sql`
    SELECT r.id, r.title, c.code AS category, r.mileage, r.interval_km AS intervalKm,
           successor.id AS successorId
    FROM service_records r
    JOIN vehicles v ON v.id = r.vehicle_id
    JOIN service_categories c ON c.id = r.category_id
    LEFT JOIN service_records successor ON successor.previous_record_id = r.id
    WHERE v.id = ${vehicleId} AND v.user_id = ${owner} AND v.is_archived = 0
    ORDER BY r.service_date DESC, r.id DESC
  `);

  // Independent entries from the form have no explicit predecessor.
  // SQLite lower() does not fold Cyrillic, so compare titles here.
  const seen = new Set();
  const intervals = [];
  for (const { successorId, ...row } of rows) {
    const key = row.category + ':' + row.title.trim().replace(/\s+/g, ' ').toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    if (!successorId && row.intervalKm > 0) intervals.push(row);
  }
  return { intervals };
}
