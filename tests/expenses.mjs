import { sqlite, hooks } from './testSdk.mjs';
import assert from 'node:assert/strict';
sqlite.exec(`
CREATE TABLE vehicles(id INTEGER PRIMARY KEY,user_id INTEGER,is_archived INTEGER);
INSERT INTO vehicles VALUES(1,11,0),(2,22,0),(3,11,1),(4,11,0);
CREATE TABLE expense_categories(id INTEGER PRIMARY KEY,code TEXT,name TEXT,icon TEXT,sort_order INTEGER,is_active INTEGER);
INSERT INTO expense_categories VALUES(1,'fuel','Топливо',NULL,2,1),(2,'service','СТО',NULL,1,1),(3,'parts','Запчасти',NULL,3,1),(4,'other','Прочее',NULL,4,0);
CREATE TABLE expenses(id INTEGER PRIMARY KEY,deleted_at INTEGER,vehicle_id INTEGER,category_id INTEGER,amount INTEGER,currency TEXT,expense_date TEXT,mileage INTEGER,notes TEXT,service_record_id INTEGER UNIQUE,spare_part_id INTEGER UNIQUE,created_at INTEGER DEFAULT(unixepoch()),updated_at INTEGER DEFAULT(unixepoch()));
CREATE TABLE service_records(id INTEGER,vehicle_id INTEGER,currency TEXT);
INSERT INTO service_records VALUES(1,1,'EUR'),(2,2,'EUR');
CREATE TABLE shopping_lists(id INTEGER,vehicle_id INTEGER,currency TEXT);
INSERT INTO shopping_lists VALUES(1,1,'BYN'),(2,2,'BYN');
CREATE TABLE spare_parts(id INTEGER,list_id INTEGER,status TEXT);
INSERT INTO spare_parts VALUES(1,1,'purchased'),(2,2,'purchased'),(3,1,'planned');
`);
const [categories, create, list, summary] = await Promise.all(
  [
    'getExpenseCategories',
    'createExpense',
    'getExpenses',
    'getExpenseSummary',
  ].map(
    async (name) =>
      (await import('../tgcloud/endpoints/' + name + '.js')).default,
  ),
);
const { default: remove } =
  await import('../tgcloud/endpoints/deleteExpense.js');
hooks.deregister();
const ctx = { initData: { user: { id: 11 } } };
const car = { vehicleId: 1 };
const base = {
  ...car,
  categoryId: 1,
  amount: 1500,
  currency: 'byn',
  expenseDate: '2026-03-01',
};
for (const fn of [categories, create, list, summary])
  await assert.rejects(fn(base, {}), { code: 'USER_REQUIRED' });
assert.deepEqual(
  (await categories({}, ctx)).categories.map((c) => c.id),
  [2, 1, 3],
);
const add = (data) => create({ ...base, ...data }, ctx);
const { expense } = await add({ notes: '  тест ' });
assert.equal(expense.notes, 'тест');
assert.equal(expense.currency, 'BYN');
const service = {
  categoryId: 2,
  serviceRecordId: 1,
  currency: 'EUR',
  expenseDate: '2026-02-28',
};
const part = { categoryId: 3, sparePartId: 1 };
for (const data of [
  { vehicleId: 2 },
  { vehicleId: 3 },
  { categoryId: 4 },
  { categoryId: 99 },
  { currency: 'PLN' },
  { amount: 0 },
  { amount: 1.5 },
  { expenseDate: '2026-02-29' },
  { mileage: -1 },
  { ...service, serviceRecordId: 2 },
  { ...part, sparePartId: 2 },
  { ...part, sparePartId: 3 },
  { ...part, categoryId: 1 },
  { ...part, serviceRecordId: 1 },
  { ...part, currency: 'USD' },
])
  await assert.rejects(add(data), { code: 'INVALID_EXPENSE' });
for (const data of [service, part]) {
  await add(data);
  await assert.rejects(add(data), { code: 'INVALID_EXPENSE' });
}
const result = await summary(car, ctx);
assert.deepEqual(result.totals, [
  { currency: 'BYN', count: 2, total: 3000 },
  { currency: 'EUR', count: 1, total: 1500 },
]);
assert.equal(result.byCategory.length, 3);
assert.equal(result.byMonth.find((r) => r.currency === 'EUR').month, '2026-02');
const filters = {
  ...car,
  from: '2026-03-01',
  to: '2026-03-01',
  currency: 'BYN',
  categoryId: 3,
};
assert.equal((await list(filters, ctx)).expenses.length, 1);
assert.equal((await summary(filters, ctx)).totals[0].total, 1500);
for (const fn of [list, summary])
  await assert.rejects(
    fn({ ...car, from: '2026-03-01', to: '2026-01-01' }, ctx),
  );
const other = { initData: { user: { id: 22 } } };
assert.equal((await list(car, other)).expenses.length, 0);
assert.equal((await summary(car, other)).totals.length, 0);
for (let i = 0; i < 20; i++) await add({ currency: 'USD' });
const first = await list(car, ctx);
const last = await list({ ...car, before: first.next }, ctx);
assert.equal(first.expenses.length, 20);
assert.equal(last.next, null);
assert.equal(
  new Set([...first.expenses, ...last.expenses].map((x) => x.id)).size,
  23,
);
const target = { ...car, id: expense.id };
await assert.rejects(remove(target, other), { code: 'EXPENSE_NOT_FOUND' });
await assert.rejects(remove(target, {}), { code: 'USER_REQUIRED' });
await assert.rejects(remove({ ...target, vehicleId: 4 }, ctx));
await remove(target, ctx);
await assert.rejects(remove(target, ctx), { code: 'EXPENSE_NOT_FOUND' });
assert.ok(
  sqlite.prepare('SELECT deleted_at FROM expenses WHERE id=?').get(target.id)
    .deleted_at,
);
const onlyFuel = { ...car, categoryId: 1, currency: 'BYN' };
assert.deepEqual((await list(onlyFuel, ctx)).expenses, []);
assert.deepEqual(await summary(onlyFuel, ctx), {
  totals: [],
  byMonth: [],
  byCategory: [],
});
console.log('Expense API checks passed');
