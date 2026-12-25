import { db } from 'sdk';
import { sql } from 'sdk/db';
import { ownerId, requireValid, validId, toRecord } from '../lib/serviceRecords.js';

export default async function getServiceRecord({ id }, ctx) {
  const owner = ownerId(ctx);
  requireValid(validId(id), 'Укажите запись');
  const row = await db.get(sql`SELECT r.* FROM service_records r
    JOIN vehicles v ON v.id = r.vehicle_id
    WHERE r.id = ${id} AND v.user_id = ${owner} AND v.is_archived = 0`);
  requireValid(row, 'Запись не найдена', 'SERVICE_NOT_FOUND');
  return { record: toRecord(row) };
}
