import { sqlite, hooks } from './testSdk.mjs';
import assert from 'node:assert/strict';
const { default: setup } =
  await import('../tgcloud/tasks/setupExpenseTriggers.js');
const { default: service } =
  await import('../tgcloud/endpoints/createServiceRecord.js');
const { default: parts } = await import('../tgcloud/endpoints/parts.js');
const { default: list } = await import('../tgcloud/endpoints/getExpenses.js');
const { default: setupParts } =
  await import('../tgcloud/tasks/setupServiceParts.js');
const { default: remove } =
  await import('../tgcloud/endpoints/deleteExpense.js');
hooks.deregister();
sqlite.exec(`
CREATE TABLE vehicles(id INTEGER PRIMARY KEY,user_id INTEGER,is_archived INTEGER);
INSERT INTO vehicles VALUES(1,11,0);
CREATE TABLE expense_categories(id INTEGER PRIMARY KEY,code TEXT,is_active INTEGER);
INSERT INTO expense_categories VALUES(5,'service',1),(6,'parts',1);
CREATE TABLE service_categories(id INTEGER PRIMARY KEY);
INSERT INTO service_categories VALUES(1);
CREATE TABLE expenses(id INTEGER PRIMARY KEY,deleted_at INTEGER,vehicle_id INTEGER,category_id INTEGER NOT NULL,amount INTEGER CHECK(amount>0),currency TEXT,expense_date TEXT NOT NULL,mileage INTEGER,notes TEXT,service_record_id INTEGER UNIQUE,spare_part_id INTEGER UNIQUE,updated_at INTEGER);
CREATE TABLE service_records(id INTEGER PRIMARY KEY, vehicle_id INTEGER, category_id INTEGER,previous_record_id INTEGER UNIQUE,title TEXT,mileage INTEGER,service_date TEXT,parts_cost INTEGER,labor_cost INTEGER,currency TEXT,notes TEXT,interval_km INTEGER,interval_months INTEGER,purchased_parts TEXT);
CREATE TABLE shopping_lists(id INTEGER PRIMARY KEY,vehicle_id INTEGER,name TEXT,currency TEXT,is_archived INTEGER DEFAULT 0);
CREATE TABLE spare_parts(id INTEGER PRIMARY KEY,list_id INTEGER,service_record_id INTEGER,name TEXT,quantity_milli INTEGER,unit TEXT,price INTEGER,status TEXT,purchased_at INTEGER);
`);
await setup();
await setupParts();
assert.deepEqual((await setup()).missing, []);
const ctx = { initData: { user: { id: 11 } } };
const read = async () => (await list({ vehicleId: 1 }, ctx)).expenses;
const input = {
  vehicleId: 1,
  categoryId: 1,
  title: 'ТО',
  mileage: 8000,
  serviceDate: '2026-01-02',
};
await service(input, ctx);
await assert.rejects(service({ ...input, currency: 'GBP', laborCost: 1 }, ctx));
assert.equal((await read()).length, 0);
const { record } = await service(
  { ...input, currency: 'byn', partsCost: 1500, laborCost: 2000 },
  ctx,
);
const [expense] = await read();
assert.equal(expense.serviceRecordId, record.id);
assert.equal(expense.amount, 3500);
assert.equal(expense.categoryId, 5);
assert.equal(expense.mileage, 8000);
assert.equal(expense.expenseDate, input.serviceDate);
const run = (action, data) => parts({ vehicleId: 1, action, ...data }, ctx);
const { id: listId } = await run('create', { currency: 'EUR', name: 'ТО' });
const item = {
  listId,
  name: 'Масло',
  quantityMilli: 4500,
  price: 101,
  unit: 'л',
  status: 'planned',
};
const { id: partId } = await run('add', item);
assert.equal((await read()).length, 1);
const edit = (data) =>
  run('edit', { ...item, partId, status: 'purchased', ...data });
await edit({});
await edit({});
const purchase = async () =>
  (await read()).find((r) => r.sparePartId === partId);
const original = await purchase();
assert.equal(original.amount, 455);
assert.equal(original.categoryId, 6);
await edit({ status: 'installed', price: 120 });
assert.equal((await purchase()).amount, 540);
assert.equal((await purchase()).id, original.id);
await run('updateList', { listId, name: 'ТО', currency: 'USD' });
assert.equal((await purchase()).currency, 'USD');
await edit({ status: 'planned' });
assert.equal(await purchase(), undefined);
await edit({ price: null });
assert.equal(await purchase(), undefined);
await edit({});
await run('remove', { listId, partId });
assert.equal((await read()).length, 1);
await run('add', { ...item, status: 'installed' });
assert.equal((await read()).length, 2);
const { id: first } = await run('add', { ...item, status: 'purchased' });
const { id: second } = await run('add', {
  ...item,
  status: 'purchased',
  price: null,
});
const { id: pending } = await run('add', item);
const link = (ids, extra = {}) =>
  service({ ...input, purchasedPartIds: ids, ...extra }, ctx);
const before = await read();
assert.deepEqual(
  (await run('purchased', {})).parts.map((p) => p.id),
  [first, second],
);
for (const ids of [[first, first], [first, 999], [first, pending], ['1']])
  await assert.rejects(link(ids));
sqlite.exec('INSERT INTO vehicles VALUES(2,11,0)');
await assert.rejects(link([first], { vehicleId: 2 }));
await run('archive', { listId });
await assert.rejects(link([first]));
await run('restore', { listId });
const linked = await link([first, second], {
  currency: 'BYN',
  laborCost: 700,
  partsCost: 100,
});
assert.equal(linked.record.purchasedParts.length, 2);
assert.equal(linked.record.purchasedParts[0].name, item.name);
assert.equal((await read()).length, before.length + 1);
assert.equal(
  (await read()).find((r) => r.serviceRecordId === linked.record.id).amount,
  800,
);
assert.equal(
  (await read()).find((r) => r.sparePartId === first).id,
  before.find((r) => r.sparePartId === first).id,
);
assert.equal((await run('purchased', {})).parts.length, 0);
assert.equal(
  (await run('lists', {})).lists[0].parts.find((p) => p.id === first).status,
  'installed',
);
await assert.rejects(link([first]));
await assert.rejects(run('remove', { listId, partId: first }));
await assert.rejects(run('edit', { ...item, partId: first }));
await run('edit', { ...item, partId: pending, status: 'purchased' });
const n = (await read()).length;
await link([pending]);
assert.equal((await read()).length, n);
await remove(expense, ctx);
assert.ok(
  sqlite.prepare('SELECT id FROM service_records WHERE id=?').get(record.id),
);
const { id: extra } = await run('add', { ...item, status: 'purchased' });
const linkedExpense = (await read()).find((r) => r.sparePartId === extra);
await remove(linkedExpense, ctx);
assert.equal(
  sqlite.prepare('SELECT status FROM spare_parts WHERE id=?').get(extra).status,
  'purchased',
);
await run('edit', { ...item, partId: extra, status: 'purchased', price: 300 });
await link([extra]);
assert.ok(
  sqlite
    .prepare('SELECT deleted_at FROM expenses WHERE id=?')
    .get(linkedExpense.id).deleted_at,
);
assert.ok(
  !(await read()).some(
    (r) => r.sparePartId === extra || r.serviceRecordId === record.id,
  ),
);
console.log('Automatic expense and service purchase checks passed');
