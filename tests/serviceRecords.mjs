import { registerHooks } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';

const sqlite = new DatabaseSync(':memory:');
sqlite.exec(`
  CREATE TABLE vehicles(id INTEGER PRIMARY KEY, user_id INTEGER, is_archived INTEGER);
  INSERT INTO vehicles VALUES(1,11,0),(2,22,0),(3,11,1),(4,11,0);
  CREATE TABLE shopping_lists(id INTEGER PRIMARY KEY,vehicle_id INTEGER,name TEXT,is_archived INTEGER);
  CREATE TABLE spare_parts(id INTEGER PRIMARY KEY,list_id INTEGER,service_record_id INTEGER,name TEXT,quantity_milli INTEGER,unit TEXT,status TEXT);
  CREATE TABLE service_categories(id INTEGER PRIMARY KEY,code TEXT,name TEXT,icon TEXT,sort_order INTEGER);
  INSERT INTO service_categories VALUES(1,'fluids','Масла',NULL,2),(2,'filters','Фильтры',NULL,1);
  CREATE TABLE service_records(id INTEGER PRIMARY KEY AUTOINCREMENT, vehicle_id INTEGER NOT NULL,
    category_id INTEGER NOT NULL,previous_record_id INTEGER UNIQUE,title TEXT NOT NULL,
    mileage INTEGER NOT NULL,service_date TEXT NOT NULL,parts_cost INTEGER,labor_cost INTEGER,
    currency TEXT,notes TEXT,interval_km INTEGER,interval_months INTEGER,purchased_parts TEXT,
    created_at INTEGER DEFAULT (unixepoch()),updated_at INTEGER DEFAULT (unixepoch()));
`);
function query(statement) {
  const [text, ...params] =
    typeof statement === 'string' ? [statement] : statement;
  return sqlite.prepare(text).all(...params);
}
globalThis.testSdk = {
  sql: (parts, ...values) => [parts.join('?'), ...values],
  db: {
    all: query,
    get: (statement) => query(statement)[0],
    run: (statement) => ({ rows: query(statement) }),
  },
  EndpointError: class extends Error {
    constructor(message, { code }) {
      super(message);
      this.code = code;
    }
  },
};
const hooks = registerHooks({
  resolve(specifier, ctx, next) {
    if (specifier === 'sdk' || specifier === 'sdk/db') {
      return {
        shortCircuit: true,
        url: 'data:text/javascript,export const {db,sql,EndpointError}=globalThis.testSdk',
      };
    }
    const result = next(specifier, ctx);
    if (result.url.startsWith(new URL('../tgcloud/', import.meta.url).href)) {
      return { ...result, format: 'module' };
    }
    return result;
  },
});
const { default: create } =
  await import('../tgcloud/endpoints/createServiceRecord.js');
const { default: get } =
  await import('../tgcloud/endpoints/getServiceRecord.js');
const { default: list } =
  await import('../tgcloud/endpoints/getServiceRecords.js');
const { default: categories } =
  await import('../tgcloud/endpoints/getServiceCategories.js');
const { default: intervals } =
  await import('../tgcloud/endpoints/getServiceIntervals.js');
hooks.deregister();
delete globalThis.testSdk;
const ctx = { initData: { user: { id: 11 } } };
const other = { initData: { user: { id: 22 } } };
const input = {
  vehicleId: 1,
  categoryId: 1,
  title: ' Масло ',
  mileage: 1200,
  serviceDate: '2024-02-29',
};
for (const endpoint of [create, get, list, categories])
  await assert.rejects(endpoint(input, {}), { code: 'USER_REQUIRED' });
assert.deepEqual(
  (await categories({}, ctx)).categories.map((c) => c.id),
  [2, 1],
);
for (const invalid of [
  { title: ' ' },
  { categoryId: 999 },
  { vehicleId: 2, userId: 22 },
  { vehicleId: 3 },
  { mileage: -1 },
  { serviceDate: '2025-02-29' },
  { partsCost: 0 },
  { laborCost: -1, currency: 'EUR' },
  { partsCost: 1.5, currency: 'EUR' },
  { intervalKm: 0 },
  { intervalMonths: -1 },
  { previousRecordId: 999 },
]) {
  await assert.rejects(create({ ...input, ...invalid }, ctx));
}
const { record } = await create(
  {
    ...input,
    partsCost: 3200,
    laborCost: 0,
    currency: 'eur',
    notes: '5W-30',
    intervalKm: 10000,
  },
  ctx,
);
assert.equal(record.currency, 'EUR');
assert.equal(record.title, 'Масло');
assert.equal(record.laborCost, 0);
assert.deepEqual((await get({ id: record.id }, ctx)).record, record);
await assert.rejects(get({ id: record.id }, other), {
  code: 'SERVICE_NOT_FOUND',
});
assert.deepEqual((await list({ vehicleId: 1 }, other)).records, []);
const repeat = { ...input, previousRecordId: record.id };
for (const invalid of [
  { vehicleId: 4 },
  { categoryId: 2 },
  { mileage: 1199 },
  { serviceDate: '2024-02-28' },
]) {
  await assert.rejects(create({ ...repeat, ...invalid }, ctx));
}
await create({ ...repeat, title: 'Повтор' }, ctx);
await assert.rejects(create(repeat, ctx));
for (let i = 0; i < 21; i++) await create({ ...input, categoryId: 2 }, ctx);
const first = await list({ vehicleId: 1, categoryId: 2 }, ctx);
assert.equal(first.records.length, 20);
const second = await list(
  { vehicleId: 1, categoryId: 2, before: first.next },
  ctx,
);
assert.equal(second.records.length, 1);
assert.equal(second.next, null);
assert.equal(
  new Set([...first.records, ...second.records].map((r) => r.id)).size,
  21,
);
await assert.rejects(list({ vehicleId: 1, before: {} }, ctx));
const due = () => intervals({ vehicleId: 1 }, ctx);
assert.deepEqual((await due()).intervals, []);
const oil = { ...input, title: 'Масло ДВС', intervalKm: 10000 };
await create(oil, ctx);
await create({ ...oil, title: 'масло  двс', mileage: 2500 }, ctx);
await create({ ...oil, categoryId: 2, title: 'Фильтр салона' }, ctx);
await create({ ...oil, categoryId: 2, title: 'Фильтр воздуха' }, ctx);
await create({ ...oil, vehicleId: 4 }, ctx);
await create({ ...oil, serviceDate: '2024-01-01' }, ctx);
const active = (await due()).intervals;
assert.equal(active.length, 3);
assert.equal(active.find((item) => item.category === 'fluids').mileage, 2500);
assert.deepEqual((await intervals({ vehicleId: 1 }, other)).intervals, []);
await assert.rejects(intervals({ vehicleId: 1 }, {}));
sqlite.exec('UPDATE vehicles SET is_archived=1 WHERE id=1');
await assert.rejects(get({ id: record.id }, ctx));
assert.deepEqual((await list({ vehicleId: 1 }, ctx)).records, []);
assert.deepEqual((await due()).intervals, []);
console.log('Service records checks passed');
