import { db } from 'sdk';

export default async function checkMileageHistory() {
  return await db.get(`SELECT
    (SELECT count(*) FROM sqlite_master WHERE type='trigger'
      AND name IN ('vehicles_initial_mileage','vehicles_manual_mileage')) AS triggers,
    (SELECT count(*) FROM mileage_history) AS readings,
    (SELECT count(*) FROM vehicles v WHERE v.mileage IS NOT
      (SELECT h.mileage FROM mileage_history h WHERE h.vehicle_id=v.id ORDER BY h.id DESC LIMIT 1)) AS mismatches`);
}
