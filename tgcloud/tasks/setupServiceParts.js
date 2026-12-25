import { db } from 'sdk';

// Install once after migrating both tables. Link parts in the service insert transaction.
export default async function setupServiceParts({ checkOnly = false } = {}) {
  const probe = await db.get(
    "SELECT json_group_array(value) AS ids FROM json_each('[1,2]')",
  );
  if (probe.ids !== '[1,2]') throw new Error('SQLite JSON unavailable');
  if (!checkOnly) {
    await db.run(`CREATE TRIGGER IF NOT EXISTS service_install_parts
      AFTER INSERT ON service_records WHEN NEW.purchased_parts IS NOT NULL BEGIN
        UPDATE spare_parts SET status='installed',service_record_id=NEW.id
        WHERE id IN (SELECT json_extract(value,'$.id') FROM json_each(NEW.purchased_parts))
          AND status='purchased' AND service_record_id IS NULL
          AND list_id IN (SELECT id FROM shopping_lists WHERE vehicle_id=NEW.vehicle_id AND is_archived=0);
        SELECT CASE WHEN changes() <> json_array_length(NEW.purchased_parts)
          THEN RAISE(ABORT,'Purchased parts unavailable') END;
      END`);
  }
  return await db.get(
    "SELECT count(*) AS installed FROM sqlite_master WHERE type='trigger' AND name='service_install_parts'",
  );
}
