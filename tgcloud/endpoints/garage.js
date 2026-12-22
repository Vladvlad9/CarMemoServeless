import { db, EndpointError } from 'sdk';
import { sql } from 'sdk/db';

function requireValid(condition, message) {
  if (!condition) throw new EndpointError(message, { code: 'INVALID_VEHICLE' });
}

export default async function garage(input, ctx) {
  const owner = ctx.initData?.user?.id;
  requireValid(Number.isSafeInteger(owner) && owner > 0, 'Откройте приложение через Telegram');
  const { action, mileage, year, id } = input;
  if (action === 'list') {
    const cars = await db.all(sql`SELECT id, brand, model, year, mileage FROM vehicles
      WHERE user_id = ${owner} AND is_archived = 0 ORDER BY is_default DESC, id DESC`);
    return { cars };
  }
  requireValid(Number.isInteger(mileage) && mileage >= 0 && mileage <= 9999999, 'Проверьте пробег');
  if (action === 'add') {
    const brand = typeof input.brand === 'string' ? input.brand.trim() : '';
    const model = typeof input.model === 'string' ? input.model.trim() : '';
    requireValid(brand && model && brand.length <= 60 && model.length <= 60, 'Укажите марку и модель');
    requireValid(Number.isInteger(year) && year >= 1886 && year <= new Date().getUTCFullYear() + 1,
      'Проверьте год выпуска');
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
