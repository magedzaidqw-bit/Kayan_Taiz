// فحص أن فشل الرفع للسحابة يظهر للمستخدم ولا يُعرض كنجاح في كيان. التشغيل من مجلد المستودع:   node tests/save_failure_check.mjs
// بلا اعتماديات وبلا شبكة: يقتطع الدوال الحقيقية (ومعها طابور الكتابة) من index.html ويشغّلها ببدائل وهمية وبيانات مصطنعة.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const html = fs.readFileSync(process.argv[2] || path.join(ROOT, 'index.html'), 'utf8');
function cut(from, to) {
  const a = html.indexOf(from), b = html.indexOf(to, a + from.length);
  if (a < 0 || b < 0) throw new Error('marker not found: ' + from + ' .. ' + to);
  return html.slice(a, b);
}
const code = [
  cut('const KAYAN_QUEUE_KEY', '// تنبيه ثابت'),                              // الطابور الحقيقي: supaFetch و kayanFlush
  cut('function kayanSaveFailMsg', 'async function loadFromCloud'),           // الحفظ والحذف
  cut('async function cleanupPaymentsForLease', '// ════'),
  cut('function parsePaymentKey', 'function findOrphanPayments'),
  cut('async function deleteOrphanPaymentByKey', '// ── البحث في السجل'),
  cut('function localYMD', '\n}\n') + '\n}\n',
  cut('function depositOf', '\n}\n') + '\n}\n',
  cut('var AGREED_RENT_LABEL', 'async function confirmVacate'),                 // الإيجار الأصلي المحفوظ مع الإخلاء
  cut('function findHistoryLease', 'function printHistoryContract'),          // التراجع عن الإخلاء
  cut('async function saveNewTenant', '// ── نقل نزيل'),                      // التأجير الجديد
  cut('async function closeAndArchivePeriod', 'function renderClosureHistory') // إقفال الفترة والشهر
].join('\n');

let pass = 0, fail = 0;
function check(name, cond) { if (cond) pass++; else { fail++; console.log('FAIL: ' + name); } }
const DEVICE_ONLY = 'هذا الجهاز فقط';

