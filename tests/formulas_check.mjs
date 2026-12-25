// فحص حسابات كيان كلها بلا متصفح ولا شبكة ولا مكتبات، ببيانات وهمية. التشغيل من مجلد المستودع:   node tests/formulas_check.mjs
// يشغّل كود index.html نفسه. التعريفات المعتمدة (23 ديسمبر 2026):
//   الإيراد = العقود التي بدأت في الشهر. الكهرباء والماء بتاريخ التصفية، والإدخال اليدوي المطابق يحل محلها.
//   الإخلاء: الشهر الذي بدأ في العقد الأول لا يُرد، والأشهر المدفوعة التي لم تبدأ تُرد، والمجدَّد يُرد له فرق الأيام.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
process.env.TZ = 'Asia/Aden';
const html = fs.readFileSync(path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), 'index.html'), 'utf8');
const SRC = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);

function boot(now = '2026-12-23T11:00:00') {
  const els = {}, alerts = [], calls = [], fixed = new Date(now + '+03:00').getTime();
  class FakeDate extends Date { constructor(...a) { a.length ? super(...a) : super(fixed); } static now() { return fixed; } }
  const mk = id => ({ id, value: '', innerHTML: '', textContent: '', style: {}, dataset: {}, options: [], children: [], clientWidth: 600, offsetWidth: 300, classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    addEventListener() {}, remove() {}, appendChild(x) { return x; }, insertAdjacentHTML() {}, setAttribute() {}, getAttribute: () => null, focus() {}, click() {}, querySelector: () => null, querySelectorAll: () => [], closest: () => null,
    getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }) });
  const byId = id => (els[id] ||= mk(id)), store = {};
  const g = { console: { log() {}, warn() {}, error() {}, info() {} }, Date: FakeDate, alert: m => alerts.push(String(m)), confirm: () => true, prompt: () => null,
    document: { getElementById: byId, createElement: mk, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, body: mk('body'), head: mk('head'), documentElement: mk('html'), readyState: 'loading' },
    localStorage: { getItem: k => store[k] ?? null, setItem(k, v) { store[k] = String(v); }, removeItem(k) { delete store[k]; } }, sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    navigator: { userAgent: 'test', onLine: true }, location: { href: 'http://localhost/', search: '', hash: '', reload() {} }, addEventListener() {}, removeEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {} }),
    fetch: async (u, o) => { calls.push([String(u), o?.method || 'GET', o?.body]); return { ok: true, status: 200, json: async () => [], text: async () => '[]', headers: { get: () => null } }; },
    setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, requestAnimationFrame: () => 0, open: () => null, devicePixelRatio: 1, innerWidth: 1200, URL, Blob, atob, btoa, crypto: globalThis.crypto };
  g.window = g; g.self = g;
  const ctx = vm.createContext(g); SRC.forEach(c => vm.runInContext(c, ctx));
  const ev = c => vm.runInContext(c, ctx);
  return { ev, el: byId, alerts, calls, J: c => JSON.parse(JSON.stringify(ev(c) ?? null)), set: o => { for (const [k, v] of Object.entries(o)) ev(`${k} = ${JSON.stringify(v)}`); } };
}
let pass = 0; const fails = [], knowns = [];
async function ok(name, fn) { try { await fn(); pass++; console.log('PASS ' + name); } catch (e) { fails.push(name); console.log('FAIL ' + name + '\n  ' + String(e.message).split('\n').slice(0, 10).join('\n  ')); } }
// خطأ معروف لم يُصحح: ينبّه ولا يُسقط الفحص، وإن صُحح البرنامج يُطلب تحويله إلى ok
async function known(name, fn) { try { await fn(); } catch (e) { if (e?.code === 'ERR_ASSERTION') { knowns.push(name); console.log('خطأ معروف لم يُصحح: ' + name); } else { fails.push(name); console.log('FAIL تعذر تشغيل: ' + name + ' ' + e.message); } return; } fails.push(name); console.log('FAIL صار صحيحاً، حوّله من known إلى ok: ' + name); }

