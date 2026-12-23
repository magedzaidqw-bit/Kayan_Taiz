"""فحص الحسابات المالية لبرنامج كيان (لا يغيّر سلوك البرنامج).

التشغيل من مجلد المستودع:   python3 tests/financial_check.py
يحتاج: pip install playwright && playwright install chromium
الشبكة كلها محاكاة، ولا يتصل بأي قاعدة بيانات حقيقية.
كل حالة لها نتيجة متوقعة محسوبة بيدٍ في التعليق. أي فرق يوقف الفحص برمز خروج 1.
"""
import asyncio, functools, http.server, os, sys, threading
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT); H.log_message = lambda *a: None
srv = http.server.ThreadingHTTPServer(('localhost', 8781), H); threading.Thread(target=srv.serve_forever, daemon=True).start()

def person(apt, start, end, price, num):
    return dict(apt_id=str(apt), tenant_name='مستأجر'+str(apt), tenant_id='1', tenant_id_type='x', tenant_phone='967700000000',
                nationality='y', companions=1, deposit=300, start_date=start, end_date=end, duration='1', price=price, notes='',
                contract_num=num, elec_meter_in='1', water_meter_in='1', is_renewal=False)

DB = {
 'leases': [person(1, '2026-11-05', '2026-12-05', 1000, 201)],
 'history': [dict(person(2, '2026-11-20', '2026-12-20', 500, 202), record_id='h2', reason='x', ended_at='2026-11-25T00:00:00Z'),
             dict(person(3, '2026-10-30', '2026-11-30', 700, 203), record_id='h3', reason='x', ended_at='2026-11-02T00:00:00Z')],
 'payments': [
   dict(apt_id='1', year=2026, month=11, paid=True, paid_date='2026-11-06T09:00:00Z', amount=1000, lease_start='2026-11-05'),
   dict(apt_id='2', year=2026, month=11, paid=True, paid_date='2026-11-21T09:00:00Z', amount=500, lease_start='2026-11-20'),
   dict(apt_id='3', year=2026, month=10, paid=True, paid_date='2026-10-31T09:00:00Z', amount=700, lease_start='2026-10-30')],
 'meter_readings': [],
 'expenses': [dict(id='e1', date='2026-11-03', amount=410000, currency='YER', note='a'),
              dict(id='e2', date='2026-11-10', amount=100, currency='SAR', note='b'),
              dict(id='e3', date='2026-10-31', amount=999, currency='SAR', note='خارج الشهر'),
              dict(id='e4', date='2026-12-01', amount=999, currency='SAR', note='خارج الشهر')],
 'extra_income': [dict(id='i1', date='2026-11-15', amount=50, currency='SAR', note='c')],
 'month_closures': [], 'activity_log': []}

async def route(r):
    u = r.request.url
    if u.startswith('http://localhost:8781/'): return await r.continue_()
    if 'supabase.co/rest' in u:
        name = u.split('/rest/v1/')[1].split('?')[0]
        return await r.fulfill(json=DB.get(name, [])) if r.request.method == 'GET' else await r.fulfill(status=201, body='')
    return await r.fulfill(body='', content_type='application/javascript')

FAILS = []
def check(name, got, want):
    ok = got == want
    print(('PASS ' if ok else 'FAIL ') + name + ('' if ok else '  got=%r want=%r' % (got, want)))
    if not ok: FAILS.append(name)

