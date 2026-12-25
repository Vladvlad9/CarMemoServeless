import { db, EndpointError } from 'sdk';
import { sql } from 'sdk/db';

function check(ok, message = 'Проверьте данные списка или запчасти') {
  if (!ok) throw new EndpointError(message, { code: 'INVALID_PARTS_REQUEST' });
}
function field(value, max = 100) {
  check(value == null || typeof value === 'string');
  const result = value?.trim();
  check(!result || result.length <= max);
  return result || null;
}

async function write(statement) {
  const row = (await db.run(statement)).rows[0];
  check(row, 'Список или запчасть недоступны');
  return row;
}

export default async function (input, ctx) {
  const user = ctx.initData?.user?.id;
  const { action, vehicleId, listId, partId } = input;
  check(user && Number.isSafeInteger(vehicleId));
  const owned = sql`SELECT id FROM vehicles WHERE id=${vehicleId} AND user_id=${user} AND is_archived=0`;

  if (action === 'purchased') {
    const parts = await db.all(sql`SELECT p.id,p.name,p.quantity_milli AS quantityMilli,p.unit,
      l.name AS listName,l.id AS listId,l.currency,p.price
      FROM spare_parts p JOIN shopping_lists l ON l.id=p.list_id
      WHERE l.vehicle_id IN (${owned}) AND l.is_archived=0
        AND p.status='purchased' AND p.service_record_id IS NULL ORDER BY l.id DESC,p.id`);
    return {parts};
  }

  if (action === 'lists') {
    const lists = await db.all(
      sql`SELECT id,name,currency,is_archived AS archived FROM shopping_lists WHERE vehicle_id IN (${owned}) ORDER BY id DESC`,
    );
    const parts =
      await db.all(sql`SELECT p.id,p.list_id AS listId,p.name,p.quantity_milli AS quantityMilli,p.unit,p.price,p.status,p.service_record_id AS serviceRecordId
      FROM spare_parts p JOIN shopping_lists l ON l.id=p.list_id
      WHERE l.vehicle_id IN (${owned}) ORDER BY p.id`);
    const byId = new Map(lists.map((l) => [l.id, { ...l, parts: [] }]));
    for (const part of parts) byId.get(part.listId)?.parts.push(part);
    return { lists: [...byId.values()] };
  }

  if (['create', 'rename', 'updateList'].includes(action)) {
    const name = field(input.name);
    check(name, 'Введите название списка');
    if (action !== 'rename')
      check(
        ['BYN', 'EUR', 'USD'].includes(input.currency),
        'Выберите валюту списка',
      );
    if (action !== 'create') {
      check(Number.isSafeInteger(listId));
      return write(
        sql`UPDATE shopping_lists SET name=${name},currency=COALESCE(${action === 'updateList' ? input.currency : null},currency) WHERE id=${listId} AND vehicle_id IN (${owned}) AND is_archived=0 RETURNING id`,
      );
    }
    return write(
      sql`INSERT INTO shopping_lists(vehicle_id,name,currency) SELECT id,${name},${input.currency} FROM (${owned}) RETURNING id`,
    );
  }

  check(Number.isSafeInteger(listId));

  if (action === 'archive' || action === 'restore') {
    return write(
      sql`UPDATE shopping_lists SET is_archived=${action === 'archive' ? 1 : 0} WHERE id=${listId} AND vehicle_id IN (${owned}) RETURNING id`,
    );
  }

  const active = sql`SELECT id FROM shopping_lists WHERE id=${listId} AND vehicle_id IN (${owned}) AND is_archived=0`;

  if (action !== 'add') check(Number.isSafeInteger(partId));

  if (action === 'remove')
    return write(
      sql`DELETE FROM spare_parts WHERE id=${partId} AND service_record_id IS NULL AND list_id IN (${active}) RETURNING id`,
    );

  check(action === 'add' || action === 'edit');

  const name = field(input.name);
  const { quantityMilli: q, unit, price, status } = input;

  check(
    name && Number.isSafeInteger(q) && q > 0 && q <= 1000000,
    'Укажите название и количество от 0,001 до 1000',
  );

  check(['шт.', 'л', 'кг', 'компл.', 'м'].includes(unit));

  check(
    price === null ||
      (Number.isSafeInteger(price) && price >= 0 && price <= 1000000000),
    'Проверьте цену',
  );

  check(['planned', 'purchased', 'installed'].includes(status));

  if (status !== 'planned' && price && Math.round((price * q) / 1000) > 0) {
    const list = await db.get(
      sql`SELECT currency FROM shopping_lists WHERE id IN (${active})`,
    );
    check(
      list && ['BYN', 'EUR', 'USD'].includes(list.currency),
      'Для учёта покупки выберите BYN, EUR или USD в настройках списка',
    );
  }

  if (action === 'add')
    return write(sql`INSERT INTO spare_parts(list_id,name,quantity_milli,unit,price,status,purchased_at)
    SELECT id,${name},${q},${unit},${price},${status},CASE WHEN ${status}!='planned' THEN unixepoch() END FROM (${active}) RETURNING id`);
  return write(sql`UPDATE spare_parts SET name=${name},quantity_milli=${q},unit=${unit},price=${price},status=${status},
    purchased_at=CASE WHEN ${status}!='planned' THEN COALESCE(purchased_at,unixepoch()) END
    WHERE id=${partId} AND service_record_id IS NULL AND list_id IN (${active}) RETURNING id`);
}
