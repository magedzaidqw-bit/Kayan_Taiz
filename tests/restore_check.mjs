// فحص استعادة النسخة الاحتياطية الكاملة في كيان. التشغيل من مجلد المستودع:   node tests/restore_check.mjs
// بلا اعتماديات وبلا شبكة: يقتطع دوال الاستعادة من index.html ويشغّلها ببدائل وهمية وبيانات مصطنعة.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const html = fs.readFileSync(process.argv[2] || path.join(ROOT, 'index.html'), 'utf8');
function cut(from, to) {
  const a = html.indexOf(from), b = html.indexOf(to, a);
  if (a < 0 || b < 0) throw new Error('marker not found: ' + from + ' .. ' + to);
  return html.slice(a, b);
}
const code = cut('const KAYAN_BACKUP_TABLES', 'async function fetchWholeTable')
  + cut('const KAYAN_RESTORE_KEYS', 'function importData(event)');

let pass = 0, fail = 0;
function check(name, cond) { if (cond) pass++; else { fail++; console.log('FAIL: ' + name); } }

// بيئة وهمية: كل ما تلمسه دوال الاستعادة من خارجها
function makeEnv(opt) {
  opt = opt || {};
  const env = { requests: [], alerts: [], confirms: [], loads: 0, saves: 0, renders: 0, queue: opt.queue || [] };
  const factory = new Function('supaRequest', 'alert', 'confirm', 'isOwner', 'kayanFlush', 'kayanQueue', 'saveDataSync',
    '_saveDataNow', 'loadFromCloud', 'render', 'console',
    'var _kayanSaveTimer = null; var leases = {"9":{"tenantName":"قديم"}}; var history = {};\n' + code
    + '\nreturn { checkBackupFile, restoreBackupTables, restoreBackup, state: function() { return { leases: leases, history: history }; } };');
  env.api = factory(
    async function supaRequest(p, o) {
      env.requests.push({ path: p, options: o });
      if (opt.failTable && p.indexOf(opt.failTable + '?') === 0) throw new Error('Supabase error 403: {"message":"new row violates row-level security policy"}');
      return [];
    },
    function alert(m) { env.alerts.push(String(m)); },
    function confirm(m) { env.confirms.push(String(m)); return opt.decline ? false : true; },
    function isOwner() { return !opt.notOwner; },
    async function kayanFlush() { if (opt.flushFails) throw new Error('offline'); },
    function kayanQueue() { return env.queue; },
    async function saveDataSync() { env.saves++; if (opt.saveLeavesQueue) env.queue = [{ id: 'x' }]; },
    async function _saveDataNow() {},
    async function loadFromCloud() { env.loads++; },
    function render() { env.renders++; },
    { error: function() {}, log: function() {} }
  );
  return env;
}

function fullBackup() {
  return {
    version: 2, exportedAt: '2026-12-01T10:00:00.000Z',
    leases: { '1': { aptId: 1, tenantName: 'مستأجر تجريبي' } },
    history: { '2': [{ recordId: 'h2', tenantName: 'سابق تجريبي' }] },
    tables: {
      leases: [{ id: 'uuid-l1', apt_id: '1', tenant_name: 'مستأجر تجريبي' }],
      history: [{ id: 'uuid-h1', record_id: 'h2', apt_id: '2' }, { id: 'uuid-h2', record_id: 'h3', apt_id: '3' }],
      payments: [{ id: 'uuid-p1', apt_id: '1', year: 2026, month: 11, lease_start: '2026-11-05', paid: true, amount: 1000 }],
      expenses: [{ id: 'e1', date: '2026-11-03', amount: 100, currency: 'SAR', note: 'a' }],
      extra_income: [{ id: 'i1', date: '2026-11-04', amount: 50, currency: 'SAR', note: 'b' }],
      meter_readings: [{ id: 'uuid-m1', apt_id: '1', year: 2026, month: 11, elec_reading: 10, water_reading: 5 }],
      month_closures: [{ id: 'c1', from_date: '2026-11-01', to_date: '2026-11-30', total_rent: 1000, net_profit: 900 }],
      activity_log: [{ id: 'uuid-a1', user_email: 'staff@example.test', action: 'x', details: '' }]
    }
  };
}
const ALL = ['leases', 'history', 'payments', 'expenses', 'extra_income', 'meter_readings', 'month_closures', 'activity_log'];
const tableOf = function(r) { return r.path.split('?')[0]; };