const L = (startDate, endDate, price, o = {}) => ({ tenantName: 'نزيل وهمي', startDate, endDate, price, months: '1', deposit: 300, ...o });
const H = (startDate, endDate, price, endedAt, o = {}) => L(startDate, endDate, price, { reason: 'تجديد', endedAt: endedAt + 'T09:00:00Z', recordId: startDate + price, elecMeterIn: '100', waterMeterIn: '10', elecMeterOut: '150', waterMeterOut: '15', ...o });
const fin = (e, y, m) => e.J(`computeMonthFinance(${y},${m})`);
const util = (h, inc = []) => { const e = boot(); e.set({ leases: {}, history: { 1: h }, payments: {}, expenseEntries: [], incomeEntries: inc, periodClosures: [] }); return e; };
const income = (date, amount, note, currency = 'YER') => ({ id: date + amount, date, amount, currency, note });

// ── الإيراد ──
await ok('الإيراد: العقد في شهر بدايته فقط، وأول يوم وآخر يوم في الشهر داخلان، والتأمين ليس إيراداً', () => {
  const e = boot(); e.set({ leases: { 1: L('2026-12-01', '2027-02-01', 1400, { months: '2' }), 2: L('2026-12-31', '2027-01-31', 700), 3: L('2027-01-01', '2027-02-01', 500) }, history: { 4: [L('2026-11-30', '2026-12-30', 900, { reason: 'إخلاء' })] }, payments: {}, expenseEntries: [], incomeEntries: [] });
  assert.deepEqual([[2026, 11], [2026, 12], [2027, 1], [2027, 2]].map(([y, m]) => fin(e, y, m).totalRent), [900, 2100, 500, 0]);
});
await ok('الإيراد: المحصّل + غير المحصّل = الإجمالي، والدفعة تتبع عقدها لا شهر دفعها', () => {
  const e = boot(); e.set({ leases: { 1: L('2026-12-05', '2027-01-05', 700), 2: L('2026-12-06', '2027-01-06', 800) }, history: {}, expenseEntries: [], incomeEntries: [], payments: { '1_2027_1_2026-12-05': { paid: true, amount: 700 }, '2_2026_11_2026-11-06': { paid: true, amount: 800 } } });
  const f = fin(e, 2026, 12); assert.deepEqual([f.totalRent, f.collected, f.pending], [1500, 700, 800]);
});
await ok('مجموع أشهر السنة = الفترة المخصصة للسنة كلها، لكل البنود', () => {
  const e = boot(), h = {}, x = [], inc = []; let t = 0;
  for (let a = 1; a <= 7; a++) { h[a] = []; for (let m = 1; m <= 12; m++) { const mm = String(m).padStart(2, '0'), d = String(1 + (a * 7 + m * 5) % 28).padStart(2, '0'); h[a].push(H(`2026-${mm}-${d}`, `2026-${mm}-28`, 500 + a * 10 + m, `2026-${mm}-${d}`, { elecAmount: a * 1000, waterAmount: m * 500 })); t += 500 + a * 10 + m; } }
  for (let m = 1; m <= 12; m++) { x.push({ id: 'e' + m, date: `2026-${String(m).padStart(2, '0')}-28`, amount: m, currency: m % 2 ? 'SAR' : 'YER' }); inc.push(income(`2026-${String(m).padStart(2, '0')}-01`, m * 3, 'أخرى', m % 2 ? 'YER' : 'SAR')); }
  e.set({ leases: {}, history: h, payments: {}, expenseEntries: x, incomeEntries: inc });
  const keys = ['totalRent', 'totalUtilYER', 'totalExpSAR', 'totalExpYER', 'totalIncSAR', 'totalIncYER', 'netSAR'], year = e.J("computeFinance('2026-01-01','2026-12-31')"), sum = keys.map(() => 0);
  for (let m = 1; m <= 12; m++) { const f = fin(e, 2026, m); keys.forEach((k, i) => { sum[i] += f[k]; }); }
  assert.deepEqual(sum, keys.map(k => year[k])); assert.equal(year.totalRent, t); assert.equal(year.totalUtilYER, 12 * 28000 + 7 * 39000);
});
await ok('العملتان لا تختلطان: اليمني لا يدخل صافي السعودي', () => {
  const e = boot(); e.set({ leases: { 1: L('2026-12-05', '2027-01-05', 700) }, history: {}, payments: {}, incomeEntries: [income('2026-12-02', 50, 'أخرى', 'SAR'), income('2026-12-02', 9000, 'أخرى')], expenseEntries: [{ id: 'a', date: '2026-12-03', amount: 100, currency: 'SAR' }, { id: 'b', date: '2026-12-03', amount: 4000, currency: 'YER' }] });
  const f = fin(e, 2026, 12); assert.deepEqual([f.netSAR, f.totalIncYER, f.totalExpYER], [650, 9000, 4000]);
});

