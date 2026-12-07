"""فحص النقل بين الشقق الكامل أو لا شيء في برنامج كيان.

التشغيل من مجلد المستودع:   python3 tests/transfer_check.py
يحتاج: pip install playwright && playwright install chromium
الشبكة كلها محاكاة، ولا يتصل بأي قاعدة بيانات حقيقية.
كل حالة لها نتيجة متوقعة محسوبة بيدٍ في التعليق. أي فرق يوقف الفحص برمز خروج 1.
"""
import asyncio, functools, http.server, os, sys, threading
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT); H.log_message = lambda *a: None
srv = http.server.ThreadingHTTPServer(('localhost', 8784), H); threading.Thread(target=srv.serve_forever, daemon=True).start()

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

CALLS = []; MODE = {'rpc': 'ok'}
async def route(r):
    u = r.request.url
    if u.startswith('http://localhost:8784/'): return await r.continue_()
    if 'supabase.co/rest' in u:
        name = u.split('/rest/v1/')[1].split('?')[0]
        if r.request.method == 'GET': return await r.fulfill(json=DB.get(name, []))
        CALLS.append((name, r.request.post_data, r.request.method))
        if name == 'rpc/transfer_lease' and MODE['rpc'] == 'fail': return await r.fulfill(status=500, body='{"message":"boom"}')
        return await r.fulfill(status=201, body='{"ok":true}' if name.startswith('rpc/') else '')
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
        pg = await ctx.new_page(); errs = []; dlg = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        async def ond(d): dlg.append(d.message); await d.accept()
        pg.on('dialog', lambda d: asyncio.ensure_future(ond(d)))
        await pg.goto('http://localhost:8784/index.html')
        await pg.evaluate("localStorage.setItem('kayan_access_token','a');localStorage.setItem('kayan_user_email','kayan241461@gmail.com')")
        await pg.reload(); await pg.wait_for_timeout(2500)
        S = "()=>[!!leases[1], (history[1]||[]).length, leases[5]?leases[5].contractNum:null]"
        OPEN = "openTransferModal(1); var t=document.getElementById('tr_to_apt'); t.value='5'; updateTransferTarget(1); document.getElementById('tr_src_elec').value=150; document.getElementById('tr_src_water').value=15; document.getElementById('tr_dst_elec').value=500; document.getElementById('tr_dst_water').value=40; calcTransferPrice(1); updateTransferEnd(1)"
        before = await pg.evaluate(S)
        nxt = await pg.evaluate("peekContractNum()")

        # 1) فشل: لا يتغير شيء ولا يُستهلك رقم عقد
        MODE['rpc'] = 'fail'; CALLS.clear(); dlg.clear()
        await pg.evaluate(OPEN); await pg.evaluate("confirmTransfer(1)"); await pg.wait_for_timeout(800)
        check('فشل: لا تغيير محلي', await pg.evaluate(S), before)
        check('فشل: رسالة واضحة', any('لم يُحفظ أي شيء' in m for m in dlg), True)
        check('فشل: رقم العقد لم يُستهلك', await pg.evaluate("peekContractNum()"), nxt)
        check('فشل: لا حذف', [c[2] for c in CALLS if c[2] == 'DELETE'], [])
        await pg.evaluate("closeModal()")

        # 2) نجاح: طلب واحد يحمل كل شيء، ثم يتحدث الجهاز
        MODE['rpc'] = 'ok'; CALLS.clear(); dlg.clear()
        await pg.evaluate(OPEN); await pg.evaluate("confirmTransfer(1)"); await pg.wait_for_timeout(800)
        import json
        rpcs = [c for c in CALLS if c[0] == 'rpc/transfer_lease']
        check('نجاح: استدعاء واحد للدالة', len(rpcs), 1)
        b = json.loads(rpcs[0][1]) if rpcs else {}
        check('نجاح: من 1 إلى 5', [b.get('p_from_apt'), b.get('p_to_apt')], ['1', '5'])
        check('نجاح: سبب السجل ومعرفه', [b.get('p_hist', {}).get('reason'), b.get('p_hist', {}).get('record_id')], ['نقل لشقة أخرى', '1_2026-11-05_2026-12-05'])
        check('نجاح: قراءة الخروج من القديمة', [b.get('p_hist', {}).get('elec_meter_out'), b.get('p_meter', {}).get('elec')], ['150', 150])
        check('نجاح: قراءة الدخول للجديدة ورقم عقد جديد', [b.get('p_lease', {}).get('elec_meter_in'), b.get('p_lease', {}).get('contract_num')], ['500', nxt])
        check('نجاح: الجهاز: القديمة فارغة، سجل واحد، الجديدة برقمها', await pg.evaluate(S), [False, 1, nxt])
        check('نجاح: استُهلك رقم العقد', await pg.evaluate("peekContractNum()"), nxt + 1)
        i = [k for k, c in enumerate(CALLS) if c[0] == 'rpc/transfer_lease']
        check('نجاح: لا حفظ منفصل بعد الدالة', [c[0] + c[2] for c in CALLS[(i[0] + 1 if i else 0):]], [])
        check('لا أخطاء في الصفحة', errs, [])
        await br.close()
    print('\nكل الفحوص نجحت' if not FAILS else '\nفشل: ' + ', '.join(FAILS)); srv.shutdown(); sys.exit(1 if FAILS else 0)
asyncio.run(main())