async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch()
        ctx = await br.new_context(service_workers='block', timezone_id='Asia/Kuwait'); await ctx.route('**/*', route)
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pg.goto('http://localhost:8781/index.html')
        await pg.evaluate("localStorage.setItem('kayan_access_token','a');localStorage.setItem('kayan_user_email','kayan241461@gmail.com')")
        await pg.reload(); await pg.wait_for_timeout(2500)

        # 1) إيجار الشهر = العقود التي بدأت فيه فقط، والعقد لا يتكرر في شهرين: نوفمبر = 1000 + 500 = 1500
        check('calcMonthRentTotal نوفمبر', await pg.evaluate("calcMonthRentTotal(2026,11)"), 1500)

        # 2) تسوية الكهرباء والماء عند الإخلاء
        # كهرباء: (150-100-10 مجاني)=40 × 2 = 80 ؛ ماء: (15-10-2 مجاني)=3 × 3 = 9
        r = await pg.evaluate("""()=>{ leases[1].elecMeterIn='100'; leases[1].waterMeterIn='10';
          document.body.insertAdjacentHTML('beforeend','<div id=t1><input id=vc_elec value=150><input id=vc_water value=15><input id=vc_eprice value=2><input id=vc_wprice value=3><input id=vc_eamt><input id=vc_wamt><div id=vacateCostBox></div></div>');
          calcVacateCost(1); return [vc_eamt.value, vc_wamt.value]; }""")
        check('تسوية الإخلاء (كهرباء، ماء)', r, ['80', '9'])
        # أقل من المجاني = صفر
        r = await pg.evaluate("""()=>{ vc_elec.value=105; vc_water.value=11; vc_eamt.value=''; vc_wamt.value=''; calcVacateCost(1); return [vc_eamt.value, vc_wamt.value]; }""")
        check('استهلاك ضمن المجاني = صفر', r, ['0', '0'])

        # 3) تقرير الفترة المخصصة (أساس نقدي) لشهر نوفمبر: إيجار مسدد داخل الفترة = 1000+500 = 1500
        r = await pg.evaluate("""()=>{ switchTab('reports'); customFrom.value='2026-11-01'; customTo.value='2026-11-30'; const d=computeCustomReportData();
          return [d.totalRent, d.totalExpSAR, d.totalExpYER, d.totalIncSAR]; }""")
        check('تقرير الفترة (إيجار، مصروف سعودي، مصروف يمني، دخل)', r, [1500, 100, 410000, 50])

        # 4) إقفال شهر نوفمبر: إيجار حسب تاريخ الدخول = 1000 + 500 = 1500 (والعقد الذي بدأ 30 أكتوبر خارج)
        # صافي سعودي = 1500 + 50 - 100 = 1450 ؛ اليمني = -410000/410 = -1000 ؛ قبل الرواتب = 450
        # رواتب = 200 + 200 + 3%×450 + 3%×450 = 427 ؛ الصافي = 23
        r = await pg.evaluate("""async()=>{ initReport(); reportMonth.value=11; reportYear.value=2026;
          monSalEmployee.value=200; monSalEmployeePct.value=3; monSalManagerBase.value=200; monSalManagerPct.value=3; monExRate.value=410;
          await closeAndArchiveMonth(); const c=periodClosures[periodClosures.length-1];
          return [c.fromDate,c.toDate,c.totalRent,c.totalIncSAR,c.totalExpSAR,c.totalExpYER,c.exchangeRate,Math.round(c.salaries*1000)/1000,Math.round(c.netProfit*1000)/1000]; }""")
        check('إقفال نوفمبر', r, ['2026-11-01', '2026-11-30', 1500, 50, 100, 410000, 410, 427, 23])

        # 5) لا يُقفل الشهر مرتين
        n = await pg.evaluate("periodClosures.length")
        await pg.evaluate("async()=>{ reportMonth.value=11; reportYear.value=2026; await closeAndArchiveMonth(); }")
        check('منع إقفال شهر مقفل', await pg.evaluate("periodClosures.length"), n)

        # 6) رقم العقد التالي أكبر من أعلى رقم في البيانات (203)
        check('رقم العقد التالي', await pg.evaluate("peekContractNum()"), 204)
        check('رفض رقم مستخدم', await pg.evaluate("isContractNumUsed(202)"), True)

        check('لا أخطاء في الصفحة', errs, [])
        await br.close()
    srv.shutdown()
    print('\n%s' % ('كل الفحوص نجحت' if not FAILS else 'فشل: ' + ', '.join(FAILS)))
    sys.exit(1 if FAILS else 0)

asyncio.run(main())
