import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const db = new DatabaseSync(':memory:');
db.exec(`CREATE TABLE users(telegram_id INTEGER PRIMARY KEY);
  INSERT INTO users VALUES(1),(2);
  CREATE TABLE vehicles(id INTEGER PRIMARY KEY, user_id INTEGER, brand TEXT, model TEXT,
    year INTEGER, mileage INTEGER, is_default INTEGER, is_archived INTEGER DEFAULT 0,
    mileage_updated_at INTEGER DEFAULT (unixepoch()), updated_at INTEGER);
  CREATE TABLE mileage_history(id INTEGER PRIMARY KEY, vehicle_id INTEGER NOT NULL,
    mileage INTEGER NOT NULL, source TEXT NOT NULL, recorded_at INTEGER NOT NULL,
    created_at INTEGER DEFAULT (unixepoch()));
  INSERT INTO vehicles(id,user_id,mileage,mileage_updated_at) VALUES(10,3,200,1000);`);
const setupSource = readFileSync(new URL('../tgcloud/tasks/setupMileageHistory.js', import.meta.url), 'utf8');
const setup = Function('db', setupSource.replace(/^import .*$/gm,'').replace('export default','return'))({
  run: sql => ({ rowsAffected: db.prepare(sql).run().changes }),
});
assert.equal((await setup()).initialized, 1);
assert.equal((await setup()).initialized, 0);
assert.equal(db.prepare('SELECT recorded_at FROM mileage_history WHERE vehicle_id=10').get().recorded_at, 1000);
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
await call(1,update);
const history = () => db.prepare('SELECT mileage,source FROM mileage_history WHERE vehicle_id=? ORDER BY id')
  .all(car.id).map(row => [row.mileage,row.source]);
assert.deepEqual(history(), [[0,'initial'],[123,'manual']]);
db.exec(`CREATE TRIGGER simulate_error BEFORE INSERT ON mileage_history
  BEGIN SELECT RAISE(ABORT,'history unavailable'); END`);
await assert.rejects(call(1,{...update,mileage:124}), /history unavailable/);
await assert.rejects(call(1,add), /history unavailable/);
const cars = (await call(1,{action:'list'})).cars;
assert.equal(cars.length,2);
assert.equal(cars[0].mileage,123);
assert.equal(history().length,2);
console.log('Garage and mileage history checks passed');

const request = {action:'history',id:car.id};
assert.deepEqual((await call(2,request)).entries,[]);
await assert.rejects(call(1,{...request,before:{time:'bad'}}));
assert.deepEqual((await call(1,request)).entries.map(r=>[r.mileage,r.delta,r.source]),
  [[123,123,'manual'],[0,null,'initial']]);
db.exec('DROP TRIGGER simulate_error');
for(let mileage=124;mileage<=144;mileage++) await call(1,{...update,mileage});
db.exec('UPDATE mileage_history SET recorded_at=1000');
const first = await call(1,request);
assert.equal(first.entries.length,20);
assert.equal(first.entries[19].delta,1);
const second = await call(1,{...request,before:first.next});
assert.deepEqual(second.entries.map(r=>r.mileage),[124,123,0]);
assert.equal(second.next,null);
db.prepare('UPDATE vehicles SET is_archived=1 WHERE id=?').run(car.id);
assert.deepEqual((await call(1,request)).entries,[]);
console.log('History access, deltas and pagination passed');

const defaultsSource=readFileSync(new URL('../tgcloud/tasks/setupVehicleDefaults.js',import.meta.url),'utf8')
const defaults=Function('db',defaultsSource.replace(/^import .*$/gm,'').replace('export default','return'))({
 run:sql=>db.exec(sql),get:sql=>db.prepare(sql).get()
})
db.exec('UPDATE vehicles SET is_archived=0; CREATE UNIQUE INDEX primary_car ON vehicles(user_id) WHERE is_default=1')
assert.equal((await defaults()).installed,2)
const id=cars[1].id
for(const action of ['primary','archive','restore','edit']) await assert.rejects(call(2,{...add,action,id}))
assert.equal((await call(1,{action:'primary',id})).cars[0].id,id)
const edited=await call(1,{...add,action:'edit',id,model:'X5',mileage:99})
assert.equal(edited.car.model,'X5')
assert.equal(edited.car.mileage,0)
const archived=await call(1,{action:'archive',id})
assert.equal(archived.archived[0].id,id)
assert.equal(archived.cars[0].id,car.id)
await assert.rejects(call(1,{action:'primary',id}))
assert.equal((await call(1,{action:'archive',id:car.id})).cars.length,0)
await call(1,{action:'restore',id:car.id})
assert.equal((await call(1,{action:'restore',id})).cars[0].id,car.id)
assert.equal(db.prepare('SELECT sum(is_default) n FROM vehicles WHERE user_id=1').get().n,1)
assert.equal((await call(1,request)).entries.length,20)
console.log('Vehicle management checks passed')