function makeEnv(opt) {
  opt = opt || {};
  const env = { online: opt.online !== false, requests: [], errors: [], alerts: [], closed: 0, printed: 0, store: new Map(), queueBroken: !!opt.queueBroken };
  const fields = Object.assign({
    nt_apt: '5', nt_name: 'مستأجر تجريبي', nt_id: '123', nt_elec_meter: '10', nt_water_meter: '10', nt_contract: '150',
    nt_nat: 'x', nt_comp: '1', nt_dep: '300', nt_start: '2026-12-01', nt_months: '1', nt_end: '2027-01-01', nt_price: '1000', nt_notes: '',
    reportMonth: '11', reportYear: '2026'
  }, opt.fields || {});
  const els = {};
  const document = {
    getElementById: function(id) { return els[id] || (els[id] = { value: fields[id] || '', textContent: '', style: {} }); },
    querySelector: function() { return { disabled: false, textContent: '' }; }
  };
  const localStorage = {
    getItem: function(k) { return env.store.has(k) ? env.store.get(k) : null; },
    setItem: function(k, v) { if (env.queueBroken && k === 'kayan_pending_writes') throw new Error('QuotaExceededError'); env.store.set(k, String(v)); }
  };
  const factory = new Function('supaRequest', 'localStorage', 'document', 'showKayanError', 'alert', 'confirm', 'kayanShowPending', 'setTimeout', 'clearTimeout',
    'logActivity', 'render', 'closeModal', 'printContract', 'escHtml', 'getLatestMeterReading', 'isContractNumUsed', 'peekContractNum', 'buildPhoneNumber',
    'computeCustomReportData', 'computeMonthFinance', 'isOwner', 'renderCustomReport', 'renderReport', 'renderClosureHistory', 'console',
    'var APARTMENTS = [{id:5,number:5},{id:6,number:6}]; var MONTHS_AR = ["1","2","3","4","5","6","7","8","9","10","11","12"];\n'
    + 'var leases = {}, history = {}, payments = {}, expenseEntries = [], incomeEntries = [], periodClosures = [];\n' + code
    + '\nreturn { saveDataSync, _doSaveData, deleteFromSupabase, cleanupPaymentsForLease, deleteOrphanPaymentByKey, undoVacate, saveNewTenant,'
    + ' closeAndArchivePeriod, closeAndArchiveMonth, kayanQueue, kayanFlush, kayanSaveFailMsg,'
    + ' set: function(l, h) { leases = l; history = h; }, state: function() { return { leases: leases, history: history, closures: periodClosures }; },'
    + ' inFlight: function(v) { _kayanSaveInFlight = v; } };');
  env.api = factory(
    async function supaRequest(p, o) { env.requests.push({ path: p, method: (o && o.method) || 'GET' }); if (!env.online) throw new TypeError('Failed to fetch'); return []; },
    localStorage, document,
    function showKayanError(m) { env.errors.push(String(m)); },
    function alert(m) { env.alerts.push(String(m)); },
    function confirm() { return true; },
    function kayanShowPending() {}, function setTimeout() { return 1; }, function clearTimeout() {},
    function logActivity() {}, function render() {}, function closeModal() { env.closed++; }, function printContract() { env.printed++; },
    function escHtml(s) { return s; }, function getLatestMeterReading() { return null; }, function isContractNumUsed() { return false; },
    function peekContractNum() { return 150; }, function buildPhoneNumber() { return '967700000000'; },
    function computeCustomReportData() { return { fromVal: '2026-11-01', toVal: '2026-11-30', totalRent: 1000, totalIncSAR: 0, totalIncYER: 0, totalExpSAR: 100, totalExpYER: 0, netSAR: 900 }; },
    function computeMonthFinance() { return { totalRent: 1000, totalIncSAR: 0, totalIncYER: 0, totalExpSAR: 100, totalExpYER: 0 }; },
    function isOwner() { return true; }, function renderCustomReport() {}, function renderReport() {}, function renderClosureHistory() {},
    { error: function() {}, log: function() {} }
  );
  return env;
}
const lease = function() { return { aptId: 5, tenantName: 'أ', startDate: '2026-11-01', endDate: '2026-12-01', price: 1000 }; };
const vacated = function() { return { recordId: 'h6', aptId: 6, tenantName: 'ب', startDate: '2026-10-01', endDate: '2026-11-01', reason: 'إخلاء', endedAt: '2026-11-01T00:00:00Z' }; };
const last = function(a) { return a[a.length - 1] || ''; };

// 1) saveDataSync: تعيد true عند الوصول للسحابة و false عند البقاء في الجهاز
{
  let env = makeEnv(); env.api.set({ 5: lease() }, { 6: [vacated()] });
  check('save online: returns true', (await env.api.saveDataSync()) === true);
  check('save online: no error shown, queue empty', env.errors.length === 0 && env.api.kayanQueue().length === 0);
  check('save online: leases and history posted', env.requests.length === 2);

  env = makeEnv({ online: false }); env.api.set({ 5: lease() }, { 6: [vacated()] });
  check('save offline: returns false (does not throw)', (await env.api.saveDataSync()) === false);
  check('save offline: user told it is on this device only', env.errors.length === 1 && env.errors[0].indexOf(DEVICE_ONLY) >= 0);
  check('save offline: both writes kept in the queue', env.api.kayanQueue().length === 2);
  check('save offline: data still on the device', JSON.parse(env.store.get('kayan_leases'))['5'].tenantName === 'أ');
  env.online = true; env.requests = [];
  await env.api.kayanFlush();
  check('queue unchanged: pending writes go up once online', env.api.kayanQueue().length === 0 && env.requests.length === 2);

  env = makeEnv({ online: false, queueBroken: true }); env.api.set({ 5: lease() }, {});
  check('save failed and not queued: returns false', (await env.api.saveDataSync()) === false);
  check('save failed and not queued: message says not saved, not "pending"', env.errors.length === 1 && env.errors[0].indexOf(DEVICE_ONLY) < 0 && env.errors[0].indexOf('تعذر الحفظ في السحابة') === 0);

  env = makeEnv(); env.api.inFlight(true);
  check('save while another save is running: not reported as confirmed', (await env.api.saveDataSync()) === false);
}