// ── الكهرباء والماء ──
await ok('الكهرباء والماء: تُحسب في شهر التصفية لا شهر العقد', () => {
  const e = util([H('2026-11-10', '2026-12-10', 700, '2026-12-10', { elecAmount: 5000, waterAmount: 3000 })]);
  assert.deepEqual([fin(e, 2026, 11).totalUtilYER, fin(e, 2026, 12).totalUtilYER], [0, 8000]);
});
await ok('الكهرباء والماء: المبلغ المكتوب في التصفية يُعتمد، وإلا (الاستهلاك − 10 ك.و مجانية) و(− وحدتين ماء)', () => {
  assert.equal(fin(util([H('2026-12-01', '2027-01-01', 1, '2026-12-10', { elecAmount: 0, waterAmount: 700, elecPrice: 2, waterPrice: 3 })]), 2026, 12).totalUtilYER, 700); // الصفر المكتوب يبقى صفراً
  assert.equal(fin(util([H('2026-12-01', '2027-01-01', 1, '2026-12-10', { elecPrice: 2, waterPrice: 3 })]), 2026, 12).totalUtilYER, 40 * 2 + 3 * 3);
  assert.equal(fin(util([H('2026-12-01', '2027-01-01', 1, '2026-12-10', { elecMeterOut: '110', waterMeterOut: '12', elecPrice: 2, waterPrice: 3 })]), 2026, 12).totalUtilYER, 0);
});
await ok('الكهرباء والماء: قراءة راجعة للخلف لا تُنتج مبلغاً سالباً ويُنبَّه عليها', () => {
  const f = fin(util([H('2026-12-01', '2027-01-01', 1, '2026-12-10', { elecMeterOut: '50', waterMeterOut: '5', elecPrice: 2, waterPrice: 3 })]), 2026, 12); assert.deepEqual([f.totalUtilYER, f.utilItems[0].flagBack], [0, true]);
});
const S = () => H('2026-11-10', '2026-12-10', 700, '2026-12-10', { elecAmount: 5000, waterAmount: 3000 });
const counted = (inc, h = [S()]) => { const f = fin(util(h, inc), 2026, 12); return [f.totalUtilYER, f.totalIncYER]; };
await ok('الإدخال اليدوي المطابق يحل محل التصفية: كلاهما، أو الكهرباء وحدها، أو الماء وحده', () => {
  assert.deepEqual(counted([income('2026-12-12', 9000, 'كهرباء وماء شقة 1')]), [0, 9000]);
  assert.deepEqual(counted([income('2026-12-12', 6000, 'كهرباء شقه رقم ١')]), [3000, 9000]);
  assert.deepEqual(counted([income('2026-12-12', 2500, 'مياه شقة 1')]), [5000, 7500]);
});
await ok('الإدخال اليدوي لا يطابق: شقة أخرى، أو بلا رقم، أو أبعد من 15 يوماً، أو بيان آخر', () => {
  for (const i of [income('2026-12-12', 9000, 'كهرباء وماء شقة 2'), income('2026-12-12', 9000, 'كهرباء وماء'), income('2026-12-26', 9000, 'كهرباء وماء شقة 1'), income('2026-12-12', 9000, 'غسيل شقة 1')]) assert.deepEqual(counted([i]), [8000, 17000], i.note);
  assert.deepEqual(counted([income('2026-12-25', 9000, 'كهرباء وماء شقة 1')]), [0, 9000]); // اليوم الخامس عشر داخل
});
await ok('إدخال يدوي واحد يحل محل تصفية واحدة فقط، وهي الأقرب تاريخاً', () => {
  const near = H('2026-12-10', '2027-01-10', 700, '2026-12-14', { elecAmount: 100, waterAmount: 200, recordId: 'z' });
  assert.deepEqual(counted([income('2026-12-13', 9000, 'كهرباء وماء شقة 1')], [S(), near]), [8000, 17000]);
});

