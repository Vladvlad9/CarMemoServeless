import { db, EndpointError } from 'sdk';
import { sql } from 'sdk/db';

function invalid() {
  throw new EndpointError('Не удалось сохранить фото. Выберите другое изображение.', { code: 'INVALID_PHOTO' });
}

export default async function vehiclePhoto({ action, id, data, credit }, ctx) {
  const owner = ctx.initData?.user?.id;
  if (!Number.isSafeInteger(owner) || owner <= 0 || !Number.isSafeInteger(id) || id <= 0) invalid();
  const vehicle = sql`SELECT id FROM vehicles WHERE id = ${id} AND user_id = ${owner} AND is_archived = 0`;
  if (action === 'get') {
    const row = await db.get(sql`SELECT image, attribution FROM vehicle_photos WHERE vehicle_id IN (${vehicle})`);
    return { data: row ? row.image.toBase64() : null, credit: row?.attribution ? JSON.parse(row.attribution) : null };
  }
  if (action === 'remove') {
    await db.run(sql`DELETE FROM vehicle_photos WHERE vehicle_id IN (${vehicle})`);
    return { ok: true };
  }
  if (action !== 'put' || typeof data !== 'string' || data.length > 60000) invalid();
  let attribution = null;
  if (credit != null) {
    const { page, author, license, url } = credit;
    if (!Number.isSafeInteger(page) || page <= 0 ||
        ![author, license, url].every(value => typeof value === 'string' && value.length > 0 && value.length <= 400) ||
        !url.startsWith('https://creativecommons.org/')) invalid();
    attribution = JSON.stringify({ page, author, license, url });
  }
  let bytes;
  try {
    bytes = Uint8Array.fromBase64(data);
  } catch {
    invalid();
  }
  if (bytes.length < 32 || bytes[0] !== 255 || bytes[1] !== 216 || bytes[2] !== 255 ||
      bytes.at(-2) !== 255 || bytes.at(-1) !== 217) invalid();
  const result = await db.run(sql`INSERT INTO vehicle_photos (vehicle_id, image, attribution)
    SELECT id, ${bytes}, ${attribution} FROM vehicles WHERE id = ${id} AND user_id = ${owner} AND is_archived = 0
    ON CONFLICT(vehicle_id) DO UPDATE SET image = excluded.image, attribution = excluded.attribution, updated_at = unixepoch()`);
  if (!result.rowsAffected) invalid();
  return { ok: true };
}