// 2) الحذف: الفشل يظهر ويُعاد كنتيجة
{
  let env = makeEnv();
  check('delete online: true, silent', (await env.api.deleteFromSupabase('history', 'record_id', 'h6')) === true && env.errors.length === 0);
  env = makeEnv({ online: false });
  check('delete offline: false', (await env.api.deleteFromSupabase('history', 'record_id', 'h6')) === false);
  check('delete offline: message says device only', env.errors.length === 1 && env.errors[0].indexOf(DEVICE_ONLY) >= 0);
  check('delete offline: stays queued', env.api.kayanQueue().length === 1);

  env = makeEnv(); await env.api.cleanupPaymentsForLease(5, '2026-11-01'); await env.api.deleteOrphanPaymentByKey('5_2026_11_2026-11-01');
  check('payment deletes online: silent', env.errors.length === 0 && env.requests.length === 2);
  env = makeEnv({ online: false }); await env.api.cleanupPaymentsForLease(5, '2026-11-01');
  check('payment cleanup offline: no longer silent', env.errors.length === 1 && env.errors[0].indexOf(DEVICE_ONLY) >= 0);
  env = makeEnv({ online: false }); await env.api.deleteOrphanPaymentByKey('5_2026_11_2026-11-01');
  check('orphan payment delete offline: no longer silent', env.errors.length === 1 && env.errors[0].indexOf(DEVICE_ONLY) >= 0);
}

// 3) تأجير جديد
{
  let env = makeEnv(); await env.api.saveNewTenant();
  check('new rental online: no warning, contract printed', env.alerts.length === 0 && env.printed === 1 && env.closed === 1 && !!env.api.state().leases[5]);
  env = makeEnv({ online: false }); await env.api.saveNewTenant();
  check('new rental offline: explicit warning, not success', env.alerts.length === 1 && env.alerts[0].indexOf('⚠️') === 0 && env.alerts[0].indexOf(DEVICE_ONLY) >= 0 && env.alerts[0].indexOf('✅') < 0);
  check('new rental offline: lease kept on device and queued', !!env.api.state().leases[5] && env.api.kayanQueue().length === 1);
}

// 4) التراجع عن الإخلاء
{
  let env = makeEnv(); env.api.set({}, { 6: [vacated()] }); await env.api.undoVacate(6, '2026-10-01');
  check('undo vacate online: success message', last(env.errors).indexOf('✅') === 0 && !!env.api.state().leases[6]);
  env = makeEnv({ online: false }); env.api.set({}, { 6: [vacated()] }); await env.api.undoVacate(6, '2026-10-01');
  check('undo vacate offline: final message is not success', last(env.errors).indexOf('✅') < 0 && last(env.errors).indexOf(DEVICE_ONLY) >= 0);
  check('undo vacate offline: no message claims success at all', env.errors.every(function(m) { return m.indexOf('✅') < 0; }));
  check('undo vacate offline: change kept on device and queued', !!env.api.state().leases[6] && env.api.kayanQueue().length >= 2);
}

// 5) إقفال الفترة وإقفال الشهر
{
  let env = makeEnv(); await env.api.closeAndArchivePeriod();
  check('period close online: success', env.alerts.length === 1 && env.alerts[0].indexOf('✅') === 0);
  env = makeEnv({ online: false }); await env.api.closeAndArchivePeriod();
  check('period close offline: warning instead of success', env.alerts.length === 1 && env.alerts[0].indexOf('✅') < 0 && env.alerts[0].indexOf(DEVICE_ONLY) >= 0 && env.api.state().closures.length === 1);
  env = makeEnv(); await env.api.closeAndArchiveMonth();
  check('month close online: success', env.alerts.length === 1 && env.alerts[0].indexOf('✅') === 0);
  env = makeEnv({ online: false }); await env.api.closeAndArchiveMonth();
  check('month close offline: warning instead of success', env.alerts.length === 1 && env.alerts[0].indexOf('✅') < 0 && env.alerts[0].indexOf(DEVICE_ONLY) >= 0 && env.api.state().closures.length === 1);
}

console.log('save_failure_check: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