// ── سعر الصرف ──
await ok('سعر الصرف: آخر إقفال حتى نهاية الشهر، وإلا أقرب سعر، وبلا إقفالات صفر', () => {
  const e = boot(); e.set({ periodClosures: [{ toDate: '2026-11-30', exchangeRate: 420 }, { toDate: '2026-09-30', exchangeRate: 400 }, { toDate: '2026-10-31', exchangeRate: 0 }] });
  assert.deepEqual(['2026,12', '2026,11', '2026,10', '2026,8'].map(x => e.ev(`rateForMonth(${x})`)), [420, 420, 400, 400]); e.set({ periodClosures: [] }); assert.equal(e.ev('rateForMonth(2026,12)'), 0);
});

// ── رد الإيجار عند الإخلاء ──
const vac = (e, l, d, f = 'vacateRent') => e.ev(`${f}(${JSON.stringify(l)}, new Date('${d}T09:00:00')).price`);
await ok('مثال ماجد: شهران مقدماً (1400) وخروج بعد انتهاء الأول، يُرد 700', () => {
  const e = boot(), l = L('2026-11-01', '2027-01-01', 1400, { months: '2' }); assert.equal(1400 - vac(e, l, '2026-12-01'), 700); assert.equal(1400 - vac(e, l, '2026-12-02'), 0);
});
await ok('عقد أول لشهر: لا يُرد شيء في أي يوم. والمجدَّد يُرد له فرق أيامه', () => {
  const e = boot(); for (let d = 1; d <= 30; d++) assert.equal(vac(e, L('2026-11-01', '2026-12-01', 700), `2026-11-${String(d).padStart(2, '0')}`), 700);
  assert.equal(vac(e, L('2026-11-01', '2026-12-01', 750, { isRenewal: true }), '2026-11-11'), 250); assert.equal(vac(e, L('2026-11-01', '2026-12-01', 750, { isRenewal: true }), '2026-12-05'), 750);
});
await ok('الإخلاء في كل الأيام ولكل المدد: لا يزيد عن المتفق عليه، ولا يقل كلما طالت الإقامة، والعقد الأول يدفع أشهراً كاملة', () => {
  const e = boot(); const bad = e.J(`(function(){ var bad = [];
    ['2026-01-31','2026-02-28','2026-08-15','2026-12-31'].forEach(function(s){ [1,2,3,6].forEach(function(n){ [false,true].forEach(function(rn){
      var l = { price: 700*n, months: String(n), startDate: s, endDate: addMonths(s,n), isRenewal: rn }, last = 0;
      for (var d = 0; d <= n*31+5; d++) { var t = new Date(s+'T09:00:00'); t.setDate(t.getDate()+d); var p = vacateRent(l,t).price;
        if (p > l.price || p < last || p <= 0 || (!rn && p % 700)) bad.push([s,n,rn,d,p]); last = p; }
      if (last !== l.price) bad.push([s,n,rn,'end',last]); }); }); }); return bad; })()`);
  assert.deepEqual(bad.slice(0, 5), []);
});

// ── التسعير ──
await ok('نزيل جديد بالأيام: أقل من 10 أيام 150%، و10 إلى 24 يوماً 125%، و25 فأكثر السعر الأساسي، ثم الخصم', () => {
  const e = boot(), P = e.ev('APARTMENTS[0].price'), id = e.ev('APARTMENTS[0].id'), at = (d, disc = 0) => { for (const [k, v] of Object.entries({ nt_apt: id, nt_duration_type: 'days', nt_days: d, nt_discount: disc })) e.el(k).value = String(v); e.ev('calcNewTenantPrice()'); return Number(e.el('nt_price').value); };
  assert.deepEqual([9, 10, 24, 25].map(d => at(d)), [[9, 1.5], [10, 1.25], [24, 1.25], [25, 1]].map(([d, m]) => Math.round(P / 30 * d * m))); assert.equal(at(25, 50), Math.round(P / 30 * 25) - 50); assert.equal(at(9, 99999), 0);
});
await ok('التجديد: الأيام بلا زيادة، والأشهر × السعر، والخصم مرة واحدة', () => {
  const e = boot(), at = o => { for (const [k, v] of Object.entries({ f_base_price: 900, f_discount: 0, ...o })) e.el(k).value = String(v); e.ev('calcRenewalPrice()'); return Number(e.el('f_price').value); };
  assert.equal(at({ f_duration_type: 'days', f_days: 10 }), 300); assert.equal(at({ f_duration_type: 'months', f_months: 3 }), 2700); assert.equal(at({ f_duration_type: 'months', f_months: 3, f_discount: 100 }), 2600);
});