// 1) نسخة كاملة: تُكتب الجداول الثمانية كلها، كلٌّ بمفتاحه
{
  const env = makeEnv();
  const ok = await env.api.restoreBackup(fullBackup());
  check('full: returns true', ok === true);
  check('full: 8 tables written in order', JSON.stringify(env.requests.map(tableOf)) === JSON.stringify(ALL));
  const want = { leases: 'apt_id', history: 'record_id', payments: 'apt_id,year,month,lease_start', expenses: 'id',
    extra_income: 'id', meter_readings: 'apt_id,year,month', month_closures: 'id', activity_log: 'id' };
  check('full: upsert key per table', env.requests.every(function(r) { return r.path === tableOf(r) + '?on_conflict=' + want[tableOf(r)]; }));
  check('full: all are merge upserts', env.requests.every(function(r) { return r.options.method === 'POST' && r.options.prefer === 'resolution=merge-duplicates,return=minimal'; }));
  check('full: no DELETE issued', env.requests.every(function(r) { return r.options.method !== 'DELETE'; }));
  check('full: history sent whole', env.requests[1].options.body.length === 2);
  check('full: uuid id stripped where key is not id', ['leases', 'history', 'payments', 'meter_readings'].every(function(n) {
    return env.requests.find(function(r) { return tableOf(r) === n; }).options.body.every(function(row) { return !('id' in row); }); }));
  check('full: id kept where it is the key', ['expenses', 'extra_income', 'month_closures', 'activity_log'].every(function(n) {
    return env.requests.find(function(r) { return tableOf(r) === n; }).options.body.every(function(row) { return !!row.id; }); }));
  check('full: one confirm with counts', env.confirms.length === 1 && env.confirms[0].indexOf('السجل 2') >= 0 && env.confirms[0].indexOf('المدفوعات 1') >= 0 && env.confirms[0].indexOf('2026-12-01') >= 0);
  check('full: state reloaded from cloud once', env.loads === 1);
  check('full: success message', env.alerts.length === 1 && env.alerts[0].indexOf('✅') === 0);
}

// 2) ملف قديم (عقود وسجل فقط): لا يُلمس أي جدول آخر
{
  const env = makeEnv();
  const ok = await env.api.restoreBackup({ version: 1, exportedAt: '2026-06-01T00:00:00Z', leases: { '1': { aptId: 1, tenantName: 'أ' } }, history: { '2': [{ recordId: 'h2' }] } });
  check('legacy: returns true', ok === true);
  check('legacy: no direct table writes at all', env.requests.length === 0);
  check('legacy: saved through the normal save', env.saves === 1 && env.renders === 1);
  check('legacy: leases/history replaced in memory', env.api.state().leases['1'].tenantName === 'أ' && !env.api.state().leases['9'] && env.api.state().history['2'].length === 1);
  check('legacy: confirm shows counts', env.confirms.length === 1 && env.confirms[0].indexOf('العقود 1') >= 0 && env.confirms[0].indexOf('السجل 1') >= 0);
  check('legacy: success message', env.alerts.length === 1 && env.alerts[0].indexOf('✅') === 0);
}
{
  const env = makeEnv({ saveLeavesQueue: true });
  const ok = await env.api.restoreBackup({ leases: { '1': { aptId: 1 } }, history: {} });
  check('legacy offline: not reported as success', ok === false && env.alerts.length === 1 && env.alerts[0].indexOf('✅') < 0 && env.alerts[0].indexOf('هذا الجهاز فقط') >= 0);
}
// ملف جديد ينقصه جداول: تُكتب الموجودة فقط
{
  const b = fullBackup(); b.tables = { leases: b.tables.leases, history: b.tables.history };
  const env = makeEnv();
  await env.api.restoreBackup(b);
  check('partial file: only present tables written', JSON.stringify(env.requests.map(tableOf)) === JSON.stringify(['leases', 'history']));
}

