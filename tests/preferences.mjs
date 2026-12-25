import { sqlite, hooks } from './testSdk.mjs';
import assert from 'node:assert/strict';
const queue = [],
  sent = [];
globalThis.testSdk.api = { sendMessage: async (msg) => sent.push(msg) };
globalThis.testSdk.tasks = {
  enqueue: async (name, input) => queue.push(input),
};
const { default: prefs } = await import('../tgcloud/endpoints/preferences.js');
const { default: notify } = await import('../tgcloud/tasks/notifyOwner.js');
const { default: trash } = await import('../tgcloud/endpoints/expenseTrash.js');
hooks.deregister();
sqlite.exec(`CREATE TABLE users(telegram_id INTEGER PRIMARY KEY,currency TEXT DEFAULT 'EUR',accent_color TEXT DEFAULT 'platinum',mileage_reminder_days INTEGER DEFAULT 7,service_alert_km INTEGER DEFAULT 500,notifications_enabled INTEGER DEFAULT 1,telegram_reminders INTEGER DEFAULT 0,next_reminder_check INTEGER,last_reminder INTEGER,created_at INTEGER,updated_at INTEGER);
INSERT INTO users(telegram_id) VALUES(11),(22);
CREATE TABLE vehicles(id INTEGER PRIMARY KEY,user_id INTEGER,is_archived INTEGER,brand TEXT,model TEXT,mileage INTEGER,mileage_updated_at INTEGER);
INSERT INTO vehicles VALUES(1,11,0,'Audi','A4',10000,0),(2,22,0,'BMW','X1',1,0),(3,11,1,'Ford','Focus',10,0);
CREATE TABLE service_records(id INTEGER PRIMARY KEY,title TEXT,category_id INTEGER,interval_km INTEGER,interval_months INTEGER,mileage INTEGER,service_date TEXT,previous_record_id INTEGER,vehicle_id INTEGER);
INSERT INTO service_records VALUES(1,'Масло',1,10000,NULL,350,'2026-01-01',NULL,1);
CREATE TABLE expenses(id INTEGER PRIMARY KEY,vehicle_id INTEGER,deleted_at INTEGER,updated_at INTEGER,amount INTEGER,currency TEXT,expense_date TEXT,notes TEXT,category_id INTEGER);
CREATE TABLE expense_categories(id INTEGER PRIMARY KEY,name TEXT);
INSERT INTO expense_categories VALUES(1,'Топливо');
INSERT INTO expenses VALUES(1,1,100,NULL,100,'EUR','2026-01-02',NULL,1),(2,2,100,NULL,200,'USD','2026-01-03',NULL,1);`);
const ctx = { initData: { user: { id: 11 } } };
const input = {
  action: 'save',
  currency: 'BYN',
  days: 7,
  km: 500,
  accent: 'ocean',
  enabled: true,
  telegram: false,
};
await assert.rejects(prefs({ ...input, currency: 'ABC' }, ctx));
await assert.rejects(prefs(input, {}));
assert.equal((await prefs(input, ctx)).settings.accent, 'ocean');
assert.equal(queue.length, 0);
assert.equal((await prefs({ action: 'reminders' }, ctx)).items.length, 2);
assert.equal((await trash({ action: 'list' }, ctx)).items.length, 1);
await assert.rejects(trash({ action: 'restore', id: 2 }, ctx));
await trash({ action: 'restore', id: 1 }, ctx);
assert.equal((await trash({ action: 'list' }, ctx)).items.length, 0);
await prefs({ ...input, telegram: true }, ctx);
assert.equal(queue.length, 1);
const at = Math.floor(Date.now() / 1000) - 10;
sqlite
  .prepare('UPDATE users SET next_reminder_check=? WHERE telegram_id=11')
  .run(at);
await notify({ owner: 11, at });
await notify({ owner: 11, at });
assert.equal(sent.length, 1);
assert.equal(sent[0].chat_id, 11);
await prefs({ ...input, enabled: false }, ctx);
assert.equal((await prefs({ action: 'reminders' }, ctx)).items.length, 0);
await notify({ owner: 11, at });
assert.equal(sent.length, 1);
console.log('Preferences, trash and reminders passed');