// ── أخطاء معروفة ──
const vacated = async (rent, notes) => {
  const e = boot(); e.set({ leases: { 1: L('2026-11-23', '2027-01-23', 1400, { aptId: 1, months: '2', elecMeterIn: '1', waterMeterIn: '1', notes }) }, history: {}, payments: {}, expenseEntries: [], incomeEntries: [], meterReadings: {} });
  e.ev("var sent = null; supaRequest = async function(p, o){ sent = o.body.p_hist; return []; }; supaFetch = async function(){ return []; }; saveDataSync = async function(){ return true; }; kayanFlush = async function(){}; deleteFromSupabase = async function(){ return true; }; logActivity = function(){}; render = function(){}; closeModal = function(){}");
  for (const [k, v] of Object.entries({ vc_rent: rent, vc_elec: 100, vc_water: 10, vc_eprice: 1000, vc_wprice: 15000, vc_eamt: 0, vc_wamt: 0 })) e.el(k).value = String(v);
  await e.ev('confirmVacate(1)'); if (e.ev('history[1].length') !== 1 || e.ev('history[1][0].price') !== rent) throw new Error('الإخلاء لم يتم: ' + e.alerts.join(' | '));
  return e;
};
const back = async e => { await e.ev("undoVacate(1,'2026-11-23')"); if (!e.ev('leases[1]')) throw new Error('التراجع لم يتم'); return [e.ev('Number(leases[1].price)'), e.ev('leases[1].notes'), e.ev('history[1].length')]; };
await ok('التراجع عن إخلاء رُدّ فيه مبلغ: يعود الإيجار الأصلي والملاحظات كما كانت، ويصح من السحابة أيضاً', async () => {
  for (const notes of ['', 'ملاحظة أولى\nوثانية']) {
    const e = await vacated(700, notes); assert.equal(e.ev('sent.price'), 700); assert.equal(e.ev('sent.notes'), e.ev('history[1][0].notes')); // ما يصل السحابة هو ما يبقى في الجهاز
    assert.deepEqual(await back(e), [1400, notes, 0]);
  }
});
await ok('الإخلاء بلا رد لا يغيّر الملاحظات، والرد الكامل (صفر) يعود بالأصل', async () => {
  const e = await vacated(1400, 'ملاحظة'); assert.equal(e.ev('history[1][0].notes'), 'ملاحظة'); assert.deepEqual(await back(e), [1400, 'ملاحظة', 0]);
  assert.deepEqual(await back(await vacated(0, '')), [1400, '', 0]);
});
await ok('إخلاء ثم تراجع ثم إخلاء: لا يتكرر سطر الإيجار الأصلي', async () => {
  const e = await vacated(700, ''); await back(e); await e.ev('confirmVacate(1)');
  assert.equal(e.ev('history[1][0].notes').split('\n').length, 1); assert.deepEqual(await back(e), [1400, '', 0]);
});
await ok('إخلاء قديم بلا إيجار أصلي محفوظ: يعود بالمسجّل دون اختراع رقم', async () => {
  const e = await vacated(700, ''); e.ev("history[1][0].notes = ''"); assert.deepEqual(await back(e), [700, '', 0]);
});
await ok('نهاية العقد: 31 يناير ينتهي آخر فبراير (28 أو 29)، وبقية الأيام في اليوم نفسه من الشهر', () => {
  const add = (s, n) => boot().ev(`addMonths('${s}',${JSON.stringify(n)})`);
  assert.deepEqual([['2027-01-31', 1], ['2027-01-29', 1], ['2028-01-31', 1], ['2027-01-31', 2], ['2027-03-31', 1], ['2026-12-31', '2'], ['2026-12-31', 1], ['2026-12-15', 1], ['2027-01-28', 12]].map(a => add(...a)),
    ['2027-02-28', '2027-02-28', '2028-02-29', '2027-03-31', '2027-04-30', '2027-02-28', '2027-01-31', '2027-01-15', '2028-01-28']);
});

console.log(`\nformulas_check: ${pass} passed, ${fails.length} failed, ${knowns.length} known`); process.exitCode = fails.length ? 1 : 0;
