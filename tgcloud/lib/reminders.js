import { db, tasks } from 'sdk';
import { sql } from 'sdk/db';

export async function reminders(owner, settings) {
  const rows =
    await db.all(sql`SELECT v.id,v.brand,v.model,v.mileage,v.mileage_updated_at,
    s.title,s.category_id,s.interval_km,s.mileage AS start,s.interval_months,s.service_date,
    next.id AS successor
    FROM vehicles v LEFT JOIN service_records s ON v.id=s.vehicle_id
    LEFT JOIN service_records next ON next.previous_record_id=s.id
    WHERE v.user_id=${owner} AND v.is_archived=0
    ORDER BY v.id,s.service_date DESC,s.id DESC`);
  const result = [];
  const seen = new Set();
  const now = Date.now();
  let vehicle;
  for (const r of rows) {
    if (vehicle !== r.id) {
      vehicle = r.id;
      if (now / 1000 - r.mileage_updated_at >= settings.days * 86400)
        result.push({
          vehicleId: r.id,
          car: r.brand + ' ' + r.model,
          text: 'Пора обновить пробег',
        });
    }
    if (!r.title) continue;
    const key = [
      r.id,
      r.category_id,
      r.title.trim().replace(/\s+/g, ' ').toLowerCase(),
    ].join(':');
    if (seen.has(key)) continue;
    seen.add(key);
    if (r.successor) continue;
    const remaining = r.start + r.interval_km - r.mileage;
    let message = '';
    if (r.interval_km && r.mileage >= r.start && remaining <= settings.km)
      message =
        remaining > 0 ? 'осталось ' + remaining + ' км' : 'пора обслужить';
    if (r.interval_months) {
      const [y, m, d] = r.service_date.split('-').map(Number);
      const month = m - 1 + r.interval_months;
      const due = Date.UTC(
        y,
        month,
        Math.min(d, new Date(Date.UTC(y, month + 1, 0)).getUTCDate()),
      );
      if (due <= now) message = 'пора обслужить';
      else if (due - now <= 7 * 86400000 && !message)
        message =
          'до ' +
          new Date(due)
            .toISOString()
            .slice(0, 10)
            .split('-')
            .reverse()
            .join('.');
    }
    if (message)
      result.push({
        vehicleId: r.id,
        car: r.brand + ' ' + r.model,
        text: r.title + ' — ' + message,
      });
  }
  return result;
}

// Schedule one check per day. Stale tasks stop when their timestamp no longer matches.
export async function schedule(owner) {
  const now = Math.floor(Date.now() / 1000);
  const morning = Math.floor(now / 86400) * 86400 + 9 * 3600;
  const at = morning > now ? morning : morning + 86400;
  await tasks.enqueue('notifyOwner', { owner, at }, { at });
  return at;
}
