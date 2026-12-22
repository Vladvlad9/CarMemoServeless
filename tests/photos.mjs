import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const db = new DatabaseSync(':memory:');
db.exec(`CREATE TABLE vehicles(id INTEGER PRIMARY KEY,user_id INTEGER,is_archived INTEGER);
INSERT INTO vehicles VALUES(1,11,0),(2,22,0),(3,11,1);
CREATE TABLE vehicle_photos(vehicle_id INTEGER PRIMARY KEY,image BLOB,attribution TEXT,updated_at INTEGER);`);
function sql(parts,...values) {
  let text=parts[0], args=[];
  values.forEach((v,i)=>{
    text+=(v?.text ?? '?')+parts[i+1];
    args.push(...(v?.args ?? [v]));
  });
  return {text,args};
}
const sdk = {
  run: ({text,args}) => ({rowsAffected: db.prepare(text).run(...args).changes}),
  get: ({text,args}) => db.prepare(text).get(...args),
};
Uint8Array.fromBase64 ??= s=>Buffer.from(s,'base64');
Uint8Array.prototype.toBase64 ??= function(){return Buffer.from(this).toString('base64')};
const source=readFileSync(new URL('../tgcloud/endpoints/vehiclePhoto.js',import.meta.url),'utf8');
const photo=Function('db','EndpointError','sql',source.replace(/^import .*$/gm,'').replace('export default','return'))(sdk,Error,sql);
const call=(action,id=1,owner=11,data)=>photo({action,id,data},{initData:{user:{id:owner}}});
const jpeg=n=>Buffer.from([255,216,255,...Array(n).fill(0),255,217]).toString('base64');
for(const data of ['bad',jpeg(44996),null]) await assert.rejects(call('put',1,11,data));
for(const id of [2,3,4]) await assert.rejects(call('put',id,11,jpeg(100)));
for(const data of [jpeg(44995),jpeg(100)]) {
  await call('put',1,11,data);
  assert.equal((await call('get',1,22)).data,null);
  await call('remove',1,22);
  assert.equal((await call('get')).data,data);
}
await call('remove');
assert.equal((await call('get')).data,null);
console.log('Photo tests passed');

const credit = {page:24825097, author:'Marek594', license:'CC BY-SA 3.0', url:'https://creativecommons.org/licenses/by-sa/3.0'};
const put = credit => photo({action:'put', id:1,data:jpeg(100),credit},{initData:{user:{id:11}}});
await assert.rejects(put({...credit,url:'javascript:alert(1)'}));
await put(credit);
assert.deepEqual((await call('get')).credit,credit);
assert.equal((await call('get',1,22)).credit,null);
await put(null);
assert.equal((await call('get')).credit,null);
