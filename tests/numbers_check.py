"""فحص توحيد الأرقام والتسعير والإخلاء في كيان ببيانات وهمية فقط.

التشغيل من مجلد المستودع:   python3 tests/numbers_check.py
يحتاج: pip install playwright && playwright install chromium
الشبكة كلها محاكاة. الساعة مثبّتة على 2026-12-23.
"""
import asyncio, functools, http.server, json, os, sys, threading
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('localhost', 0), functools.partial(H, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = 'http://localhost:%d/' % srv.server_port

def row(apt, start, end, price, **k):
    return dict(dict(apt_id=str(apt), tenant_name='مستأجر%s' % apt, tenant_id='1', tenant_id_type='x', tenant_phone='967700000000',
                nationality='y', companions=1, deposit=300, start_date=start, end_date=end, duration='1', price=price, notes='',
                contract_num=200 + apt, elec_meter_in='100', water_meter_in='10', is_renewal=False, rented_at=start + 'T06:00:00Z'), **k)
def hist(rid, apt, start, end, price, ended, e, w, **k):
    return row(apt, start, end, price, record_id=rid, reason='تجديد', ended_at=ended + 'T09:00:00Z',
               **dict(dict(elec_meter_out='200', water_meter_out='20', elec_amount=e, water_amount=w), **k))
DB = {
 'leases': [row(1, '2026-12-10', '2027-01-10', 1100),                    # عقد أول بسعر أقل من القائمة (1200)
            row(2, '2026-12-13', '2027-01-13', 750, is_renewal=True),    # مجدَّد بسعر أقل من القائمة (800)
            row(4, '2026-11-20', '2027-01-20', 2400, duration='2')],     # يمتد على شهرين
 'history': [hist('a', 1, '2026-11-10', '2026-12-10', 1200, '2026-12-10', 5000, 3000),
             hist('b', 2, '2026-11-13', '2026-12-13', 800, '2026-12-13', 7000, 1000),   # له إدخال يدوي يطابقه
             hist('c', 3, '2026-11-01', '2026-12-01', 900, '2026-12-01', None, None, elec_meter_in=None, water_meter_in=None)],  # بلا قراءة دخول
 'payments': [dict(apt_id='1', year=2026, month=12, paid=True, paid_date='2026-12-10T09:00:00Z', amount=1100, lease_start='2026-12-10'),
              dict(apt_id='9', year=2026, month=12, paid=True, paid_date='2026-12-11T09:00:00Z', amount=999, lease_start='2026-12-09')],  # دفعة يتيمة
 'meter_readings': [], 'activity_log': [],
 'expenses': [dict(id='e1', date='2026-12-03', amount=4100, currency='YER', note='a'), dict(id='e2', date='2026-12-31', amount=50, currency='SAR', note='b')],
 'extra_income': [dict(id='i1', date='2026-12-14', amount=9000, currency='YER', note='كهرباء وماء شقة ٢ (من 13/11)')],
 'month_closures': [dict(id='c', from_date='2026-11-01', to_date='2026-11-30', total_rent=1, exchange_rate=410, net_profit=1, salaries=0, total_exp_sar=0, total_exp_yer=0, closed_at='2026-12-01')]}
CALLS, DLG, FAILS = [], [], []
async def route(r):
    u = r.request.url
    if u.startswith(BASE): return await r.continue_()
    if 'supabase.co/rest' in u:
        name = u.split('/rest/v1/')[1].split('?')[0]
        if r.request.method == 'GET': return await r.fulfill(json=DB.get(name, []))
        CALLS.append((name, r.request.post_data)); return await r.fulfill(status=200, body='')
    return await r.fulfill(body='', content_type='application/javascript')
def check(name, got, want):
    ok = got == want
    print(('PASS ' if ok else 'FAIL ') + name + ('' if ok else '  got=%r want=%r' % (got, want)))
    if not ok: FAILS.append(name)

async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch()
        ctx = await br.new_context(service_workers='block', timezone_id='Asia/Kuwait'); await ctx.route('**/*', route)
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        REFUSE = []
        async def ond(d):
            DLG.append(d.message)
            await (d.dismiss() if any(x in d.message for x in REFUSE) else d.accept())
        pg.on('dialog', lambda d: asyncio.ensure_future(ond(d)))
        await pg.clock.set_fixed_time('2026-12-23T08:00:00Z')
        await pg.goto(BASE + 'index.html')
        await pg.evaluate("localStorage.setItem('kayan_access_token','a');localStorage.setItem('kayan_user_email','kayan241461@gmail.com')")
        await pg.reload(); await pg.wait_for_function("Object.keys(leases).length===3 && periodClosures.length===1"); await pg.wait_for_timeout(300)

        # ── إيراد ديسمبر واحد في كل مكان: 1100 + 750 = 1850 ──
        check('الإيراد: بطاقة لوحة التحكم', await pg.evaluate("statsContainer.innerText.includes('1,850')"), True)
        check('الإيراد: ملخص اللوحة (إجمالي، مسدد، غير مسدد)', await pg.evaluate("['1,850','1,100','750'].every(x=>monthlySummary.innerText.includes(x))"), True)
        await pg.evaluate("switchTab('reports'); initReport(); reportMonth.value=12; reportYear.value=2026; monExRate.value=410; renderReport(); customFrom.value='2026-12-01'; customTo.value='2026-12-31'; renderCustomReport()")
        check('الإيراد: التقرير الشهري', await pg.evaluate("reportRentTotal.innerText.includes('1,850')"), True)
        check('الإيراد: الفترة المخصصة تطابقه ولا تعد الدفعة اليتيمة', await pg.evaluate("computeCustomReportData().totalRent"), 1850)
        check('الإيراد: دالة المخطط', await pg.evaluate("calcMonthRentTotal(2026,12)"), 1850)
        check('الإيراد: عقد الشهرين يُحسب في شهر بدايته فقط', await pg.evaluate("calcMonthRentTotal(2026,11)"), 2400 + 1200 + 800 + 900)
        check('الإيراد: التقرير المطبوع', await pg.evaluate("buildReportHTML().html.includes('الإجمالي: 1,850')"), True)

        # ── الكهرباء والماء: 8000 (شقة 1) + 9000 يدوي (شقة 2، يحل محل 8000) = 17000 ──
        check('كهرباء وماء: بلا تكرار مع الإدخال اليدوي', await pg.evaluate("(()=>{const f=computeMonthFinance(2026,12);return [f.totalUtilYER,f.totalManualIncYER,f.totalIncYER]})()"), [8000, 9000, 17000])
        check('كهرباء وماء: سجل بلا قراءة دخول يُنبَّه عليه ولا يُحسب', await pg.evaluate("computeMonthFinance(2026,12).utilItems.filter(u=>u.flagNoBaseline).map(u=>u.counted)"), [0])
        check('لوحة التحكم: تصفيات الشهر', await pg.evaluate("monthlySummary.innerText.includes('16,000')"), True)
        # الصافي: 1850-50 + (17000-4100)/410 = 1800+31.46 = 1831.46
        await pg.evaluate("async()=>{monSalEmployee.value=0;monSalEmployeePct.value=0;monSalManagerBase.value=0;monSalManagerPct.value=0;await closeAndArchiveMonth()}")
        check('الإقفال يشمل الكهرباء والماء', await pg.evaluate("(()=>{const c=periodClosures[periodClosures.length-1];return [c.totalRent,c.totalIncYER,Math.round(c.netProfit*100)/100]})()"), [1850, 17000, 1831.46])
        await pg.evaluate("reportMonth.value=12;reportYear.value=2026;monExRate.value='';renderReport()")
        check('تنبيه عند غياب سعر الصرف، وإشارة للشهر المقفل', await pg.evaluate("[monReportSummary.innerText.includes('أدخل سعر الصرف'),monReportSummary.innerText.includes('الشهر مقفل')]"), [True, True])

        # ── تنبيه إقفال شهر بلا مصاريف (أكتوبر بلا مصاريف في البيانات الوهمية) ──
        check('إقفال: لا تنبيه عند وجود مصاريف', any('لا توجد أي مصاريف' in m for m in DLG), False)
        n = await pg.evaluate("periodClosures.length"); REFUSE.append('لا توجد أي مصاريف'); DLG.clear()
        await pg.evaluate("async()=>{reportMonth.value=10;reportYear.value=2026;await closeAndArchiveMonth()}")
        check('إقفال: تنبيه بلا مصاريف، والرفض يمنع الإقفال', [any('أكتوبر 2026' in m for m in DLG), await pg.evaluate("periodClosures.length") - n], [True, 0])
        await pg.evaluate("async()=>{customFrom.value='2026-10-01';customTo.value='2026-10-31';await closeAndArchivePeriod()}")
        check('إقفال الفترة: الرفض يمنع الإقفال', await pg.evaluate("periodClosures.length") - n, 0)
        REFUSE.clear(); await pg.evaluate("async()=>{await closeAndArchiveMonth()}")
        check('إقفال: القبول يكمل الإقفال', await pg.evaluate("periodClosures.length") - n, 1)
        check('العقد: بند الاسترداد بنصه المعتمد', await pg.evaluate("getContractHTML(1).includes('الإيجار المدفوع مقدماً عن الشهر الكامل غير قابل للاسترداد في جميع الأحوال')"), True)

        # ── التسعير: القيمة × عدد الأشهر ──
        async def renew(m): return await pg.evaluate("m=>{openRenewModal(1);f_months.value=m;updateEnd();const v=f_price.value;closeModal();return v}", m)
        check('تجديد شهر / 3 أشهر', [await renew('1'), await renew('3')], ['1200', '3600'])
        check('نزيل جديد 3 أشهر', await pg.evaluate("(()=>{openNewTenantModal();nt_apt.value='5';nt_months.value='3';updateNTEnd();calcNewTenantPrice();const v=nt_price.value;closeModal();return v})()"), '3600')
        check('العقد المطبوع: إجمالي المدة لا «شهري»', await pg.evaluate("(()=>{const h=getContractHTML(4);return [h.includes('إجمالي إيجار المدة'),h.includes('الإيجار الشهري'),h.includes('مدة الإيجار شهر واحد وينتهي')]})()"), [True, False, True])
        check('العقد المطبوع: عقد الشهر كما كان', await pg.evaluate("(()=>{const h=getContractHTML(1);return [h.includes('إجمالي إيجار المدة'),h.includes('الإيجار الشهري'),h.includes('مدة الإيجار شهر واحد وينتهي')]})()"), [False, True, True])
        check('التأمين: صفر يبقى صفراً والفارغ 300', await pg.evaluate("[depositOf('0'),depositOf(0),depositOf(''),depositOf(null),depositOf('150')]"), [0, 0, 300, 300, 150])

        # ── الإخلاء المبكر ──
        async def leave(apt, rent=None):
            CALLS.clear(); DLG.clear()
            await pg.evaluate("([a,r])=>{vacate(a);vc_elec.value=100;vc_water.value=10;if(r!==null)vc_rent.value=r}", [apt, rent])
            shown = await pg.evaluate("vc_rent.value"); await pg.evaluate("a=>confirmVacate(a)", apt); await pg.wait_for_timeout(200)
            c = [x for x in CALLS if x[0] == 'rpc/vacate_lease']
            return shown, (json.loads(c[0][1])['p_hist']['price'] if c else None)
        check('إخلاء: مبلغ أعلى من المتفق عليه مرفوض', (await leave(1, 1120))[1], None); await pg.evaluate("closeModal()")
        check('إخلاء: العقد الأول لا يُرد منه شيء', await leave(1), ('1100', 1100))
        # المجدَّد: 750 ÷ 30 × 10 أيام = 250 (من السعر المتفق عليه لا سعر القائمة)
        check('إخلاء: المجدَّد يُحسب بالأيام الفعلية', await leave(2), ('250', 250))
        check('إخلاء: رسالة التأكيد تذكر المبلغ المردود', any('500' in m for m in DLG), True)
        check('النقل: لا يزيد عن المتفق عليه', await pg.evaluate("[proratedRent({price:1100,startDate:'2026-12-01',endDate:'2027-01-01'},new Date('2026-12-29')).price<=1100, proratedRent({price:1100,startDate:'2026-12-08',endDate:'2027-01-08'},new Date('2026-12-22')).price]"), [True, 513])
        # عقد أول لشهرين مدفوع مقدماً (1400): الشهر الذي بدأ لا يُرد، والذي لم يبدأ يُرد
        vr = "([p,d])=>vacateRent({price:1400,startDate:'2026-11-25',endDate:'2027-01-25',months:'2',...p},new Date(d+'T09:00:00')).price"
        check('إخلاء عقد شهرين: داخل الأول / نهايته / بعد بدء الثاني / نهاية المدة',
              [await pg.evaluate(vr, [{}, d]) for d in ('2026-12-05', '2026-12-25', '2026-12-26', '2027-01-25')], [700, 700, 1400, 1400])
        check('إخلاء عقد 3 أشهر يبدأ يوم 31', [await pg.evaluate(vr, [{'price': 2100, 'months': '3', 'startDate': '2026-12-31', 'endDate': '2027-03-31'}, d]) for d in ('2027-01-31', '2027-02-28', '2027-03-01')], [700, 1400, 2100])
        check('إخلاء عقد شهر أو أيام: لا يُرد', [await pg.evaluate(vr, [{'months': m, 'endDate': '2026-12-25'}, '2026-12-05']) for m in ('1', '20d')], [1400, 1400])
        await pg.evaluate("leases[4]={...leases[4],startDate:'2026-11-25',endDate:'2027-01-25',price:1400,rentedAt:'2026-11-25T06:00:00Z'}")
        check('إخلاء عقد شهرين: النافذة والسجل المحفوظ', await leave(4), ('700', 700))
        check('إخلاء عقد شهرين: رسالة التأكيد تذكر 700', any('700' in m for m in DLG), True)
        check('لا أخطاء في الصفحة', errs, [])
        await br.close()
    srv.shutdown(); print('\n%s' % ('كل الفحوص نجحت' if not FAILS else 'فشل: ' + ', '.join(FAILS))); sys.exit(1 if FAILS else 0)
asyncio.run(main())
