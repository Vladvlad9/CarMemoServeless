import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const db = new DatabaseSync(':memory:');
db.exec(`CREATE TABLE users(telegram_id INTEGER PRIMARY KEY);
  INSERT INTO users VALUES(1),(2);
  CREATE TABLE vehicles(id INTEGER PRIMARY KEY, user_id INTEGER, brand TEXT, model TEXT,
    year INTEGER, mileage INTEGER, is_default INTEGER, is_archived INTEGER DEFAULT 0,
    mileage_updated_at INTEGER, updated_at INTEGER);`);
const source = readFileSync(new URL('../tgcloud/endpoints/garage.js', import.meta.url), 'utf8');
const query = ([sql, params]) => db.prepare(sql).all(...params);
const garage = Function('db','EndpointError','sql',source.replace(/^import .*$/gm,'').replace('export default','return'))(
  { all: query, run: args => ({rows: query(args)}) }, Error, (parts,...params)=>[parts.join('?'),params]);
const call = (id,input) => garage(input,{initData:{user:{id}}});
const add = {action:'add',userId:2,brand:' BMW ',model:'320d',mileage:0,year:2018};
await assert.rejects(garage(add,{}));
for(const invalid of [{brand:' '},{year:0},{mileage:-1},{mileage:1.5}]) {
  await assert.rejects(call(1,{...add,...invalid}));
}
const {car} = await call(1,add);
assert.equal(car.brand,'BMW');
await call(1,{...add,model:'525'});
assert.equal((await call(1,{action:'list'})).cars[0].id,car.id);
assert.deepEqual((await call(2,{action:'list',userId:1})).cars,[]);
const update = {action:'update',id:car.id,mileage:123};
await assert.rejects(call(2,update));
assert.equal((await call(1,update)).car.mileage,123);
await assert.rejects(call(1,{...update,mileage:100}));
assert.equal(db.prepare('SELECT sum(is_default) AS n FROM vehicles').get().n,1);
console.log('Garage checks passed');
