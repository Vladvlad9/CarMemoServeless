import { sqlite, hooks } from './testSdk.mjs';
import assert from 'node:assert/strict';
sqlite.exec(`
  CREATE TABLE vehicles(id INTEGER PRIMARY KEY, user_id INTEGER, is_archived INTEGER);
  INSERT INTO vehicles VALUES(1,11,0),(2,22,0),(3,11,1),(4,11,0);
CREATE TABLE shopping_lists(id INTEGER PRIMARY KEY,vehicle_id INTEGER,name TEXT,currency TEXT,is_archived INTEGER DEFAULT 0);
CREATE TABLE spare_parts(id INTEGER PRIMARY KEY,list_id INTEGER,service_record_id INTEGER,name TEXT,quantity_milli INTEGER,unit TEXT,price INTEGER,status TEXT,purchased_at INTEGER);
`);
const { default: parts } = await import('../tgcloud/endpoints/parts.js');
hooks.deregister();
const run = (action, data = {}, id = 11) =>
  parts({ vehicleId: 1, action, ...data }, { initData: { user: { id } } });
const create = { name: ' ТО ', currency: 'EUR' };
const { id: listId } = await run('create', create);
const second = await run('create', { ...create, name: 'Зима' });
await run('create', { ...create, vehicleId: 4 });
assert.equal((await run('lists')).lists.length, 2);
assert.equal((await run('lists', { vehicleId: 4 })).lists.length, 1);
assert.equal((await run('lists', {}, 22)).lists.length, 0);
for (const vehicleId of [2, 3])
  await assert.rejects(run('create', { ...create, vehicleId }));
await assert.rejects(run('create', { ...create, name: ' ' }));
const item = {
  listId,
  name: 'Масло',
  quantityMilli: 4500,
  unit: 'л',
  price: 1200,
  status: 'planned',
};
await assert.rejects(run('add', item, 22));
await assert.rejects(run('add', { ...item, vehicleId: 4 }));
const { id: partId } = await run('add', item);
await assert.rejects(run('remove', { partId, listId: second.id }));
await run('edit', { ...item, partId, status: 'purchased' });
const change = { listId, name: 'ТО', currency: 'BYN' };
await assert.rejects(run('updateList', change, 22));
for (const currency of ['PLN', 'RUB', 'UAH', 'KZT', 'GBP', 'XYZ']) {
  await assert.rejects(run('create', { ...create, currency }));
  await assert.rejects(run('updateList', { ...change, currency }));
}
await run('updateList', change);
await run('rename', { listId, name: 'Новое ТО' });
const list = (await run('lists')).lists.find((l) => l.id === listId);
assert.equal(list.currency, 'BYN');
assert.equal(list.parts[0].price, 1200);
assert.equal(list.name, 'Новое ТО');
assert.equal(list.parts[0].status, 'purchased');
await run('archive', { listId });
await assert.rejects(run('add', item));
await run('restore', { listId });
await run('remove', { listId, partId });
assert.ok((await run('lists')).lists.every((l) => !l.parts.length));
console.log('Parts OK');
