import { db, EndpointError } from 'sdk';
import { sql } from 'sdk/db';

function requireValid(condition, message) {
  if (!condition) throw new EndpointError(message, { code: 'INVALID_VEHICLE' });
}

export default async function garage(input, ctx) {
  const owner = ctx.initData?.user?.id;
  requireValid(Number.isSafeInteger(owner) && owner > 0, 'Откройте приложение через Telegram');
  const { action, mileage, year, id } = input;

  async function inventory() {
    const rows = await db.all(sql`SELECT id, brand, model, year, mileage, is_archived AS archived FROM vehicles
      WHERE user_id = ${owner} ORDER BY is_default DESC, id DESC`);
    return { cars: rows.filter(row => !row.archived), archived: rows.filter(row => row.archived) };
  }
  if (action === 'list') return inventory();
  if (action !== 'add') requireValid(Number.isSafeInteger(id) && id > 0, 'Проверьте автомобиль');

  if (['primary','archive','restore'].includes(action)) {
    const result = await db.run(action === 'restore'
      ? sql`UPDATE vehicles SET is_archived=0, updated_at=unixepoch(),
          is_default=NOT EXISTS (SELECT 1 FROM vehicles WHERE user_id=${owner} AND is_default=1)
          WHERE user_id=${owner} AND id=${id} AND is_archived=1 RETURNING id`
      : sql`UPDATE vehicles SET is_archived=${action==='archive'?1:0},
          is_default=${action==='primary'?1:0}, updated_at=unixepoch()
          WHERE user_id=${owner} AND id=${id} AND is_archived=0 RETURNING id`);
    requireValid(result.rows.length, 'Автомобиль недоступен. Обновите гараж.');
    return inventory();
  }

  if (action === 'history') {
    requireValid(Number.isSafeInteger(id) && id > 0, 'Проверьте автомобиль');
    const before = input.before ?? { time: Number.MAX_SAFE_INTEGER, id: Number.MAX_SAFE_INTEGER };
    requireValid(Number.isSafeInteger(before.time) && Number.isSafeInteger(before.id), 'Проверьте страницу истории');
    // Read one extra row to calculate the last visible delta across pages.
    const rows = await db.all(sql`SELECT h.id, h.recorded_at AS time, h.mileage, h.source
      FROM mileage_history h JOIN vehicles v ON v.id = h.vehicle_id
      WHERE v.id = ${id} AND v.user_id = ${owner} AND v.is_archived = 0
        AND (h.recorded_at, h.id) < (${before.time}, ${before.id})
      ORDER BY h.recorded_at DESC, h.id DESC LIMIT 21`);
    const entries = rows.slice(0, 20).map((row, i) => ({
      ...row, delta: rows[i + 1] ? row.mileage - rows[i + 1].mileage : null,
    }));
    return { entries, next: rows.length > 20 ? { time: rows[19].time, id: rows[19].id } : null };
  }

  if (action !== 'edit') requireValid(Number.isInteger(mileage) && mileage >= 0 && mileage <= 9999999, 'Проверьте пробег');

  if (action === 'add' || action === 'edit') {
    const brand = typeof input.brand === 'string' ? input.brand.trim() : '';
    const model = typeof input.model === 'string' ? input.model.trim() : '';
    requireValid(brand && model && brand.length <= 60 && model.length <= 60, 'Укажите марку и модель');
    requireValid(Number.isInteger(year) && year >= 1886 && year <= new Date().getUTCFullYear() + 1,
      'Проверьте год выпуска');
    if (action === 'edit') {
      const result = await db.run(sql`UPDATE vehicles SET brand=${brand}, model=${model}, year=${year}, updated_at=unixepoch()
        WHERE user_id=${owner} AND id=${id} AND is_archived=0 RETURNING id,brand,model,year,mileage`);
      requireValid(result.rows.length, 'Автомобиль недоступен');
      return {car:result.rows[0]};
    }
    // Decide which vehicle is primary inside the same atomic insert.
    const result = await db.run(sql`INSERT INTO vehicles (user_id, brand, model, year, mileage, is_default)
      SELECT telegram_id, ${brand}, ${model}, ${year}, ${mileage},
        NOT EXISTS (SELECT 1 FROM vehicles WHERE user_id = ${owner} AND is_default = 1)
      FROM users WHERE telegram_id = ${owner} RETURNING id, brand, model, year, mileage`);
    requireValid(result.rows.length, 'Откройте профиль заново');
    return { car: result.rows[0] };
  }

  requireValid(action === 'update' && Number.isSafeInteger(id) && id > 0, 'Проверьте автомобиль');

  const result = await db.run(sql`UPDATE vehicles SET mileage = ${mileage},
    mileage_updated_at = unixepoch(), updated_at = unixepoch()
    WHERE user_id = ${owner} AND id = ${id} AND is_archived = 0 AND mileage <= ${mileage}
    RETURNING id, brand, model, year, mileage`);
  requireValid(result.rows.length, 'Пробег не обновлён. Проверьте текущий пробег в гараже.');
  return { car: result.rows[0] };
}
