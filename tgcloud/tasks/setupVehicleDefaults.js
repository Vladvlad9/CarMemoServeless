import { db } from 'sdk';

// Keep the unique active default while changing vehicles in one statement.
export default async function setupVehicleDefaults() {
  await db.run(`CREATE TRIGGER IF NOT EXISTS vehicles_choose_default
    BEFORE UPDATE OF is_default ON vehicles
    WHEN NEW.is_default=1 AND NEW.is_archived=0 AND OLD.is_default=0 BEGIN
      UPDATE vehicles SET is_default=0, updated_at=unixepoch()
      WHERE user_id=NEW.user_id AND is_default=1 AND id<>NEW.id;
    END`);
  await db.run(`CREATE TRIGGER IF NOT EXISTS vehicles_archive_default
    AFTER UPDATE OF is_archived ON vehicles
    WHEN NEW.is_archived=1 AND OLD.is_default=1 BEGIN
      UPDATE vehicles SET is_default=1, updated_at=unixepoch()
      WHERE id=(SELECT max(id) FROM vehicles WHERE user_id=NEW.user_id AND is_archived=0);
    END`);
  return db.get(
    "SELECT count(*) AS installed FROM sqlite_master WHERE type='trigger' AND name IN ('vehicles_choose_default','vehicles_archive_default')",
  );
}
