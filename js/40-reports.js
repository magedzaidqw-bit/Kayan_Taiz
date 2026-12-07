// ── تصدير واستيراد ──
// النسخة الاحتياطية تُقرأ من السحابة مباشرة: إما كاملة أو لا يُنشأ ملف
const KAYAN_BACKUP_TABLES = ['leases','history','payments','expenses','extra_income','meter_readings','month_closures','activity_log'];

async function fetchWholeTable(name) {
  var rows = [], page;
  do {
    page = await supaRequest(name + '?select=*&order=id&limit=1000&offset=' + rows.length);
    rows = rows.concat(page);
  } while (page.length === 1000);
  return rows;
}

async function exportData() {
  if (!isOwner()) { alert('النسخة الاحتياطية متاحة للمالك فقط.'); return false; }
  var tables = {};
  try {
    if (_kayanSaveTimer) { clearTimeout(_kayanSaveTimer); _kayanSaveTimer = null; await _saveDataNow(); }
    await kayanFlush();
    for (const name of KAYAN_BACKUP_TABLES) tables[name] = await fetchWholeTable(name);
    // رمز منتهٍ يُعيد جداول فارغة بدل الخطأ، فلا تُنشئ ملفاً ناقصاً
    if (!getAccessToken() || (!tables.leases.length && !tables.history.length)) throw new Error('empty backup');
  } catch (e) {
    console.error('backup error:', e);
    alert('⚠️ لم تُنشأ النسخة الاحتياطية.\nتأكد من الإنترنت ثم أعد المحاولة.');
    return false;
  }
  const data = {
    version: 2,
    exportedAt: new Date().toISOString(),
    leases: leases,
    history: history,
    tables: tables
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `كيان-نسخة-احتياطية-${new Date().toLocaleDateString('en-CA')}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(function(){ URL.revokeObjectURL(url); }, 10000);
  localStorage.setItem('kayan_last_backup', String(Date.now()));
  alert('✅ حُفظت النسخة الاحتياطية الكاملة:\n'
    + 'العقود ' + tables.leases.length + '، السجل ' + tables.history.length + '، المدفوعات ' + tables.payments.length
    + '، المصروفات ' + tables.expenses.length + '، الدخل الإضافي ' + tables.extra_income.length
    + '، العدادات ' + tables.meter_readings.length + '، الإقفالات ' + tables.month_closures.length
    + '\n\nالملف يحوي هويات المستأجرين، فاحفظه في مكان آمن.');
  return true;
}

function importData(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(e) {
    try {
      const data = JSON.parse(e.target.result);
      if (!data.leases || !data.history) { alert("الملف غير صحيح أو تالف"); return; }
      if (!isOwner()) { alert('استعادة النسخة الاحتياطية متاحة للمالك فقط.'); return; }
      if (!confirm("الاستيراد يستعيد العقود وسجل المستأجرين فقط، ويستبدل الموجود منها. بقية البيانات لا تتغير. هل أنت متأكد؟")) return;
      leases  = data.leases;
      history = data.history;
      saveData();
      render();
      alert("✅ تم استيراد العقود والسجل.");
    } catch(err) {
      alert("حدث خطأ أثناء قراءة الملف");
    }
  };
  reader.readAsText(file);
  event.target.value = "";
}

function updateContractBase() {
  var val = parseInt(document.getElementById('contractBaseInput').value);
  if (!val || val < 1) return;
  localStorage.setItem('kayan_contract_base', String(val));
  localStorage.setItem('kayan_contract_next', String(val));
  document.getElementById('contractBaseNote').textContent = '✓ تم الحفظ — العقد التالي سيكون رقم ' + peekContractNum();
}
function loadContractBaseInput() {
  var el = document.getElementById('contractBaseInput');
  if (el) el.value = peekContractNum();
}


// ── تسجيل الدخول ──



// ── أسعار المرافق ──
function saveUtilityPrices() {
  var ep = document.getElementById('elecPriceInput')?.value;
  var wp = document.getElementById('waterPriceInput')?.value;
  if (ep) localStorage.setItem('kayan_elec_price', ep);
  if (wp) localStorage.setItem('kayan_water_price', wp);
}
function loadUtilityPrices() {
  var ep = localStorage.getItem('kayan_elec_price');
  var wp = localStorage.getItem('kayan_water_price');
  if (ep && document.getElementById('elecPriceInput'))  document.getElementById('elecPriceInput').value  = ep;
  if (wp && document.getElementById('waterPriceInput')) document.getElementById('waterPriceInput').value = wp;
}

// ── الإشعارات ──
function updateBellNotifications() {
  var items = [];
  APARTMENTS.forEach(function(a) {
    var l = leases[a.id];
    if (!l) return;
    var d = daysUntil(l.endDate);
    if (d !== null && d >= 0 && d <= 5) items.push({ aptNum: a.number, name: l.tenantName, days: d });
  });
  var badge = document.getElementById('bellBadge');
  var list  = document.getElementById('notifList');
  if (!badge || !list) return;
  if (items.length > 0) {
    badge.style.display = 'flex';
    badge.textContent   = items.length;
    list.innerHTML = items.map(function(it) {
      return '<div style="padding:10px 12px;border-radius:8px;background:rgba(232,160,32,0.1);border:1px solid rgba(232,160,32,0.25);margin-bottom:8px;">'
        + '<div style="font-weight:700;color:#E8C96A;font-size:13px;">شقة ' + it.aptNum + ' — ' + escHtml(it.name) + '</div>'
        + '<div style="font-size:12px;color:#8FA3B1;margin-top:3px;">ينتهي خلال <b style="color:#FF8A8A">' + it.days + ' أيام</b></div></div>';
    }).join('');
  } else {
    badge.style.display = 'none';
    list.innerHTML = '<div style="text-align:center;color:#8FA3B1;padding:16px;font-size:13px;">لا توجد إشعارات</div>';
  }
}
function toggleNotifications() {
  var dd = document.getElementById('notifDropdown');
  if (!dd) return;
  dd.style.display = dd.style.display === 'none' ? 'block' : 'none';
  if (dd.style.display === 'block') updateBellNotifications();
}
document.addEventListener('click', function(e) {
  var btn = document.getElementById('bellBtn');
  var dd  = document.getElementById('notifDropdown');
  if (dd && btn && !btn.contains(e.target) && !dd.contains(e.target)) dd.style.display = 'none';
});

// ── تقارير الأرباح والخسائر ──
var MONTHS_AR = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
function initReport() {
  var now = new Date();
  var mSel = document.getElementById('reportMonth');
  var ySel = document.getElementById('reportYear');
  if (!mSel || !ySel) return;
  if (!mSel.options.length) {
    MONTHS_AR.forEach(function(m,i){ var o=document.createElement('option'); o.value=i+1; o.textContent=m; mSel.appendChild(o); });
    mSel.value = now.getMonth()+1;
  }
  if (!ySel.options.length) {
    for (var y=now.getFullYear()-2; y<=now.getFullYear()+1; y++) { var o=document.createElement('option'); o.value=y; o.textContent=y; ySel.appendChild(o); }
    ySel.value = now.getFullYear();
  }
  loadExpenses(); renderReport();
  initCustomReportDefaults();
  renderCustomReport();
  renderClosureHistory();
  var cleanupBtn = document.getElementById('ownerCleanupBtn');
  if (cleanupBtn) cleanupBtn.style.display = isOwner() ? 'inline-block' : 'none';
}

// ── التبديل بين التقرير الشهري وتقرير الفترة المخصصة ──
function setReportMode(mode) {
  var mBlock = document.getElementById('monthlyReportBlock');
  var cBlock = document.getElementById('customReportBlock');
  var mBtn = document.getElementById('repModeBtnMonthly');
  var cBtn = document.getElementById('repModeBtnCustom');
  if (!mBlock || !cBlock) return;
  var active   = 'background:linear-gradient(135deg,#C9A84C,#E8C96A);color:#0D1B2A;border:1px solid rgba(201,168,76,0.35);';
  var inactive = 'background:rgba(255,255,255,0.04);color:#8FA3B1;border:1px solid rgba(201,168,76,0.25);';
  var baseCss  = 'flex:1;padding:10px 14px;border-radius:10px;cursor:pointer;font-family:inherit;font-size:13px;font-weight:800;';
  if (mode === 'custom') {
    mBlock.style.display = 'none'; cBlock.style.display = 'block';
    cBtn.style.cssText = baseCss + active; mBtn.style.cssText = baseCss + inactive;
    renderCustomReport();
    renderClosureHistory();
    var cleanupBtn = document.getElementById('ownerCleanupBtn');
    if (cleanupBtn) cleanupBtn.style.display = isOwner() ? 'inline-block' : 'none';
  } else {
    mBlock.style.display = 'block'; cBlock.style.display = 'none';
    mBtn.style.cssText = baseCss + active; cBtn.style.cssText = baseCss + inactive;
  }
}
function saveExpenses() {
  var m=document.getElementById('reportMonth')?.value, y=document.getElementById('reportYear')?.value;
  if (!m||!y) return;
  localStorage.setItem('kayan_exp_'+y+'_'+m, JSON.stringify({ sar: document.getElementById('expSAR')?.value||0, yer: document.getElementById('expYER')?.value||0 }));
}
function loadExpenses() {
  var m=document.getElementById('reportMonth')?.value, y=document.getElementById('reportYear')?.value;
  if (!m||!y) return;
  var d=JSON.parse(localStorage.getItem('kayan_exp_'+y+'_'+m)||'{"sar":0,"yer":0}');
  if (document.getElementById('expSAR')) document.getElementById('expSAR').value=d.sar||'';
  if (document.getElementById('expYER')) document.getElementById('expYER').value=d.yer||'';
}

// ══════════════════════════════════════════════════════════════
// ── نظام المصاريف المؤرَّخة (لتقرير الفترة المخصصة — أساس نقدي) ──
// ══════════════════════════════════════════════════════════════
function loadExpenseEntries() {
  try { return JSON.parse(localStorage.getItem('kayan_expense_entries') || '[]'); } catch { return []; }
}
let expenseEntries = loadExpenseEntries();

function genExpId() { return 'e_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8); }

async function addExpenseEntry(dateStr, amount, currency, note) {
  var entry = { id: genExpId(), date: dateStr, amount: Number(amount), currency: currency, note: note || '' };
  expenseEntries.push(entry);
  localStorage.setItem('kayan_expense_entries', JSON.stringify(expenseEntries));
  try {
    await supaFetch('expenses?on_conflict=id', {
      method: 'POST',
      body: [{ id: entry.id, date: entry.date, amount: entry.amount, currency: entry.currency, note: entry.note }],
      prefer: 'resolution=merge-duplicates,return=minimal'
    });
  } catch (e) {
    console.error('expense save error:', e); showKayanError(kayanQueue().length ? 'المصروف محفوظ في هذا الجهاز، ولم يُرفع للسحابة بعد' : 'تعذر حفظ المصروف في السحابة، أعد المحاولة');
  }
  return entry;
}

async function deleteExpenseEntry(id) {
  expenseEntries = expenseEntries.filter(function(e){ return e.id !== id; });
  localStorage.setItem('kayan_expense_entries', JSON.stringify(expenseEntries));
  try { await deleteFromSupabase('expenses', 'id', id); } catch (e) { console.error(e); }
}

function submitNewExpense(isMonthly) {
  var p = isMonthly ? 'mon' : '';
  var dateEl = document.getElementById(isMonthly ? 'monNewExpDate' : 'newExpDate');
  var amtEl  = document.getElementById(isMonthly ? 'monNewExpAmount' : 'newExpAmount');
  var curEl  = document.getElementById(isMonthly ? 'monNewExpCurrency' : 'newExpCurrency');
  var noteEl = document.getElementById(isMonthly ? 'monNewExpNote' : 'newExpNote');
  var dateVal = dateEl?.value, amtVal = amtEl?.value;
  if (!dateVal) { showKayanError('حدد تاريخ المصروف'); return; }
  if (!amtVal || Number(amtVal) <= 0) { showKayanError('أدخل مبلغ المصروف'); return; }
  addExpenseEntry(dateVal, amtVal, curEl?.value || 'SAR', noteEl?.value || '').then(function(){
    if (amtEl) amtEl.value = ''; if (noteEl) noteEl.value = '';
    if (isMonthly) renderReport(); else renderCustomReport();
  });
}

function deleteExpenseEntryUI(id, isMonthly) {
  if (!confirm('تأكيد حذف هذا المصروف؟')) return;
  deleteExpenseEntry(id).then(function(){ if (isMonthly) renderReport(); else renderCustomReport(); });
}

// ══════════════════════════════════════════════════════════════
// ── نظام الدخل الإضافي المؤرَّخ (كهرباء، ماء، أي إيراد غير الإيجار) ──
// ══════════════════════════════════════════════════════════════
function loadIncomeEntries() {
  try { return JSON.parse(localStorage.getItem('kayan_income_entries') || '[]'); } catch { return []; }
}
let incomeEntries = loadIncomeEntries();

function genIncId() { return 'i_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8); }

async function addIncomeEntry(dateStr, amount, currency, note) {
  var entry = { id: genIncId(), date: dateStr, amount: Number(amount), currency: currency, note: note || '' };
  incomeEntries.push(entry);
  localStorage.setItem('kayan_income_entries', JSON.stringify(incomeEntries));
  try {
    await supaFetch('extra_income?on_conflict=id', {
      method: 'POST',
      body: [{ id: entry.id, date: entry.date, amount: entry.amount, currency: entry.currency, note: entry.note }],
      prefer: 'resolution=merge-duplicates,return=minimal'
    });
  } catch (e) {
    console.error('income save error:', e); showKayanError(kayanQueue().length ? 'الدخل محفوظ في هذا الجهاز، ولم يُرفع للسحابة بعد' : 'تعذر حفظ الدخل في السحابة، أعد المحاولة');
  }
  return entry;
}

async function deleteIncomeEntry(id) {
  incomeEntries = incomeEntries.filter(function(e){ return e.id !== id; });
  localStorage.setItem('kayan_income_entries', JSON.stringify(incomeEntries));
  try { await deleteFromSupabase('extra_income', 'id', id); } catch (e) { console.error(e); }
}

function submitNewIncome(isMonthly) {
  var dateEl = document.getElementById(isMonthly ? 'monNewIncDate' : 'newIncDate');
  var amtEl  = document.getElementById(isMonthly ? 'monNewIncAmount' : 'newIncAmount');
  var curEl  = document.getElementById(isMonthly ? 'monNewIncCurrency' : 'newIncCurrency');
  var noteEl = document.getElementById(isMonthly ? 'monNewIncNote' : 'newIncNote');
  var dateVal = dateEl?.value, amtVal = amtEl?.value;
  if (!dateVal) { showKayanError('حدد تاريخ الدخل'); return; }
  if (!amtVal || Number(amtVal) <= 0) { showKayanError('أدخل مبلغ الدخل'); return; }
  addIncomeEntry(dateVal, amtVal, curEl?.value || 'SAR', noteEl?.value || '').then(function(){
    if (amtEl) amtEl.value = ''; if (noteEl) noteEl.value = '';
    if (isMonthly) renderReport(); else renderCustomReport();
  });
}

function deleteIncomeEntryUI(id, isMonthly) {
  if (!confirm('تأكيد حذف هذا الدخل؟')) return;
  deleteIncomeEntry(id).then(function(){ if (isMonthly) renderReport(); else renderCustomReport(); });
}

function initCustomReportDefaults() {
  var fromEl = document.getElementById('customFrom'), toEl = document.getElementById('customTo');
  if (!fromEl || !toEl) return;
  if (!fromEl.value) {
    var now = new Date();
    var first = new Date(now.getFullYear(), now.getMonth(), 1);
    fromEl.value = localYMD(first);
    toEl.value   = localYMD(now);
  }
}

// ── حساب وعرض تقرير الفترة المخصصة (أساس نقدي: تاريخ استلام الإيجار الفعلي) ──
function computeCustomReportData() {
  var fromVal = document.getElementById('customFrom')?.value;
  var toVal   = document.getElementById('customTo')?.value;
  if (!fromVal || !toVal) return null;
  var fromD = new Date(fromVal + 'T00:00:00');
  var toD   = new Date(toVal + 'T23:59:59');

  // إيرادات الإيجار: كل دفعة مؤكدة "مسدد" استلامها الفعلي وقع ضمن الفترة
  var rentItems = [], totalRent = 0;
  Object.keys(payments).forEach(function(k) {
    var p = payments[k];
    if (!p || !p.paid || !p.paidDate) return;
    var pd = new Date(p.paidDate);
    if (pd < fromD || pd > toD) return;
    var parts = k.split('_'); var aptId = parts[0];
    var apt = APARTMENTS.find(function(a){ return String(a.id) === String(aptId); });
    // ربط الدفعة بصاحبها الحقيقي حسب leaseStart المخزّن معها (مو النزيل الحالي للشقة دائماً)
    var leaseStart = p.leaseStart || (parts.length > 3 ? parts.slice(3).join('_') : '');
    var tenantName = '';
    if (leaseStart) {
      if (leases[aptId] && String(leases[aptId].startDate) === String(leaseStart)) {
        tenantName = leases[aptId].tenantName;
      } else {
        var matchH = (history[aptId] || []).find(function(x){ return String(x.startDate) === String(leaseStart); });
        if (matchH) tenantName = matchH.tenantName;
      }
    }
    if (!tenantName) {
      // سجلات قديمة بدون leaseStart — نطابق حسب تاريخ الدفع الفعلي مقابل فترة إقامة كل نزيل
      var byDate = null;
      if (leases[aptId] && leases[aptId].startDate && leases[aptId].endDate) {
        var ls = new Date(leases[aptId].startDate), le = new Date(leases[aptId].endDate);
        if (pd >= ls && pd <= le) byDate = leases[aptId].tenantName;
      }
      if (!byDate) {
        var matchByDate = (history[aptId] || []).find(function(x){
          if (!x.startDate || !x.endDate) return false;
          var hs = new Date(x.startDate), he = new Date(x.endDate);
          return pd >= hs && pd <= he;
        });
        if (matchByDate) byDate = matchByDate.tenantName;
      }
      tenantName = byDate || (leases[aptId] && leases[aptId].tenantName) || ((history[aptId] || []).slice().reverse().find(function(x){ return true; }) || {}).tenantName || '';
    }
    rentItems.push({ apt: apt ? apt.number : aptId, tenant: tenantName, date: p.paidDate, amount: Number(p.amount || 0) });
    totalRent += Number(p.amount || 0);
  });
  // تجميع: لو نفس النزيل ونفس الشقة له أكثر من دفعة بنفس الفترة (مثلاً دفعة أساسية + تمديد)،
  // تُدمج بسطر واحد بمبلغ إجمالي — سطران منفصلان يظهران بس لو الاسم مختلف فعلاً (نزيلان مختلفان).
  var groupedMap = {};
  rentItems.forEach(function(r) {
    var gk = r.apt + '||' + r.tenant;
    if (!groupedMap[gk]) {
      groupedMap[gk] = { apt: r.apt, tenant: r.tenant, date: r.date, amount: 0 };
    }
    groupedMap[gk].amount += r.amount;
    if (new Date(r.date) < new Date(groupedMap[gk].date)) groupedMap[gk].date = r.date;
  });
  rentItems = Object.keys(groupedMap).map(function(k){ return groupedMap[k]; });
  rentItems.sort(function(a,b){ return new Date(a.date) - new Date(b.date); });

  // المصاريف: كل مصروف مؤرخ ضمن الفترة
  var expItems = [], totalExpSAR = 0, totalExpYER = 0;
  expenseEntries.forEach(function(e) {
    var ed = new Date(e.date + 'T12:00:00');
    if (ed < fromD || ed > toD) return;
    expItems.push(e);
    if (e.currency === 'YER') totalExpYER += Number(e.amount); else totalExpSAR += Number(e.amount);
  });
  expItems.sort(function(a,b){ return new Date(a.date) - new Date(b.date); });

  // الدخل الإضافي: كهرباء، ماء، أو أي إيراد آخر غير الإيجار، مؤرخ ضمن الفترة
  var incItems = [], totalIncSAR = 0, totalIncYER = 0;
  incomeEntries.forEach(function(e) {
    var ed = new Date(e.date + 'T12:00:00');
    if (ed < fromD || ed > toD) return;
    incItems.push(e);
    if (e.currency === 'YER') totalIncYER += Number(e.amount); else totalIncSAR += Number(e.amount);
  });
  incItems.sort(function(a,b){ return new Date(a.date) - new Date(b.date); });

  return { fromVal: fromVal, toVal: toVal, rentItems: rentItems, totalRent: totalRent,
    expItems: expItems, totalExpSAR: totalExpSAR, totalExpYER: totalExpYER,
    incItems: incItems, totalIncSAR: totalIncSAR, totalIncYER: totalIncYER,
    netSAR: totalRent + totalIncSAR - totalExpSAR };
}

function renderCustomReport() {
  var data = computeCustomReportData();
  var rentListEl = document.getElementById('customRentList'), rentTotalEl = document.getElementById('customRentTotal');
  var incListEl  = document.getElementById('customIncList'),  incTotalEl  = document.getElementById('customIncTotal');
  var expListEl  = document.getElementById('customExpList'),  expTotalEl  = document.getElementById('customExpTotal');
  var summaryEl  = document.getElementById('customReportSummary');
  if (!data || !rentListEl) return;

  rentListEl.innerHTML = data.rentItems.length === 0
    ? '<div style="color:#8FA3B1;padding:8px 0;">لا توجد إيجارات مُحصَّلة ضمن هذه الفترة</div>'
    : data.rentItems.map(function(r) {
        var dstr = new Date(r.date).toLocaleDateString('ar-EG');
        return '<div style="display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-bottom:1px solid rgba(61,170,112,0.1);">'
          + '<span style="color:#F0F4F8;">شقة ' + r.apt + ' — ' + escHtml(r.tenant) + ' <span style="font-size:10px;color:#8FA3B1;">(' + dstr + ')</span></span>'
          + '<span style="font-weight:800;color:#7ECFA0;">' + r.amount.toLocaleString() + ' ﷼س</span></div>';
      }).join('');
  rentTotalEl.innerHTML = 'إجمالي المُحصَّل: ' + data.totalRent.toLocaleString() + ' ريال سعودي';

  incListEl.innerHTML = data.incItems.length === 0
    ? '<div style="color:#8FA3B1;padding:8px 0;">لا يوجد دخل إضافي مسجّل ضمن هذه الفترة</div>'
    : data.incItems.map(function(e) {
        var dstr = new Date(e.date + 'T12:00:00').toLocaleDateString('ar-EG', {day:'numeric', month:'short', year:'numeric'});
        var curLbl = e.currency === 'YER' ? '﷼ي' : '﷼س';
        return '<div style="display:flex;justify-content:space-between;align-items:center;padding:9px 0;border-bottom:1px solid rgba(61,170,112,0.1);">'
          + '<span style="display:flex;flex-direction:column;gap:2px;">'
            + '<span style="color:#F0F4F8;font-size:14px;">' + escHtml(e.note || 'دخل إضافي') + '</span>'
            + '<span style="color:#E8C96A;font-size:12px;font-weight:700;">📅 ' + dstr + '</span>'
          + '</span>'
          + '<span style="display:flex;align-items:center;gap:8px;"><span style="font-weight:800;color:#7ECFA0;">' + Number(e.amount).toLocaleString() + ' ' + curLbl + '</span>'
          + '<button onclick="deleteIncomeEntryUI(\'' + e.id + '\')" style="background:none;border:none;color:#FF8A8A;cursor:pointer;font-size:13px;">🗑️</button></span></div>';
      }).join('');
  incTotalEl.innerHTML = 'إجمالي الدخل الإضافي: ' + data.totalIncSAR.toLocaleString() + ' ﷼س'
    + (data.totalIncYER > 0 ? ' &nbsp;+&nbsp; ' + data.totalIncYER.toLocaleString() + ' ﷼ي' : '');

  expListEl.innerHTML = data.expItems.length === 0
    ? '<div style="color:#8FA3B1;padding:8px 0;">لا توجد مصاريف مسجلة ضمن هذه الفترة</div>'
    : data.expItems.map(function(e) {
        var dstr = new Date(e.date + 'T12:00:00').toLocaleDateString('ar-EG', {day:'numeric', month:'short', year:'numeric'});
        var curLbl = e.currency === 'YER' ? '﷼ي' : '﷼س';
        return '<div style="display:flex;justify-content:space-between;align-items:center;padding:9px 0;border-bottom:1px solid rgba(224,82,82,0.1);">'
          + '<span style="display:flex;flex-direction:column;gap:2px;">'
            + '<span style="color:#F0F4F8;font-size:14px;">' + escHtml(e.note || 'مصروف') + '</span>'
            + '<span style="color:#E8C96A;font-size:12px;font-weight:700;">📅 ' + dstr + '</span>'
          + '</span>'
          + '<span style="display:flex;align-items:center;gap:8px;"><span style="font-weight:800;color:#FF8A8A;">' + Number(e.amount).toLocaleString() + ' ' + curLbl + '</span>'
          + '<button onclick="deleteExpenseEntryUI(\'' + e.id + '\')" style="background:none;border:none;color:#FF8A8A;cursor:pointer;font-size:13px;">🗑️</button></span></div>';
      }).join('');
  expTotalEl.innerHTML = 'إجمالي المصاريف: ' + data.totalExpSAR.toLocaleString() + ' ﷼س'
    + (data.totalExpYER > 0 ? ' &nbsp;+&nbsp; ' + data.totalExpYER.toLocaleString() + ' ﷼ي' : '');

  var fromStr = new Date(data.fromVal).toLocaleDateString('ar-EG');
  var toStr   = new Date(data.toVal).toLocaleDateString('ar-EG');
  summaryEl.innerHTML = '<div style="font-size:14px;font-weight:800;color:#E8C96A;margin-bottom:10px;">ملخص الفترة: ' + fromStr + ' → ' + toStr + '</div>'
    + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">'
    + '<div style="background:rgba(61,170,112,0.1);border-radius:8px;padding:14px;border:1px solid rgba(61,170,112,0.2);"><div style="font-size:12px;color:#8FA3B1;margin-bottom:4px;">إجمالي المُحصَّل (إيجار + دخل إضافي)</div><div style="font-size:20px;font-weight:800;color:#7ECFA0;">+ ' + (data.totalRent + data.totalIncSAR).toLocaleString() + ' ﷼س</div></div>'
    + '<div style="background:rgba(224,82,82,0.1);border-radius:8px;padding:14px;border:1px solid rgba(224,82,82,0.2);"><div style="font-size:12px;color:#8FA3B1;margin-bottom:4px;">إجمالي المصاريف (ريال سعودي)</div><div style="font-size:20px;font-weight:800;color:#FF8A8A;">- ' + data.totalExpSAR.toLocaleString() + ' ﷼س</div></div>'
    + '</div>'
    + '<div style="margin-top:14px;font-size:18px;font-weight:900;color:' + (data.netSAR >= 0 ? '#7ECFA0' : '#FF8A8A') + ';">صافي الفترة (ريال سعودي): ' + (data.netSAR >= 0 ? '+' : '') + data.netSAR.toLocaleString() + ' ﷼س</div>'
    + ((data.totalExpYER > 0 || data.totalIncYER > 0) ? '<div style="margin-top:4px;font-size:13px;color:#8FA3B1;">بالريال اليمني: دخل ' + data.totalIncYER.toLocaleString() + ' ﷼ي − مصاريف ' + data.totalExpYER.toLocaleString() + ' ﷼ي (تُحسب منفصلة لاختلاف العملة)</div>' : '')
    + (function(){
        var empEl = document.getElementById('salEmployee');
        var empPctEl = document.getElementById('salEmployeePct');
        var mgrEl = document.getElementById('salManagerBase');
        var pctEl = document.getElementById('salManagerPct');
        var rateEl = document.getElementById('closureExRate');
        var employee = empEl ? Number(empEl.value || 0) : 0;
        var empPct = empPctEl ? Number(empPctEl.value || 0) : 0;
        var managerBase = mgrEl ? Number(mgrEl.value || 0) : 0;
        var pct = pctEl ? Number(pctEl.value || 0) : 0;
        var rate = rateEl ? Number(rateEl.value || 0) : 0;
        var yerNet = data.totalIncYER - data.totalExpYER;
        var yerInSar = (yerNet !== 0 && rate > 0) ? (yerNet / rate) : 0;
        var preNet = data.netSAR + yerInSar;
        var managerBonus = preNet > 0 ? (preNet * pct / 100) : 0;
        var employeeBonus = preNet > 0 ? (preNet * empPct / 100) : 0;
        var totalSalaries = employee + managerBase + managerBonus + employeeBonus;

        var previewEl = document.getElementById('managerBonusPreview');
        if (previewEl) {
          var lines = [];
          if (empPct > 0) lines.push('نسبة الموظف (' + empPct + '% من صافي ' + preNet.toLocaleString(undefined,{maximumFractionDigits:0}) + ' ﷼س) = <span style="color:#E8C96A;font-weight:700;">' + employeeBonus.toLocaleString(undefined,{maximumFractionDigits:0}) + ' ﷼س</span>');
          if (pct > 0) lines.push('نسبة المدير (' + pct + '% من صافي ' + preNet.toLocaleString(undefined,{maximumFractionDigits:0}) + ' ﷼س) = <span style="color:#E8C96A;font-weight:700;">' + managerBonus.toLocaleString(undefined,{maximumFractionDigits:0}) + ' ﷼س</span>');
          previewEl.innerHTML = lines.length ? (lines.join('<br>') + (preNet<=0 ? ' (لا نسبة عند خسارة أو صفر)':'')) : '';
        }

        if (!totalSalaries && !yerInSar) return '';
        var html = '';
        if (yerInSar !== 0) {
          html += '<div style="margin-top:10px;padding-top:10px;border-top:1px dashed rgba(232,160,32,0.3);font-size:13px;color:#8FA3B1;">صافي الريال اليمني: (' + data.totalIncYER.toLocaleString() + ' دخل − ' + data.totalExpYER.toLocaleString() + ' مصروف) ÷ ' + rate.toLocaleString() + ' = <span style="color:' + (yerInSar>=0?'#7ECFA0':'#FF8A8A') + ';font-weight:700;">' + (yerInSar>=0?'+':'') + yerInSar.toLocaleString(undefined,{maximumFractionDigits:0}) + ' ﷼س</span></div>';
        }
        var trueNet = preNet - totalSalaries;
        if (totalSalaries) {
          html += '<div style="margin-top:4px;font-size:13px;color:#E8C96A;">− راتب الموظف: ' + employee.toLocaleString() + ' ﷼س' + (employeeBonus>0?(' &nbsp;|&nbsp; نسبة الموظف: '+employeeBonus.toLocaleString(undefined,{maximumFractionDigits:0})+' ﷼س'):'') + ' &nbsp;|&nbsp; راتب المدير: ' + managerBase.toLocaleString() + ' ﷼س' + (managerBonus>0?(' &nbsp;|&nbsp; نسبة المدير: '+managerBonus.toLocaleString(undefined,{maximumFractionDigits:0})+' ﷼س'):'') + '</div>';
          html += '<div style="margin-top:2px;font-size:14px;color:#E8C96A;font-weight:700;">− إجمالي الرواتب: ' + totalSalaries.toLocaleString(undefined,{maximumFractionDigits:0}) + ' ﷼س</div>';
        }
        html += '<div style="margin-top:8px;font-size:18px;font-weight:900;color:' + (trueNet>=0?'#7ECFA0':'#FF8A8A') + ';">✅ صافي الربح الحقيقي (موحّد بالريال السعودي): ' + (trueNet>=0?'+':'') + trueNet.toLocaleString(undefined,{maximumFractionDigits:0}) + ' ﷼س</div>';
        return html;
      })();
}

function buildCustomReportHTML() {
  var data = computeCustomReportData();
  if (!data) return null;
  var fromStr = new Date(data.fromVal).toLocaleDateString('ar-EG');
  var toStr   = new Date(data.toVal).toLocaleDateString('ar-EG');
  var html = '<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><title>تقرير فترة ' + fromStr + ' - ' + toStr + '</title>'
    + '<style>*{box-sizing:border-box}body{font-family:Arial,sans-serif;direction:rtl;color:#111;padding:20mm 15mm;font-size:13px;}'
    + 'h1{color:#1B3A5C;font-size:20px;margin:0 0 4px;}'
    + '.header{text-align:center;border-bottom:3px solid #1B3A5C;padding-bottom:12px;margin-bottom:20px;page-break-inside:avoid;}'
    + 'table{width:100%;border-collapse:collapse;margin-bottom:14px;}'
    + 'thead{display:table-header-group;}'
    + 'tr{page-break-inside:avoid;}'
    + 'th{background:#EBF3FA;color:#1B3A5C;padding:8px 10px;text-align:right;font-weight:800;border:1px solid #ccc;}'
    + 'td{padding:7px 10px;border:1px solid #ccc;}'
    + '.section{font-size:15px;font-weight:800;color:#1B3A5C;border-bottom:2px solid #1B3A5C;padding-bottom:4px;margin:18px 0 10px;page-break-inside:avoid;page-break-after:avoid;}'
    + '.total{font-weight:800;font-size:14px;padding:8px 10px;background:#EBF3FA;border:1px solid #ccc;page-break-inside:avoid;}'
    + '.summary{background:#EBF3FA;border-radius:8px;padding:14px;margin-top:14px;page-break-inside:avoid;}'
    + '.net{font-size:18px;font-weight:800;margin-top:8px;}'
    + '@media print{@page{size:A4;margin:0}html,body{height:auto !important}body{padding:10mm 12mm;}}'
    + '</style></head><body>'
    + '<div class="header"><h1>كيان للشقق المفروشة</h1><p style="color:#555;font-size:11px;margin:2px 0;">اليمن - تعز - وادي الدحي | جوال: 739970539</p>'
    + '<div style="font-size:18px;font-weight:800;color:#1B3A5C;margin-top:8px;">تقرير فترة مخصصة (أساس نقدي) — ' + fromStr + ' إلى ' + toStr + '</div></div>'
    + '<div class="section">الإيجارات المُحصَّلة فعلياً</div>'
    + '<table><thead><tr><th>الشقة</th><th>المستأجر</th><th>تاريخ الاستلام</th><th>المبلغ</th></tr></thead><tbody>'
    + (data.rentItems.length === 0 ? '<tr><td colspan="4" style="text-align:center;color:#888;">لا توجد تحصيلات</td></tr>' : data.rentItems.map(function(r){ return '<tr><td>شقة ' + r.apt + '</td><td>' + escHtml(r.tenant) + '</td><td>' + new Date(r.date).toLocaleDateString('ar-EG') + '</td><td>' + r.amount.toLocaleString() + ' ﷼س</td></tr>'; }).join(''))
    + '</tbody></table>'
    + '<div class="total">إجمالي المُحصَّل: ' + data.totalRent.toLocaleString() + ' ريال سعودي</div>'
    + '<div class="section">⚡ الدخل الإضافي (كهرباء، ماء، وغيرها)</div>'
    + '<table><thead><tr><th>البيان</th><th>التاريخ</th><th>المبلغ</th></tr></thead><tbody>'
    + (data.incItems.length === 0 ? '<tr><td colspan="3" style="text-align:center;color:#888;">لا يوجد دخل إضافي</td></tr>' : data.incItems.map(function(e){ return '<tr><td>' + escHtml(e.note || 'دخل إضافي') + '</td><td>' + new Date(e.date+'T12:00:00').toLocaleDateString('ar-EG') + '</td><td>' + Number(e.amount).toLocaleString() + ' ' + (e.currency==='YER'?'﷼ي':'﷼س') + '</td></tr>'; }).join(''))
    + '</tbody></table>'
    + '<div class="total">إجمالي الدخل الإضافي: ' + data.totalIncSAR.toLocaleString() + ' ﷼س' + (data.totalIncYER>0 ? ' + ' + data.totalIncYER.toLocaleString() + ' ﷼ي' : '') + '</div>'
    + '<div class="section">المصاريف</div>'
    + '<table><thead><tr><th>البيان</th><th>التاريخ</th><th>المبلغ</th></tr></thead><tbody>'
    + (data.expItems.length === 0 ? '<tr><td colspan="3" style="text-align:center;color:#888;">لا توجد مصاريف</td></tr>' : data.expItems.map(function(e){ return '<tr><td>' + escHtml(e.note || 'مصروف') + '</td><td>' + new Date(e.date+'T12:00:00').toLocaleDateString('ar-EG') + '</td><td>' + Number(e.amount).toLocaleString() + ' ' + (e.currency==='YER'?'﷼ي':'﷼س') + '</td></tr>'; }).join(''))
    + '</tbody></table>'
    + '<div class="total">إجمالي المصاريف: ' + data.totalExpSAR.toLocaleString() + ' ﷼س' + (data.totalExpYER>0 ? ' + ' + data.totalExpYER.toLocaleString() + ' ﷼ي' : '') + '</div>'
    + '<div class="summary">'
    + '<div style="font-size:15px;font-weight:800;color:#1B3A5C;margin-bottom:8px;">ملخص الفترة</div>'
    + '<div class="net" style="color:' + (data.netSAR>=0?'#2D8A5E':'#C0392B') + ';">صافي الربح (ريال سعودي): ' + (data.netSAR>=0?'+':'') + data.netSAR.toLocaleString() + ' ﷼س</div>'
    + '</div>'
    + '<div style="text-align:center;border-top:1px solid #ccc;margin-top:20px;padding-top:8px;font-size:11px;color:#888;">تم إصدار هذا التقرير بواسطة نظام كيان لإدارة الشقق المفروشة</div>'
    + '</body></html>';
  return { html: html, fromStr: fromStr, toStr: toStr };
}

function printCustomReport() {
  var r = buildCustomReportHTML();
  if (!r) { showKayanError('حدد الفترة أولاً'); return; }
  var iframe = document.createElement('iframe');
  iframe.style.cssText = 'position:fixed;top:0;left:-10000px;width:1px;height:1px;border:0;';
  document.body.appendChild(iframe);
  iframe.onload = function() {
    setTimeout(function() { iframe.contentWindow.focus(); iframe.contentWindow.print(); }, 200);
  };
  iframe.srcdoc = r.html;
  setTimeout(function(){ if (iframe.parentNode) document.body.removeChild(iframe); }, 60000);
}

// ══════════════════════════════════════════════════════════════
// ── إغلاق/ترحيل الفترة: أرشفة دائمة لنتيجة الفترة (لا تُحذف البيانات التفصيلية) ──
// ══════════════════════════════════════════════════════════════
function loadClosures() {
  try { return JSON.parse(localStorage.getItem('kayan_closures') || '[]'); } catch { return []; }
}
let periodClosures = loadClosures();

async function closeAndArchivePeriod() {
  if (!isOwner()) { alert('إغلاق وترحيل الفترة متاح للمالك فقط.'); return; }
  var data = computeCustomReportData();
  if (!data) { showKayanError('حدد الفترة أولاً'); return; }
  var employee = Number(document.getElementById('salEmployee')?.value || 0);
  var empPct = Number(document.getElementById('salEmployeePct')?.value || 0);
  var managerBase = Number(document.getElementById('salManagerBase')?.value || 0);
  var pct = Number(document.getElementById('salManagerPct')?.value || 0);
  var rate = Number(document.getElementById('closureExRate')?.value || 0);
  if ((data.totalExpYER > 0 || data.totalIncYER > 0) && rate <= 0) {
    showKayanError('عندك مصاريف أو دخل إضافي بالريال اليمني بهذه الفترة — أدخل سعر الصرف أولاً قبل الإغلاق حتى يُحسب الصافي الحقيقي بدقة');
    return;
  }
  var yerNet = data.totalIncYER - data.totalExpYER;
  var yerInSar = rate > 0 ? (yerNet / rate) : 0;
  var preNet = data.netSAR + yerInSar;
  var managerBonus = preNet > 0 ? (preNet * pct / 100) : 0;
  var employeeBonus = preNet > 0 ? (preNet * empPct / 100) : 0;
  var salaries = employee + managerBase + managerBonus + employeeBonus;
  var trueNet = preNet - salaries;
  var fromStr = new Date(data.fromVal).toLocaleDateString('ar-EG');
  var toStr   = new Date(data.toVal).toLocaleDateString('ar-EG');

  var msg = 'تأكيد إغلاق وترحيل الفترة من ' + fromStr + ' إلى ' + toStr + '؟\n\n'
    + 'الإيجارات المُحصَّلة: ' + data.totalRent.toLocaleString() + ' ﷼س\n'
    + (data.totalIncSAR>0 ? ('دخل إضافي (سعودي): ' + data.totalIncSAR.toLocaleString() + ' ﷼س\n') : '')
    + 'المصاريف السعودية: ' + data.totalExpSAR.toLocaleString() + ' ﷼س\n'
    + ((data.totalExpYER>0 || data.totalIncYER>0) ? ('صافي الريال اليمني: ' + data.totalIncYER.toLocaleString() + ' دخل − ' + data.totalExpYER.toLocaleString() + ' مصروف (بسعر ' + rate + ' = ' + yerInSar.toLocaleString(undefined,{maximumFractionDigits:0}) + ' ﷼س)\n') : '')
    + 'راتب الموظف: ' + employee.toLocaleString() + ' ﷼س\n'
    + (employeeBonus>0 ? ('نسبة الموظف (' + empPct + '%): ' + employeeBonus.toLocaleString(undefined,{maximumFractionDigits:0}) + ' ﷼س\n') : '')
    + 'راتب المدير الأساسي: ' + managerBase.toLocaleString() + ' ﷼س\n'
    + (managerBonus>0 ? ('نسبة المدير (' + pct + '%): ' + managerBonus.toLocaleString(undefined,{maximumFractionDigits:0}) + ' ﷼س\n') : '')
    + 'صافي الربح الحقيقي: ' + trueNet.toLocaleString(undefined,{maximumFractionDigits:0}) + ' ﷼س\n\n'
    + 'سيتم حفظ هذا الملخص في سجل دائم (لن يُحذف)، ولن تُحذف أي بيانات تفصيلية — تقدر ترجع لها بالطباعة متى ما احتجت.';
  if (!confirm(msg)) return;

  var record = {
    id: 'cls_' + Date.now(),
    fromDate: data.fromVal, toDate: data.toVal,
    totalRent: data.totalRent, totalIncSAR: data.totalIncSAR, totalIncYER: data.totalIncYER,
    totalExpSAR: data.totalExpSAR, totalExpYER: data.totalExpYER,
    exchangeRate: rate, salaries: salaries, netProfit: trueNet,
    closedAt: new Date().toISOString()
  };
  periodClosures.push(record);
  localStorage.setItem('kayan_closures', JSON.stringify(periodClosures));
  try {
    await supaFetch('month_closures?on_conflict=id', {
      method: 'POST',
      body: [{
        id: record.id, from_date: record.fromDate, to_date: record.toDate,
        total_rent: record.totalRent, total_inc_sar: record.totalIncSAR, total_inc_yer: record.totalIncYER,
        total_exp_sar: record.totalExpSAR, total_exp_yer: record.totalExpYER,
        exchange_rate: record.exchangeRate, salaries: record.salaries, net_profit: record.netProfit, closed_at: record.closedAt
      }],
      prefer: 'resolution=merge-duplicates,return=minimal'
    });
  } catch (e) {
    console.error('closure save error:', e);
    showKayanError('تم الحفظ محلياً، لكن تعذر رفع الأرشفة للسحابة — تحقق من وجود جدول month_closures');
  }

  // بداية فترة جديدة: نحدد تلقائياً من اليوم التالي لنهاية الفترة المُغلقة إلى اليوم
  var nextStart = new Date(data.toVal); nextStart.setDate(nextStart.getDate() + 1);
  var fromEl = document.getElementById('customFrom'), toEl = document.getElementById('customTo');
  if (fromEl) fromEl.value = nextStart.toISOString().slice(0,10);
  if (toEl) toEl.value = localYMD(new Date());
  if (document.getElementById('closureExRate')) document.getElementById('closureExRate').value = '';

  alert('✅ تم إغلاق وترحيل الفترة بنجاح. بدأنا فترة جديدة من ' + nextStart.toLocaleDateString('ar-EG'));
  renderCustomReport();
  renderClosureHistory();
}

// ── إغلاق وترحيل الشهر (منطق شهر دخول النزيل — تقرير شهري) ──
async function closeAndArchiveMonth() {
  if (!isOwner()) { alert('إغلاق وترحيل الشهر متاح للمالك فقط.'); return; }
  var m = parseInt(document.getElementById('reportMonth')?.value || new Date().getMonth()+1);
  var y = parseInt(document.getElementById('reportYear')?.value || new Date().getFullYear());
  var monthStart = new Date(y,m-1,1), monthEnd = new Date(y,m,0,23,59,59);

  var monthEndStr = localYMD(monthEnd);
  if (periodClosures.some(function(c){ return c.toDate === monthEndStr; })) {
    alert('هذا الشهر مقفل من قبل (' + MONTHS_AR[m-1] + ' ' + y + '). راجع سجل الإقفالات.');
    return;
  }

  var totalRentSAR = 0;
  APARTMENTS.forEach(function(a){
    var l = leases[a.id]; if (!l) return;
    var ls = new Date(l.startDate);
    if (ls >= monthStart && ls <= monthEnd) totalRentSAR += Number(l.price);
  });
  APARTMENTS.forEach(function(a){
    (history[a.id]||[]).forEach(function(h){
      var hs = new Date(h.startDate);
      if (hs >= monthStart && hs <= monthEnd) totalRentSAR += Number(h.price);
    });
  });

  var totalExpSAR = 0, totalExpYER = 0;
  expenseEntries.forEach(function(e) {
    var ed = new Date(e.date + 'T12:00:00');
    if (ed < monthStart || ed > monthEnd) return;
    if (e.currency === 'YER') totalExpYER += Number(e.amount); else totalExpSAR += Number(e.amount);
  });
  var totalIncSAR = 0, totalIncYER = 0;
  incomeEntries.forEach(function(e) {
    var ed = new Date(e.date + 'T12:00:00');
    if (ed < monthStart || ed > monthEnd) return;
    if (e.currency === 'YER') totalIncYER += Number(e.amount); else totalIncSAR += Number(e.amount);
  });

  var employee = Number(document.getElementById('monSalEmployee')?.value || 0);
  var empPct = Number(document.getElementById('monSalEmployeePct')?.value || 0);
  var managerBase = Number(document.getElementById('monSalManagerBase')?.value || 0);
  var pct = Number(document.getElementById('monSalManagerPct')?.value || 0);
  var rate = Number(document.getElementById('monExRate')?.value || 0);
  if ((totalExpYER > 0 || totalIncYER > 0) && rate <= 0) {
    showKayanError('عندك مصاريف أو دخل إضافي بالريال اليمني هذا الشهر — أدخل سعر الصرف أولاً قبل الإغلاق');
    return;
  }
  var netSAR = totalRentSAR + totalIncSAR - totalExpSAR;
  var yerNet = totalIncYER - totalExpYER;
  var yerInSar = rate > 0 ? (yerNet / rate) : 0;
  var preNet = netSAR + yerInSar;
  var managerBonus = preNet > 0 ? (preNet * pct / 100) : 0;
  var employeeBonus = preNet > 0 ? (preNet * empPct / 100) : 0;
  var salaries = employee + managerBase + managerBonus + employeeBonus;
  var trueNet = preNet - salaries;

  var msg = 'تأكيد إغلاق وترحيل شهر ' + MONTHS_AR[m-1] + ' ' + y + '؟\n\n'
    + 'الإيجارات (حسب شهر الدخول): ' + totalRentSAR.toLocaleString() + ' ﷼س\n'
    + (totalIncSAR>0 ? ('دخل إضافي (سعودي): ' + totalIncSAR.toLocaleString() + ' ﷼س\n') : '')
    + 'المصاريف السعودية: ' + totalExpSAR.toLocaleString() + ' ﷼س\n'
    + ((totalExpYER>0 || totalIncYER>0) ? ('صافي الريال اليمني: ' + totalIncYER.toLocaleString() + ' دخل − ' + totalExpYER.toLocaleString() + ' مصروف (بسعر ' + rate + ' = ' + yerInSar.toLocaleString(undefined,{maximumFractionDigits:0}) + ' ﷼س)\n') : '')
    + 'راتب الموظف: ' + employee.toLocaleString() + ' ﷼س\n'
    + (employeeBonus>0 ? ('نسبة الموظف (' + empPct + '%): ' + employeeBonus.toLocaleString(undefined,{maximumFractionDigits:0}) + ' ﷼س\n') : '')
    + 'راتب المدير الأساسي: ' + managerBase.toLocaleString() + ' ﷼س\n'
    + (managerBonus>0 ? ('نسبة المدير (' + pct + '%): ' + managerBonus.toLocaleString(undefined,{maximumFractionDigits:0}) + ' ﷼س\n') : '')
    + 'صافي الربح الحقيقي: ' + trueNet.toLocaleString(undefined,{maximumFractionDigits:0}) + ' ﷼س\n\n'
    + 'سيتم حفظ هذا الملخص في سجل دائم (لن يُحذف)، ولن تُحذف أي بيانات تفصيلية.';
  if (!confirm(msg)) return;

  var record = {
    id: 'clsm_' + Date.now(),
    fromDate: localYMD(monthStart), toDate: localYMD(monthEnd),
    totalRent: totalRentSAR, totalIncSAR: totalIncSAR, totalIncYER: totalIncYER,
    totalExpSAR: totalExpSAR, totalExpYER: totalExpYER,
    exchangeRate: rate, salaries: salaries, netProfit: trueNet,
    closedAt: new Date().toISOString()
  };
  periodClosures.push(record);
  localStorage.setItem('kayan_closures', JSON.stringify(periodClosures));
  try {
    await supaFetch('month_closures?on_conflict=id', {
      method: 'POST',
      body: [{
        id: record.id, from_date: record.fromDate, to_date: record.toDate,
        total_rent: record.totalRent, total_inc_sar: record.totalIncSAR, total_inc_yer: record.totalIncYER,
        total_exp_sar: record.totalExpSAR, total_exp_yer: record.totalExpYER,
        exchange_rate: record.exchangeRate, salaries: record.salaries, net_profit: record.netProfit, closed_at: record.closedAt
      }],
      prefer: 'resolution=merge-duplicates,return=minimal'
    });
  } catch (e) {
    console.error('month closure save error:', e);
    showKayanError('تم الحفظ محلياً، لكن تعذر رفع الأرشفة للسحابة');
  }

  // الانتقال تلقائياً للشهر التالي
  var nm = m+1, ny = y; if (nm > 12) { nm = 1; ny++; }
  if (document.getElementById('reportMonth')) document.getElementById('reportMonth').value = nm;
  if (document.getElementById('reportYear'))  document.getElementById('reportYear').value  = ny;
  if (document.getElementById('monExRate')) document.getElementById('monExRate').value = '';

  alert('✅ تم إغلاق وترحيل الشهر بنجاح. انتقلنا لشهر ' + MONTHS_AR[nm-1] + ' ' + ny);
  renderReport();
  renderClosureHistory();
}

function renderClosureHistory() {
  var el = document.getElementById('closureHistoryList');
  if (!el) return;
  if (periodClosures.length === 0) {
    el.innerHTML = '<div style="color:#8FA3B1;padding:8px 0;">لا يوجد فترات مُغلقة بعد</div>';
    return;
  }
  var sorted = periodClosures.slice().sort(function(a,b){ return new Date(b.closedAt) - new Date(a.closedAt); });
  el.innerHTML = sorted.map(function(c) {
    var f = new Date(c.fromDate).toLocaleDateString('ar-EG'), t = new Date(c.toDate).toLocaleDateString('ar-EG');
    return '<div style="background:rgba(13,27,42,0.6);border:1px solid rgba(201,168,76,0.2);border-radius:10px;padding:12px 14px;margin-bottom:8px;">'
      + '<div style="font-weight:800;color:#E8C96A;font-size:13px;margin-bottom:6px;">' + f + ' → ' + t + '</div>'
      + '<div style="font-size:12px;color:#8FA3B1;">محصَّل: <span style="color:#7ECFA0;">' + c.totalRent.toLocaleString() + ' ﷼س</span>'
      + ' &nbsp;|&nbsp; مصاريف: <span style="color:#FF8A8A;">' + c.totalExpSAR.toLocaleString() + ' ﷼س' + (c.totalExpYER>0?' + '+c.totalExpYER.toLocaleString()+' ﷼ي (سعر الصرف: '+(c.exchangeRate||'—')+')':'') + '</span>'
      + ' &nbsp;|&nbsp; رواتب: ' + (c.salaries||0).toLocaleString() + ' ﷼س</div>'
      + '<div style="font-weight:900;font-size:15px;margin-top:6px;color:' + (c.netProfit>=0?'#7ECFA0':'#FF8A8A') + ';">صافي الربح: ' + (c.netProfit>=0?'+':'') + c.netProfit.toLocaleString() + ' ﷼س</div>'
      + '</div>';
  }).join('');
}

function renderReport() {
  var m=parseInt(document.getElementById('reportMonth')?.value||new Date().getMonth()+1);
  var y=parseInt(document.getElementById('reportYear')?.value||new Date().getFullYear());
  loadExpenses();
  var elecPrice=parseFloat(localStorage.getItem('kayan_elec_price')||1000);
  var waterPrice=parseFloat(localStorage.getItem('kayan_water_price')||15000);
  var monthStart=new Date(y,m-1,1), monthEnd=new Date(y,m,0,23,59,59);
  var rentItems=[], totalRentSAR=0;
  APARTMENTS.forEach(function(a){
    var l=leases[a.id]; if(!l) return;
    var ls=new Date(l.startDate);
    if(ls>=monthStart && ls<=monthEnd){
      rentItems.push({apt:a.number,aptId:a.id,startDate:l.startDate,name:l.tenantName,price:Number(l.price),active:true,contractNum:l.contractNum||''}); totalRentSAR+=Number(l.price);
    }
  });
  APARTMENTS.forEach(function(a){
    (history[a.id]||[]).forEach(function(h){
      var hs=new Date(h.startDate);
      if(hs>=monthStart && hs<=monthEnd){
        rentItems.push({apt:a.number,aptId:a.id,startDate:h.startDate,name:h.tenantName,price:Number(h.price),active:false,contractNum:h.contractNum||''}); totalRentSAR+=Number(h.price);
      }
    });
  });
  var rentListEl=document.getElementById('reportRentList'), rentTotalEl=document.getElementById('reportRentTotal');
  if(!rentListEl) return;
  var totalCollected=0, totalPending=0;
  rentItems.forEach(function(r){
    var st=getPaymentStatus(r.aptId,y,m,r.startDate);
    if(st&&st.paid) totalCollected+=r.price; else totalPending+=r.price;
  });
  rentListEl.innerHTML = rentItems.length===0
    ? '<div style="color:#8FA3B1;padding:8px 0;">لا توجد إيجارات في هذا الشهر</div>'
    : rentItems.map(function(r){
      var st=getPaymentStatus(r.aptId,y,m,r.startDate);
      var isPaid=st&&st.paid;
      return '<div style="display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-bottom:1px solid rgba(61,170,112,0.1);">'
      +'<span style="color:#F0F4F8;">شقة '+r.apt+' — '+escHtml(r.name)+(r.contractNum?' <span style="font-size:10px;color:#8FA3B1;">عقد#'+escHtml(r.contractNum)+'</span>':'')+(r.active?' <span style="font-size:10px;background:rgba(61,170,112,0.2);color:#7ECFA0;padding:2px 6px;border-radius:4px;">نشط</span>':'')+'</span>'
      +'<span style="display:flex;align-items:center;gap:8px;">'
      +'<span style="font-weight:800;color:#7ECFA0;">'+r.price.toLocaleString()+' ﷼س</span>'
      +'<button onclick="togglePayment('+r.aptId+','+y+','+m+','+r.price+',\''+r.startDate+'\')" style="padding:3px 10px;border-radius:14px;font-size:11px;font-weight:800;border:1px solid '+(isPaid?'rgba(61,170,112,0.4);background:rgba(61,170,112,0.15);color:#7ECFA0':'rgba(232,160,32,0.4);background:rgba(232,160,32,0.12);color:#E8C96A')+';cursor:pointer;font-family:inherit;">'+(isPaid?'✅ مسدد':'⏳ غير مسدد')+'</button>'
      +'</span></div>';
    }).join('');
  rentTotalEl.innerHTML = 'إجمالي الإيجارات: '+totalRentSAR.toLocaleString()+' ريال سعودي'
    + '<div style="font-size:12px;font-weight:600;margin-top:6px;display:flex;gap:16px;flex-wrap:wrap;">'
    + '<span style="color:#7ECFA0;">✅ المُحصَّل: '+totalCollected.toLocaleString()+' ﷼س</span>'
    + '<span style="color:#E8C96A;">⏳ المتبقي: '+totalPending.toLocaleString()+' ﷼س</span>'
    + '</div>';
  // ── كهرباء وماء هذا الشهر حسب قراءات العدادات (مع تدقيق تلقائي) ──
  var utilItems=[], totalUtilYER=0, excludedItems=[];
  APARTMENTS.forEach(function(a){
    (history[a.id]||[]).forEach(function(h){
      if(h.reason!=='إخلاء' && h.reason!=='تجديد' && h.reason!=='نقل لشقة أخرى') return;
      var ea=new Date(h.endedAt||h.endDate);
      if(ea<monthStart||ea>monthEnd) {
        excludedItems.push({apt:a.number,name:h.tenantName,reason:h.reason,date:ea,usedEndedAt:!!h.endedAt});
        return;
      }
      if(!h.elecMeterOut&&!h.waterMeterOut) return;
      var elecIn=parseFloat(h.elecMeterIn||0), elecOut=parseFloat(h.elecMeterOut||0);
      var waterIn=parseFloat(h.waterMeterIn||0), waterOut=parseFloat(h.waterMeterOut||0);
      var elecRaw=elecOut-elecIn, waterRaw=waterOut-waterIn;
      var bills=recordUtilBills(h,elecRaw,waterRaw);
      var eb=bills.eb;
      var wb=bills.wb;
      totalUtilYER+=eb+wb;
      utilItems.push({apt:a.number,name:h.tenantName,eb:eb,wb:wb,active:false,reason:h.reason,
        elecFrom:elecIn,elecTo:elecOut,waterFrom:waterIn,waterTo:waterOut,
        flagBack:(elecRaw<0||waterRaw<0), flagNoBaseline:false});
    });
  });
  var utilListEl=document.getElementById('reportUtilList'), utilTotalEl=document.getElementById('reportUtilTotal');
  if(utilListEl){
    utilListEl.innerHTML = utilItems.length===0
      ? '<div style="color:#8FA3B1;padding:8px 0;">لا توجد قراءات عدادات مسجّلة لهذا الشهر</div>'
      : utilItems.map(function(r){
        var warn = r.flagBack ? '<div style="color:#FF8A8A;font-weight:800;font-size:11px;margin-top:3px;">🔴 قراءة رجعت للخلف — تحقق من الإدخال</div>' : (r.flagNoBaseline ? '<div style="color:#E8C96A;font-weight:800;font-size:11px;margin-top:3px;">⚠️ لا توجد قراءة مرجعية سابقة — الرقم غير موثوق</div>' : '');
        return '<div style="padding:7px 0;border-bottom:1px solid rgba(61,170,112,0.1);">'
        +'<div style="display:flex;justify-content:space-between;align-items:center;">'
        +'<span style="color:#F0F4F8;">شقة '+r.apt+' — '+escHtml(r.name)+(r.active?' <span style="font-size:10px;background:rgba(61,170,112,0.2);color:#7ECFA0;padding:2px 6px;border-radius:4px;">نشط</span>':(r.reason==='تجديد' ? ' <span style="font-size:10px;background:rgba(44,95,138,0.2);color:#7FB3D9;padding:2px 6px;border-radius:4px;">تجديد</span>' : ' <span style="font-size:10px;background:rgba(224,82,82,0.2);color:#FF8A8A;padding:2px 6px;border-radius:4px;">إخلاء</span>'))+'</span>'
        +'<span style="font-weight:800;color:#E8C96A;">'+(r.eb+r.wb).toLocaleString()+' ﷼ي</span>'
        +'</div>'
        +'<div style="font-size:11px;color:#8FA3B1;margin-top:3px;">⚡ '+r.elecFrom+' ← '+r.elecTo+' &nbsp;|&nbsp; 💧 '+r.waterFrom+' ← '+r.waterTo+'</div>'
        +warn
        +'</div>';
      }).join('');
  }
  if(utilTotalEl){
    var flaggedCount = utilItems.filter(function(r){return r.flagBack||r.flagNoBaseline;}).length;
    utilTotalEl.innerHTML = 'إجمالي الكهرباء والماء: '+totalUtilYER.toLocaleString()+' ريال يمني'
      + (flaggedCount>0 ? '<div style="font-size:12px;color:#FF8A8A;font-weight:700;margin-top:4px;">🔴 يوجد '+flaggedCount+' حالة تحتاج تحقق أعلاه</div>' : '');
  }
  var utilExclEl=document.getElementById('reportUtilExcluded');
  if(utilExclEl){
    utilExclEl.innerHTML = excludedItems.length===0 ? '' :
      '<details><summary style="cursor:pointer;color:#8FA3B1;">🔍 سجلات إخلاء/تجديد أخرى موجودة لكن مستبعدة من هذا الشهر ('+excludedItems.length+') — اضغط للعرض</summary>'
      + excludedItems.map(function(x){
        return '<div style="padding:4px 0 4px 10px;">شقة '+x.apt+' — '+escHtml(x.name)+' ('+escHtml(x.reason)+') — التاريخ المستخدم: '+x.date.toLocaleDateString('ar')+(x.usedEndedAt?' (تاريخ التنفيذ الفعلي)':' (تاريخ نهاية العقد المخطط — لا يوجد تاريخ تنفيذ فعلي مسجّل لهذا السجل)')+'</div>';
      }).join('')
      + '</details>';
  }
  var monExpItems = [], monTotalExpSAR = 0, monTotalExpYER = 0;
  expenseEntries.forEach(function(e) {
    var ed = new Date(e.date + 'T12:00:00');
    if (ed < monthStart || ed > monthEnd) return;
    monExpItems.push(e);
    if (e.currency === 'YER') monTotalExpYER += Number(e.amount); else monTotalExpSAR += Number(e.amount);
  });
  monExpItems.sort(function(a,b){ return new Date(a.date) - new Date(b.date); });

  var monIncItems = [], monTotalIncSAR = 0, monTotalIncYER = 0;
  incomeEntries.forEach(function(e) {
    var ed = new Date(e.date + 'T12:00:00');
    if (ed < monthStart || ed > monthEnd) return;
    monIncItems.push(e);
    if (e.currency === 'YER') monTotalIncYER += Number(e.amount); else monTotalIncSAR += Number(e.amount);
  });
  monIncItems.sort(function(a,b){ return new Date(a.date) - new Date(b.date); });

  var monIncListEl = document.getElementById('monIncList'), monIncTotalEl = document.getElementById('monIncTotal');
  if (monIncListEl) {
    monIncListEl.innerHTML = monIncItems.length === 0
      ? '<div style="color:#8FA3B1;padding:8px 0;">لا يوجد دخل إضافي مسجّل هذا الشهر</div>'
      : monIncItems.map(function(e) {
          var dstr = new Date(e.date + 'T12:00:00').toLocaleDateString('ar-EG', {day:'numeric', month:'short', year:'numeric'});
          var curLbl = e.currency === 'YER' ? '﷼ي' : '﷼س';
          return '<div style="display:flex;justify-content:space-between;align-items:center;padding:9px 0;border-bottom:1px solid rgba(61,170,112,0.1);">'
            + '<span style="display:flex;flex-direction:column;gap:2px;"><span style="color:#F0F4F8;font-size:14px;">' + escHtml(e.note || 'دخل إضافي') + '</span><span style="color:#E8C96A;font-size:12px;font-weight:700;">📅 ' + dstr + '</span></span>'
            + '<span style="display:flex;align-items:center;gap:8px;"><span style="font-weight:800;color:#7ECFA0;">' + Number(e.amount).toLocaleString() + ' ' + curLbl + '</span>'
            + '<button onclick="deleteIncomeEntryUI(\'' + e.id + '\',true)" style="background:none;border:none;color:#FF8A8A;cursor:pointer;font-size:13px;">🗑️</button></span></div>';
        }).join('');
    monIncTotalEl.innerHTML = 'إجمالي الدخل الإضافي: ' + monTotalIncSAR.toLocaleString() + ' ﷼س' + (monTotalIncYER > 0 ? ' &nbsp;+&nbsp; ' + monTotalIncYER.toLocaleString() + ' ﷼ي' : '');
  }

  var monExpListEl = document.getElementById('monExpList'), monExpTotalEl = document.getElementById('monExpTotal');
  if (monExpListEl) {
    monExpListEl.innerHTML = monExpItems.length === 0
      ? '<div style="color:#8FA3B1;padding:8px 0;">لا توجد مصاريف مسجلة هذا الشهر</div>'
      : monExpItems.map(function(e) {
          var dstr = new Date(e.date + 'T12:00:00').toLocaleDateString('ar-EG', {day:'numeric', month:'short', year:'numeric'});
          var curLbl = e.currency === 'YER' ? '﷼ي' : '﷼س';
          return '<div style="display:flex;justify-content:space-between;align-items:center;padding:9px 0;border-bottom:1px solid rgba(224,82,82,0.1);">'
            + '<span style="display:flex;flex-direction:column;gap:2px;"><span style="color:#F0F4F8;font-size:14px;">' + escHtml(e.note || 'مصروف') + '</span><span style="color:#E8C96A;font-size:12px;font-weight:700;">📅 ' + dstr + '</span></span>'
            + '<span style="display:flex;align-items:center;gap:8px;"><span style="font-weight:800;color:#FF8A8A;">' + Number(e.amount).toLocaleString() + ' ' + curLbl + '</span>'
            + '<button onclick="deleteExpenseEntryUI(\'' + e.id + '\',true)" style="background:none;border:none;color:#FF8A8A;cursor:pointer;font-size:13px;">🗑️</button></span></div>';
        }).join('');
    monExpTotalEl.innerHTML = 'إجمالي المصاريف: ' + monTotalExpSAR.toLocaleString() + ' ﷼س' + (monTotalExpYER > 0 ? ' &nbsp;+&nbsp; ' + monTotalExpYER.toLocaleString() + ' ﷼ي' : '');
  }

  var monSummaryEl = document.getElementById('monReportSummary');
  if (monSummaryEl) {
    var netSAR = totalRentSAR + monTotalIncSAR - monTotalExpSAR;
    var mHtml = '<div style="font-size:14px;font-weight:800;color:#E8C96A;margin-bottom:10px;">📊 ملخص ' + MONTHS_AR[m-1] + ' ' + y + '</div>'
      + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">'
      + '<div style="background:rgba(61,170,112,0.1);border-radius:8px;padding:14px;border:1px solid rgba(61,170,112,0.2);"><div style="font-size:12px;color:#8FA3B1;margin-bottom:4px;">إجمالي المُحصَّل (إيجار + دخل إضافي)</div><div style="font-size:20px;font-weight:800;color:#7ECFA0;">+ ' + (totalRentSAR + monTotalIncSAR).toLocaleString() + ' ﷼س</div></div>'
      + '<div style="background:rgba(224,82,82,0.1);border-radius:8px;padding:14px;border:1px solid rgba(224,82,82,0.2);"><div style="font-size:12px;color:#8FA3B1;margin-bottom:4px;">إجمالي المصاريف (ريال سعودي)</div><div style="font-size:20px;font-weight:800;color:#FF8A8A;">- ' + monTotalExpSAR.toLocaleString() + ' ﷼س</div></div>'
      + '</div>'
      + '<div style="margin-top:14px;font-size:18px;font-weight:900;color:' + (netSAR >= 0 ? '#7ECFA0' : '#FF8A8A') + ';">صافي الشهر (ريال سعودي): ' + (netSAR >= 0 ? '+' : '') + netSAR.toLocaleString() + ' ﷼س</div>'
      + ((monTotalExpYER > 0 || monTotalIncYER > 0) ? '<div style="margin-top:4px;font-size:13px;color:#8FA3B1;">بالريال اليمني: دخل ' + monTotalIncYER.toLocaleString() + ' ﷼ي − مصاريف ' + monTotalExpYER.toLocaleString() + ' ﷼ي (تُحسب منفصلة لاختلاف العملة)</div>' : '');

    var empEl = document.getElementById('monSalEmployee');
    var empPctEl = document.getElementById('monSalEmployeePct');
    var mgrEl = document.getElementById('monSalManagerBase');
    var pctEl = document.getElementById('monSalManagerPct');
    var rateEl = document.getElementById('monExRate');
    var employee = empEl ? Number(empEl.value || 0) : 0;
    var empPct = empPctEl ? Number(empPctEl.value || 0) : 0;
    var managerBase = mgrEl ? Number(mgrEl.value || 0) : 0;
    var pct = pctEl ? Number(pctEl.value || 0) : 0;
    var rate = rateEl ? Number(rateEl.value || 0) : 0;
    var yerNet = monTotalIncYER - monTotalExpYER;
    var yerInSar = (yerNet !== 0 && rate > 0) ? (yerNet / rate) : 0;
    var preNet = netSAR + yerInSar;
    var managerBonus = preNet > 0 ? (preNet * pct / 100) : 0;
    var employeeBonus = preNet > 0 ? (preNet * empPct / 100) : 0;
    var totalSalaries = employee + managerBase + managerBonus + employeeBonus;

    var previewEl = document.getElementById('monManagerBonusPreview');
    if (previewEl) {
      var lines = [];
      if (empPct > 0) lines.push('نسبة الموظف (' + empPct + '% من صافي ' + preNet.toLocaleString(undefined,{maximumFractionDigits:0}) + ' ﷼س) = <span style="color:#E8C96A;font-weight:700;">' + employeeBonus.toLocaleString(undefined,{maximumFractionDigits:0}) + ' ﷼س</span>');
      if (pct > 0) lines.push('نسبة المدير (' + pct + '% من صافي ' + preNet.toLocaleString(undefined,{maximumFractionDigits:0}) + ' ﷼س) = <span style="color:#E8C96A;font-weight:700;">' + managerBonus.toLocaleString(undefined,{maximumFractionDigits:0}) + ' ﷼س</span>');
      previewEl.innerHTML = lines.length ? (lines.join('<br>') + (preNet<=0 ? ' (لا نسبة عند خسارة أو صفر)':'')) : '';
    }

    if (totalSalaries || yerInSar) {
      if (yerInSar !== 0) {
        mHtml += '<div style="margin-top:10px;padding-top:10px;border-top:1px dashed rgba(232,160,32,0.3);font-size:13px;color:#8FA3B1;">صافي الريال اليمني: (' + monTotalIncYER.toLocaleString() + ' دخل − ' + monTotalExpYER.toLocaleString() + ' مصروف) ÷ ' + rate.toLocaleString() + ' = <span style="color:' + (yerInSar>=0?'#7ECFA0':'#FF8A8A') + ';font-weight:700;">' + (yerInSar>=0?'+':'') + yerInSar.toLocaleString(undefined,{maximumFractionDigits:0}) + ' ﷼س</span></div>';
      }
      var trueNet = preNet - totalSalaries;
      if (totalSalaries) {
        mHtml += '<div style="margin-top:4px;font-size:13px;color:#E8C96A;">− راتب الموظف: ' + employee.toLocaleString() + ' ﷼س' + (employeeBonus>0?(' &nbsp;|&nbsp; نسبة الموظف: '+employeeBonus.toLocaleString(undefined,{maximumFractionDigits:0})+' ﷼س'):'') + ' &nbsp;|&nbsp; راتب المدير: ' + managerBase.toLocaleString() + ' ﷼س' + (managerBonus>0?(' &nbsp;|&nbsp; نسبة المدير: '+managerBonus.toLocaleString(undefined,{maximumFractionDigits:0})+' ﷼س'):'') + '</div>';
        mHtml += '<div style="margin-top:2px;font-size:14px;color:#E8C96A;font-weight:700;">− إجمالي الرواتب: ' + totalSalaries.toLocaleString(undefined,{maximumFractionDigits:0}) + ' ﷼س</div>';
      }
      mHtml += '<div style="margin-top:8px;font-size:18px;font-weight:900;color:' + (trueNet>=0?'#7ECFA0':'#FF8A8A') + ';">✅ صافي الربح الحقيقي (موحّد بالريال السعودي): ' + (trueNet>=0?'+':'') + trueNet.toLocaleString(undefined,{maximumFractionDigits:0}) + ' ﷼س</div>';
    }
    monSummaryEl.innerHTML = mHtml;
  }
  renderRevExpChart(y, m);
}

// ── مخطط الإيراد مقابل المصروف لآخر 6 أشهر ──
function calcMonthRentTotal(y, m) {
  var monthStart=new Date(y,m-1,1), monthEnd=new Date(y,m,0,23,59,59), total=0;
  APARTMENTS.forEach(function(a){
    var l=leases[a.id];
    if(l && new Date(l.startDate)<=monthEnd && new Date(l.endDate)>=monthStart) total+=Number(l.price)||0;
    (history[a.id]||[]).forEach(function(h){
      if(new Date(h.startDate)<=monthEnd && new Date(h.endDate)>=monthStart) total+=Number(h.price)||0;
    });
  });
  return total;
}
function renderRevExpChart(currentY, currentM) {
  var canvas = document.getElementById('revExpChart');
  if (!canvas) return;
  var months = [];
  var y = currentY, m = currentM;
  for (var i = 5; i >= 0; i--) {
    var mm = currentM - i, yy = currentY;
    while (mm <= 0) { mm += 12; yy -= 1; }
    var exp = JSON.parse(localStorage.getItem('kayan_exp_'+yy+'_'+mm) || '{"sar":0,"yer":0}');
    months.push({ y: yy, m: mm, label: MONTHS_AR[mm-1], rev: calcMonthRentTotal(yy, mm), exp: parseFloat(exp.sar)||0 });
  }

  // رسم بدقة الشاشة الفعلية (devicePixelRatio) لتفادي التمويه على الشاشات عالية الدقة
  var dpr = window.devicePixelRatio || 1;
  var cssW = canvas.clientWidth || 600, cssH = 220;
  canvas.width = cssW * dpr;
  canvas.height = cssH * dpr;
  canvas.style.height = cssH + 'px';
  var ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  var W = cssW, H = cssH;
  ctx.clearRect(0, 0, W, H);

  var maxVal = Math.max(1, ...months.map(function(d){ return Math.max(d.rev, d.exp); }));
  var padTop = 20, padBottom = 40, padSide = 20;
  var chartH = H - padTop - padBottom;
  var groupW = (W - padSide*2) / months.length;
  var barW = Math.min(26, groupW*0.32);

  months.forEach(function(d, idx) {
    var gx = padSide + idx*groupW + groupW/2;
    var revH = (d.rev/maxVal)*chartH;
    var expH = (d.exp/maxVal)*chartH;

    // عمود الإيراد (أخضر)
    ctx.fillStyle = '#3DAA70';
    ctx.fillRect(gx - barW - 3, padTop + chartH - revH, barW, revH);
    // عمود المصروف (أحمر)
    ctx.fillStyle = '#E05252';
    ctx.fillRect(gx + 3, padTop + chartH - expH, barW, expH);

    // تسمية الشهر — خط أكبر وأوضح ولون فاتح متباين
    ctx.fillStyle = '#F0F4F8';
    ctx.font = 'bold 13px Tajawal, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(d.label, gx, H - 10);
  });

  // خط الصفر
  ctx.strokeStyle = 'rgba(255,255,255,0.15)';
  ctx.beginPath();
  ctx.moveTo(padSide, padTop + chartH);
  ctx.lineTo(W - padSide, padTop + chartH);
  ctx.stroke();

  var legend = document.getElementById('revExpLegend');
  if (legend) {
    legend.innerHTML =
      '<span style="display:flex;align-items:center;gap:6px;color:#7ECFA0"><span style="width:12px;height:12px;background:#3DAA70;border-radius:3px;display:inline-block"></span>الإيراد</span>' +
      '<span style="display:flex;align-items:center;gap:6px;color:#FF8A8A"><span style="width:12px;height:12px;background:#E05252;border-radius:3px;display:inline-block"></span>المصروف</span>';
  }
}

function buildReportHTML() {
  var m = parseInt(document.getElementById('reportMonth')?.value || new Date().getMonth()+1);
  var y = parseInt(document.getElementById('reportYear')?.value  || new Date().getFullYear());
  var MONTHS_AR2 = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  var monthName = MONTHS_AR2[m-1];
  var elecPrice  = parseFloat(localStorage.getItem('kayan_elec_price')  || 1000);
  var waterPrice = parseFloat(localStorage.getItem('kayan_water_price') || 15000);
  var monthStart = new Date(y,m-1,1), monthEnd = new Date(y,m,0,23,59,59);
  var rentItems=[], totalRentSAR=0;
  APARTMENTS.forEach(function(a){ var l=leases[a.id]; if(!l) return; var ls=new Date(l.startDate); if(ls>=monthStart&&ls<=monthEnd){ var st=getPaymentStatus(a.id,y,m,l.startDate); rentItems.push({apt:a.number,name:l.tenantName,price:Number(l.price),paid:!!(st&&st.paid)}); totalRentSAR+=Number(l.price); } });
  APARTMENTS.forEach(function(a){ (history[a.id]||[]).forEach(function(h){ var hs=new Date(h.startDate); if(hs>=monthStart&&hs<=monthEnd){ var st=getPaymentStatus(a.id,y,m,h.startDate); rentItems.push({apt:a.number,name:h.tenantName,price:Number(h.price),paid:!!(st&&st.paid)}); totalRentSAR+=Number(h.price); } }); });
  var utilItems=[], totalUtilYER=0;
  APARTMENTS.forEach(function(a){ (history[a.id]||[]).forEach(function(h){ if(h.reason!=='إخلاء' && h.reason!=='تجديد' && h.reason!=='نقل لشقة أخرى') return; var ea=new Date(h.endedAt||h.endDate); if(ea<monthStart||ea>monthEnd) return; if(!h.elecMeterOut&&!h.waterMeterOut) return; var bl=recordUtilBills(h,parseFloat(h.elecMeterOut||0)-parseFloat(h.elecMeterIn||0),parseFloat(h.waterMeterOut||0)-parseFloat(h.waterMeterIn||0)); var eb=bl.eb; var wb=bl.wb; totalUtilYER+=eb+wb; utilItems.push({apt:a.number,name:h.tenantName,eb:eb,wb:wb,active:false}); }); });
  var expSAR=parseFloat(document.getElementById('expSAR')?.value||0);
  var expYER=parseFloat(document.getElementById('expYER')?.value||0);
  var netSAR=totalRentSAR-expSAR, netYER=totalUtilYER-expYER;
  var html = '<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><title>تقرير '+monthName+' '+y+'</title>'
    + '<style>body{font-family:Arial,sans-serif;direction:rtl;color:#111;padding:20mm 15mm;font-size:13px;}'
    + 'h1{color:#1B3A5C;font-size:20px;margin:0 0 4px;}'
    + '.header{text-align:center;border-bottom:3px solid #1B3A5C;padding-bottom:12px;margin-bottom:20px;}'
    + 'table{width:100%;border-collapse:collapse;margin-bottom:14px;}'
    + 'th{background:#EBF3FA;color:#1B3A5C;padding:8px 10px;text-align:right;font-weight:800;border:1px solid #ccc;}'
    + 'td{padding:7px 10px;border:1px solid #ccc;}'
    + '.section{font-size:15px;font-weight:800;color:#1B3A5C;border-bottom:2px solid #1B3A5C;padding-bottom:4px;margin:18px 0 10px;}'
    + '.total{font-weight:800;font-size:14px;padding:8px 10px;background:#EBF3FA;border:1px solid #ccc;}'
    + '.summary{background:#EBF3FA;border-radius:8px;padding:14px;margin-top:14px;}'
    + '.net{font-size:18px;font-weight:800;margin-top:8px;}'
    + '@media print{@page{size:A4;margin:0}body{padding:10mm 12mm;}}'
    + '</style></head><body>'
    + '<div class="header"><h1>كيان للشقق المفروشة</h1><p style="color:#555;font-size:11px;margin:2px 0;">اليمن - تعز - وادي الدحي | جوال: 739970539</p>'
    + '<div style="font-size:18px;font-weight:800;color:#1B3A5C;margin-top:8px;">تقرير الأرباح والخسائر — '+monthName+' '+y+'</div></div>'
    + '<div class="section">إيرادات الإيجارات (ريال سعودي)</div>'
    + '<table><thead><tr><th>الشقة</th><th>المستأجر</th><th>الإيجار</th><th>حالة السداد</th></tr></thead><tbody>'
    + (rentItems.length===0 ? '<tr><td colspan="4" style="text-align:center;color:#888;">لا توجد إيجارات</td></tr>' : rentItems.map(function(r){ return '<tr><td>شقة '+r.apt+'</td><td>'+escHtml(r.name)+'</td><td>'+r.price.toLocaleString()+' ﷼س</td><td style="color:'+(r.paid?'#2D8A5E':'#C0392B')+';font-weight:800;">'+(r.paid?'✅ مسدد':'⏳ غير مسدد')+'</td></tr>'; }).join(''))
    + '</tbody></table>'
    + '<div class="total">الإجمالي: '+totalRentSAR.toLocaleString()+' ريال سعودي'
    + ' &nbsp;|&nbsp; محصَّل: '+rentItems.filter(function(r){return r.paid;}).reduce(function(s,r){return s+r.price;},0).toLocaleString()
    + ' &nbsp;|&nbsp; متبقي: '+rentItems.filter(function(r){return !r.paid;}).reduce(function(s,r){return s+r.price;},0).toLocaleString()
    + '</div>'
    + '<div class="section">إيرادات الكهرباء والماء (ريال يمني)</div>'
    + '<table><thead><tr><th>الشقة</th><th>المستأجر</th><th>كهرباء</th><th>ماء</th><th>الإجمالي</th><th>الحالة</th></tr></thead><tbody>'
    + (utilItems.length===0 ? '<tr><td colspan="6" style="text-align:center;color:#888;">لا توجد إيرادات</td></tr>' : utilItems.map(function(r){ return '<tr><td>شقة '+r.apt+'</td><td>'+escHtml(r.name)+'</td><td>'+r.eb.toLocaleString()+'</td><td>'+r.wb.toLocaleString()+'</td><td>'+( r.eb+r.wb).toLocaleString()+' ﷼ي</td><td>'+(r.active?'نشط - شهري':'إخلاء')+'</td></tr>'; }).join(''))
    + '</tbody></table>'
    + '<div class="total">الإجمالي: '+totalUtilYER.toLocaleString()+' ريال يمني</div>'
    + '<div class="section">المصاريف</div>'
    + '<table><thead><tr><th>البيان</th><th>المبلغ</th></tr></thead><tbody>'
    + '<tr><td>مصاريف بالريال السعودي</td><td>'+expSAR.toLocaleString()+' ﷼س</td></tr>'
    + '<tr><td>مصاريف بالريال اليمني</td><td>'+expYER.toLocaleString()+' ﷼ي</td></tr>'
    + '</tbody></table>'
    + '<div class="summary">'
    + '<div style="font-size:15px;font-weight:800;color:#1B3A5C;margin-bottom:8px;">ملخص الشهر</div>'
    + '<div class="net" style="color:'+(netSAR>=0?'#2D8A5E':'#C0392B')+';">صافي الربح (ريال سعودي): '+(netSAR>=0?'+':'')+netSAR.toLocaleString()+' ﷼س</div>'
    + '<div class="net" style="color:'+(netYER>=0?'#2D8A5E':'#C0392B')+';">صافي الربح (ريال يمني): '+(netYER>=0?'+':'')+netYER.toLocaleString()+' ﷼ي</div>'
    + '</div>'
    + '<div style="text-align:center;border-top:1px solid #ccc;margin-top:20px;padding-top:8px;font-size:11px;color:#888;">تم إصدار هذا التقرير بواسطة نظام كيان لإدارة الشقق المفروشة</div>'
    + '</body></html>';
  return { html: html, monthName: monthName, y: y };
}

function printReport() {
  var r = buildReportHTML();
  var iframe = document.createElement('iframe');
  iframe.style.cssText = 'position:fixed;top:0;left:-10000px;width:1px;height:1px;border:0;';
  document.body.appendChild(iframe);
  iframe.onload = function() {
    setTimeout(function() { iframe.contentWindow.focus(); iframe.contentWindow.print(); }, 200);
  };
  iframe.srcdoc = r.html;
  setTimeout(function(){ if (iframe.parentNode) document.body.removeChild(iframe); }, 60000);
}

// ── مشاركة التقرير الشهري كملف PDF حقيقي عبر واتساب ──
async function shareReportPdf() {
  if (typeof html2pdf === 'undefined') { showKayanError('تعذر تحميل أداة PDF — تحقق من الإنترنت'); return; }
  var r = buildReportHTML();
  var btn = event && event.target;
  var origText = btn ? btn.textContent : null;
  if (btn) { btn.disabled = true; btn.textContent = '⏳ جارٍ التجهيز...'; }

  try {
    var container = document.createElement('div');
    container.innerHTML = r.html;
    var bodyContent = container.querySelector('body') || container;
    var fileName = 'تقرير_' + r.monthName + '_' + r.y + '.pdf';

    var opt = {
      margin: 5,
      filename: fileName,
      image: { type: 'jpeg', quality: 0.95 },
      html2canvas: { scale: 2, useCORS: true },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };

    var pdfBlob = await html2pdf().set(opt).from(bodyContent).outputPdf('blob');
    var file = new File([pdfBlob], fileName, { type: 'application/pdf' });

    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        files: [file],
        title: 'تقرير ' + r.monthName + ' ' + r.y,
        text: 'تقرير الأرباح والخسائر — ' + r.monthName + ' ' + r.y
      });
    } else {
      var dlUrl = URL.createObjectURL(pdfBlob);
      var dlA = document.createElement('a');
      dlA.href = dlUrl; dlA.download = fileName;
      document.body.appendChild(dlA); dlA.click();
      document.body.removeChild(dlA);
      setTimeout(function(){ URL.revokeObjectURL(dlUrl); }, 1000);
      showKayanError('تم تنزيل الملف — شاركه يدوياً من مجلد التنزيلات');
    }
  } catch (e) {
    if (e.name !== 'AbortError') {
      showKayanError('تعذر إنشاء ملف PDF: ' + (e.message||'خطأ غير معروف'));
    }
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = origText; }
  }
}

// ── تذكير النسخة الاحتياطية ──
function checkBackupReminder() {
  var last=localStorage.getItem('kayan_last_backup'), now=Date.now(), week=7*24*60*60*1000;
  if (!last||(now-parseInt(last))>week) setTimeout(showBackupReminder, 3000);
}
function showBackupReminder() {
  var d=document.createElement('div'); d.id='backupOverlay';
  d.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,0.75);backdrop-filter:blur(6px);z-index:5000;display:flex;align-items:center;justify-content:center;padding:20px;';
  var box=document.createElement('div');
  box.style.cssText='background:#172B3C;border:1px solid rgba(201,168,76,0.4);border-radius:20px;padding:36px 32px;max-width:400px;width:100%;text-align:center;';
  box.innerHTML='<div style="font-size:46px;margin-bottom:14px">&#128190;</div>'
    +'<div style="font-size:19px;font-weight:900;color:#E8C96A;margin-bottom:10px">تذكير: نسخة احتياطية</div>'
    +'<div style="font-size:14px;color:#8FA3B1;margin-bottom:22px;line-height:1.8">مرّت أكثر من أسبوع منذ آخر نسخة احتياطية.<br>بياناتك تحتوي على عقود ومستأجرين — احرص على حفظها.</div>'
    +'<div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">'
    +'<button onclick="doBackupNow()" style="padding:12px 24px;background:linear-gradient(135deg,#C9A84C,#E8C96A);color:#0D1B2A;border:none;border-radius:10px;font-family:inherit;font-size:14px;font-weight:800;cursor:pointer">&#128229; نسخ احتياطي الآن</button>'
    +'<button onclick="remindLater()" style="padding:12px 18px;background:rgba(255,255,255,0.05);color:#8FA3B1;border:1px solid rgba(255,255,255,0.1);border-radius:10px;font-family:inherit;font-size:14px;cursor:pointer">لاحقاً</button>'
    +'</div><div style="margin-top:14px;font-size:12px;color:rgba(143,163,177,0.55)">سيظهر هذا التذكير كل أسبوع</div>';
  d.appendChild(box); document.body.appendChild(d);
}
function doBackupNow() {
  var el=document.getElementById('backupOverlay'); if(el) el.remove(); exportData();
}
function remindLater() {
  localStorage.setItem('kayan_last_backup', String(Date.now()-6*24*60*60*1000));
  var el=document.getElementById('backupOverlay'); if(el) el.remove();
}

async function checkAuth() {
  var token = localStorage.getItem('kayan_access_token');
  var overlay = document.getElementById('loginOverlay');
  if (!token) {
    overlay.style.display = 'flex';
    return false;
  }
  // تحقق من صلاحية الجلسة عبر استدعاء سريع، وحدّث التوكن عند الحاجة
  try {
    var res = await fetch(SUPA_URL + '/auth/v1/user', {
      method: 'GET', mode: 'cors',
      headers: { 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + token }
    });
    if (res.ok) {
      overlay.style.display = 'none';
      return true;
    }
    // التوكن منتهي — جرّب التحديث
    var refreshed = await refreshAccessToken();
    if (refreshed) {
      overlay.style.display = 'none';
      return true;
    }
  } catch (e) {
    console.error('checkAuth error:', e);
    // في حال تعذر الاتصال، اسمح بالاستمرار محلياً إن وُجد توكن سابق
    overlay.style.display = 'none';
    return true;
  }
  logout();
  return false;
}

