import { db } from 'sdk';

// Run once via tgcloud run tasks/setupMileageHistory after migrating the schema.
export default async function setupMileageHistory() {
  await db.run(`CREATE TRIGGER IF NOT EXISTS vehicles_initial_mileage
    AFTER INSERT ON vehicles BEGIN
      INSERT INTO mileage_history(vehicle_id, mileage, source, recorded_at)
      VALUES (NEW.id, NEW.mileage, 'initial', NEW.mileage_updated_at);
    END`);
  await db.run(`CREATE TRIGGER IF NOT EXISTS vehicles_manual_mileage
    AFTER UPDATE OF mileage ON vehicles WHEN NEW.mileage <> OLD.mileage BEGIN
      INSERT INTO mileage_history(vehicle_id, mileage, source, recorded_at)
      VALUES (NEW.id, NEW.mileage, 'manual', NEW.mileage_updated_at);
    END`);
  const result = await db.run(`INSERT INTO mileage_history(vehicle_id, mileage, source, recorded_at)
    SELECT v.id, v.mileage, 'initial', v.mileage_updated_at FROM vehicles v
    WHERE NOT EXISTS (SELECT 1 FROM mileage_history h WHERE h.vehicle_id = v.id)`);
  return { initialized: result.rowsAffected };
}