// 3) ملف تالف: لا كتابة ولا سؤال
{
  const bad = [
    null, [], 'نص', 42, {},
    { leases: {}, history: [] },
    { leases: [], history: {} },
    { leases: {}, history: { '1': 'x' } },
    { leases: { '1': 'x' }, history: {} },
    { tables: [] },
    { tables: {} },
    { tables: { unknown_table: [] } },
    Object.assign(fullBackup(), { tables: Object.assign(fullBackup().tables, { payments: { a: 1 } }) }),
    Object.assign(fullBackup(), { tables: Object.assign(fullBackup().tables, { expenses: ['x'] }) }),
    Object.assign(fullBackup(), { tables: Object.assign(fullBackup().tables, { history: [{ apt_id: '2' }] }) }),
    Object.assign(fullBackup(), { tables: Object.assign(fullBackup().tables, { meter_readings: [{ apt_id: '1', year: 2026 }] }) })
  ];
  let clean = 0;
  for (const data of bad) {
    const env = makeEnv();
    const ok = await env.api.restoreBackup(data);
    const st = env.api.state();
    if (ok === false && env.requests.length === 0 && env.saves === 0 && env.confirms.length === 0 && env.loads === 0
      && env.alerts.length === 1 && env.alerts[0] === 'الملف غير صحيح أو تالف' && st.leases['9']) clean++;
    else console.log('  malformed case not rejected cleanly: ' + JSON.stringify(data).slice(0, 80));
  }
  check('malformed: all ' + bad.length + ' bad files write nothing', clean === bad.length);
}

// 4) فشل جدول: توقف وتقرير صريح بما نجح وما فشل وما لم يُحاوَل
{
  const env = makeEnv({ failTable: 'payments' });
  const ok = await env.api.restoreBackup(fullBackup());
  check('failure: returns false', ok === false);
  check('failure: stops at failing table', JSON.stringify(env.requests.map(tableOf)) === JSON.stringify(['leases', 'history', 'payments']));
  const msg = env.alerts[0] || '';
  check('failure: single message, not success', env.alerts.length === 1 && msg.indexOf('✅') < 0 && msg.indexOf('لم تكتمل') >= 0);
  check('failure: names succeeded tables', /استُعيد: العقود 1، السجل 2\n/.test(msg));
  check('failure: names failed table', /فشل: المدفوعات\n/.test(msg));
  check('failure: names untouched tables', /لم يُحاوَل: المصروفات، الدخل الإضافي، العدادات، الإقفالات، سجل النشاط\n/.test(msg));
  check('failure: shows server error', msg.indexOf('Supabase error 403') >= 0);
  check('failure: state still reloaded for what was written', env.loads === 1);
  const r = await makeEnv({ failTable: 'leases' }).api.restoreBackupTables(fullBackup().tables, ALL);
  check('failure on first table: nothing done, 7 skipped', r.done.length === 0 && r.failed === 'leases' && r.skipped.length === 7);
}

// 5) موانع قبل الكتابة
{
  let env = makeEnv({ notOwner: true });
  check('non-owner: nothing written', (await env.api.restoreBackup(fullBackup())) === false && env.requests.length === 0 && env.confirms.length === 0);
  env = makeEnv({ decline: true });
  check('declined confirm: nothing written', (await env.api.restoreBackup(fullBackup())) === false && env.requests.length === 0 && env.alerts.length === 0);
  env = makeEnv({ flushFails: true });
  check('pending edits cannot upload: nothing written', (await env.api.restoreBackup(fullBackup())) === false && env.requests.length === 0 && env.alerts[0].indexOf('لم تبدأ الاستعادة') >= 0);
}

// 6) جدول كبير يُرسل على دفعات، وجدول فارغ لا يُرسل ولا يمسح شيئاً
{
  const b = fullBackup();
  b.tables.payments = Array.from({ length: 1200 }, function(_, i) { return { id: 'u' + i, apt_id: '1', year: 2000 + i, month: 1, lease_start: '' }; });
  b.tables.expenses = [];
  const env = makeEnv();
  await env.api.restoreBackup(b);
  const sizes = env.requests.filter(function(r) { return tableOf(r) === 'payments'; }).map(function(r) { return r.options.body.length; });
  check('chunks: 1200 rows sent as 500+500+200', JSON.stringify(sizes) === '[500,500,200]');
  check('empty table: no request', !env.requests.some(function(r) { return tableOf(r) === 'expenses'; }));
}

console.log('restore_check: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
