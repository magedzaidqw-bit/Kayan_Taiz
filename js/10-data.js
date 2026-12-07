// ── سجل العمليات والإشعارات ──
function updateRoleBadge() {
  var el = document.getElementById('userRoleBadge');
  if (!el) return;
  if (isOwner()) {
    el.textContent = '👤 المدير';
    el.style.background = 'rgba(201,168,76,0.15)';
    el.style.color = '#E8C96A';
    el.style.border = '1px solid rgba(201,168,76,0.35)';
  } else {
    el.textContent = '🛎️ موظف الاستقبال';
    el.style.background = 'rgba(61,170,112,0.15)';
    el.style.color = '#7ECFA0';
    el.style.border = '1px solid rgba(61,170,112,0.35)';
  }
}

function getCurrentUserEmail() {
  return localStorage.getItem('kayan_user_email') || 'غير معروف';
}
function isOwner() {
  return getCurrentUserEmail().toLowerCase() === OWNER_EMAIL.toLowerCase();
}
async function logActivity(action, details) {
  var email = getCurrentUserEmail();
  // المالك لا يُسجَّل في السجل (فقط الموظفون)
  if (isOwner()) return;
  try {
    await supaFetch('activity_log', {
      method: 'POST',
      body: [{ user_email: email, action: action, details: details || '' }],
      prefer: 'return=minimal'
    });
    // تحديث شارة الجرس فوراً
    loadActivityBadge();
  } catch (e) { console.error('logActivity error:', e); }
}
async function loadActivityBadge() {
  if (!isOwner()) return;
  try {
    var logs = await supaFetch('activity_log?select=*&order=created_at.desc&limit=50');
    var unread = parseInt(localStorage.getItem('kayan_last_read_log') || '0');
    var newCount = (logs || []).filter(l => l.id > unread).length;
    var badge = document.getElementById('activityBadge');
    if (badge) {
      badge.textContent = newCount > 0 ? newCount : '';
      badge.style.display = newCount > 0 ? 'flex' : 'none';
    }
    window._activityLogs = logs || [];
  } catch (e) {}
}
function openActivityLog() {
  var logs = window._activityLogs || [];
  if (!logs.length) { openModal('🔔 سجل العمليات', '<div style="direction:rtl;color:#8FA3B1;padding:20px 0;text-align:center;">لا توجد عمليات مسجّلة بعد</div>'); return; }
  // تحديث آخر مقروء
  var maxId = Math.max(...logs.map(l => l.id));
  localStorage.setItem('kayan_last_read_log', String(maxId));
  var badge = document.getElementById('activityBadge');
  if (badge) { badge.textContent = ''; badge.style.display = 'none'; }
  var rows = logs.map(function(l) {
    var d = new Date(l.created_at);
    var dateStr = d.toLocaleDateString('ar-YE', {day:'numeric',month:'short',year:'numeric'})
      + ' ' + d.toLocaleTimeString('ar-YE', {hour:'2-digit',minute:'2-digit'});
    return '<div style="display:flex;justify-content:space-between;align-items:flex-start;padding:10px 0;border-bottom:1px solid rgba(255,255,255,0.06);">'
      + '<div style="font-size:11px;color:#8FA3B1;white-space:nowrap;margin-right:12px;">' + dateStr + '</div>'
      + '<div style="flex:1;text-align:right;">'
      + '<div style="color:#E8C96A;font-weight:700;font-size:13px;">' + escHtml(l.action) + '</div>'
      + (l.details ? '<div style="color:#8FA3B1;font-size:12px;margin-top:2px;">' + escHtml(l.details) + '</div>' : '')
      + '<div style="color:#555;font-size:11px;margin-top:2px;">بواسطة: ' + escHtml(l.user_email) + '</div>'
      + '</div></div>';
  }).join('');
  openModal('🔔 سجل عمليات الموظفين',
    '<div style="direction:rtl;max-height:60vh;overflow-y:auto;">' + rows + '</div>'
    + '<div style="text-align:left;margin-top:10px;">'
    + '<button onclick="clearActivityLog()" style="padding:7px 14px;border-radius:8px;border:1px solid rgba(224,82,82,0.3);background:rgba(224,82,82,0.1);color:#FF8A8A;cursor:pointer;font-family:inherit;font-size:12px;">🗑 مسح السجل</button>'
    + '</div>'
  );
}
async function clearActivityLog() {
  try {
    await supaFetch('activity_log?id=gte.0', { method: 'DELETE' });
    window._activityLogs = [];
    localStorage.setItem('kayan_last_read_log', '0');
    closeModal();
    var badge = document.getElementById('activityBadge');
    if (badge) { badge.style.display = 'none'; }
  } catch(e) { alert('تعذر مسح السجل'); }
}


function openChangePasswordModal() {
  openModal('🔑 تغيير كلمة المرور',
    '<div style="direction:rtl">'
    + '<div style="background:rgba(232,160,32,0.07);border:1px solid rgba(232,160,32,0.25);border-radius:10px;padding:12px 14px;margin-bottom:16px;font-size:13px;color:#E8C96A;font-weight:600;">⚠️ بعد تغيير كلمة المرور، أي جهاز آخر مسجَّل دخوله سيُطلب منه تسجيل الدخول من جديد بكلمة المرور الجديدة.</div>'
    + '<div class="form-field"><label>كلمة المرور الجديدة</label><input id="cp_new" type="password" placeholder="6 أحرف على الأقل"></div>'
    + '<div class="form-field"><label>تأكيد كلمة المرور الجديدة</label><input id="cp_confirm" type="password" placeholder="أعد كتابة كلمة المرور"></div>'
    + '<div id="cpError" style="color:#FF8A8A;font-size:13px;margin-bottom:8px;"></div>'
    + '</div>'
    + '<div style="display:flex;gap:10px;justify-content:flex-end;">'
    + '<button onclick="closeModal()" class="btn-cancel">إلغاء</button>'
    + '<button onclick="changePassword()" style="padding:10px 24px;border-radius:9px;border:none;background:linear-gradient(135deg,#C9A84C,#E8C96A);color:#0D1B2A;cursor:pointer;font-weight:800;font-family:inherit;font-size:14px;">💾 حفظ كلمة المرور</button>'
    + '</div>'
  );
}
async function changePassword() {
  var pass1 = document.getElementById('cp_new')?.value || '';
  var pass2 = document.getElementById('cp_confirm')?.value || '';
  var errEl = document.getElementById('cpError');
  errEl.textContent = '';
  if (pass1.length < 6) { errEl.textContent = 'كلمة المرور يجب أن تكون 6 أحرف على الأقل'; return; }
  if (pass1 !== pass2) { errEl.textContent = 'كلمتا المرور غير متطابقتين'; return; }
  var token = getAccessToken();
  if (!token) { errEl.textContent = 'الجلسة منتهية، يرجى تسجيل الدخول من جديد'; return; }
  try {
    var res = await fetch(SUPA_URL + '/auth/v1/user', {
      method: 'PUT', mode: 'cors',
      headers: { 'Content-Type': 'application/json', 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + token },
      body: JSON.stringify({ password: pass1 })
    });
    if (res.status === 401) {
      var refreshed = await refreshAccessToken();
      if (refreshed) {
        res = await fetch(SUPA_URL + '/auth/v1/user', {
          method: 'PUT', mode: 'cors',
          headers: { 'Content-Type': 'application/json', 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + getAccessToken() },
          body: JSON.stringify({ password: pass1 })
        });
      }
    }
    if (res.ok) {
      closeModal();
      alert('✅ تم تغيير كلمة المرور بنجاح. استخدم كلمة المرور الجديدة في المرة القادمة.');
    } else {
      var data = await res.json().catch(function(){return {};});
      errEl.textContent = data.msg || data.error_description || 'تعذر تغيير كلمة المرور';
    }
  } catch (e) {
    errEl.textContent = 'تعذر الاتصال بالخادم، تحقق من الإنترنت';
  }
}

var _kayanSaveTimer = null;
var _kayanSaveInFlight = false;
function saveData() {
  // الحفظ المحلي فوري دائماً — لا يُفقد شيء حتى لو أُغلقت الصفحة فوراً
  localStorage.setItem("kayan_leases", JSON.stringify(leases));
  localStorage.setItem("kayan_history", JSON.stringify(history));
  // الحفظ السحابي مؤجَّل قليلاً (debounce) لتقليل الضغط على الشبكة عند التعديلات المتلاحقة
  if (_kayanSaveTimer) clearTimeout(_kayanSaveTimer);
  _kayanSaveTimer = setTimeout(_doSaveData, 400);
}
// نسخة "منتظرة" من الحفظ — تُستخدم في العمليات الحرجة (إخلاء/تجديد/تأجير جديد)
// عشان الشاشة ما تقفل أو تعطي انطباع النجاح إلا بعد ما يتأكد الحفظ فعلياً على السحابة.
// هذا يمنع ضياع العملية لو المستخدم قفل الشاشة أو بدّل تطبيق بالجوال مباشرة بعد الضغط.
async function saveDataSync() {
  localStorage.setItem("kayan_leases", JSON.stringify(leases));
  localStorage.setItem("kayan_history", JSON.stringify(history));
  if (_kayanSaveTimer) { clearTimeout(_kayanSaveTimer); _kayanSaveTimer = null; }
  await _doSaveData();
}
async function _doSaveData() {
  _kayanSaveTimer = null;
  if (_kayanSaveInFlight) { _kayanSaveTimer = setTimeout(_doSaveData, 400); return; }
  _kayanSaveInFlight = true;
  try { await _saveDataNow(); } finally { _kayanSaveInFlight = false; }
}
async function _saveDataNow() {
  const ind = document.getElementById("saveIndicator");
  ind.textContent = "☁️ جارٍ الحفظ...";
  ind.style.color = "#E8A020";
  try {
    // تحديث/إضافة (upsert) بدون حذف الجدول بالكامل — أكثر أماناً عند تعدد الأجهزة
    const leasesArr = Object.values(leases).map(function(l) { return {
      apt_id: l.aptId,
      tenant_name: l.tenantName,
      tenant_id: l.tenantId || '',
      tenant_id_type: l.tenantIdType || 'بطاقة شخصية',
      tenant_phone: l.tenantPhone || '',
      nationality: l.nationality || '',
      companions: parseInt(l.companions) || 0,
      deposit: parseFloat(l.deposit) || 300,
      start_date: l.startDate || null,
      end_date: l.endDate || null,
      duration: String(l.months || '1'),
      price: parseFloat(l.price) || 0,
      notes: l.notes || '',
      contract_num: l.contractNum || null,
      rented_at: l.rentedAt || new Date().toISOString(),
      elec_meter_in:  l.elecMeterIn  || null,
      water_meter_in: l.waterMeterIn || null,
      tenant_rating: l.tenantRating || 'ok',
      rating_note: l.ratingNote || '',
      is_renewal: !!l.isRenewal
    };});
    const writes = [];
    if (leasesArr.length > 0) {
      writes.push(supaFetch('leases?on_conflict=apt_id', {method:'POST', body:leasesArr, prefer:'resolution=merge-duplicates,return=minimal'}));
    }

    const histArr = [];
    Object.keys(history).forEach(function(aptId) {
      (history[aptId] || []).forEach(function(h) {
        histArr.push({
          apt_id: parseInt(aptId),
          record_id: h.recordId || generateRecordId(aptId, h.startDate, h.endDate),
          tenant_name: h.tenantName,
          tenant_id: h.tenantId || '',
          tenant_id_type: h.tenantIdType || 'بطاقة شخصية',
          tenant_phone: h.tenantPhone || '',
          nationality: h.nationality || '',
          companions: parseInt(h.companions) || 0,
          deposit: parseFloat(h.deposit) || 300,
          start_date: h.startDate || null,
          end_date: h.endDate || null,
          duration: String(h.months || '1'),
          price: parseFloat(h.price) || 0,
          notes: h.notes || '',
          contract_num: h.contractNum || null,
          reason: h.reason || '',
          ended_at: h.endedAt || new Date().toISOString(),
          elec_meter_in:  h.elecMeterIn  || null,
          water_meter_in: h.waterMeterIn || null,
          elec_meter_out: h.elecMeterOut || null,
          water_meter_out:h.waterMeterOut|| null,
          elec_price:  h.elecPrice  != null && h.elecPrice  !== '' ? parseFloat(h.elecPrice)  : null,
          water_price: h.waterPrice != null && h.waterPrice !== '' ? parseFloat(h.waterPrice) : null,
          elec_amount:  h.elecAmount  != null && h.elecAmount  !== '' ? parseFloat(h.elecAmount)  : null,
          water_amount: h.waterAmount != null && h.waterAmount !== '' ? parseFloat(h.waterAmount) : null,
          tenant_rating: h.tenantRating || 'ok',
          rating_note: h.ratingNote || '',
          is_renewal: !!h.isRenewal
        });
      });
    });
    if (histArr.length > 0) {
      writes.push(supaFetch('history?on_conflict=record_id', {method:'POST', body:histArr, prefer:'resolution=merge-duplicates,return=minimal'}));
    }
    await Promise.all(writes);

    ind.textContent = "☁️ محفوظ في السحابة";
    ind.style.color = "rgba(255,255,255,0.7)";
    setTimeout(function(){ ind.textContent = ""; }, 3000);
  } catch(err) {
    console.error('Supabase save error:', err); showKayanError('تعذر حفظ البيانات في السحابة — تحقق من الإنترنت');
    ind.textContent = "✓ محفوظ محلياً";
    ind.style.color = "rgba(255,255,255,0.5)";
    setTimeout(function(){ ind.textContent = ""; }, 2000);
  }
}

// ── معرّف ثابت للسجل التاريخي (لتفعيل upsert بدون حذف الجدول) ──
function generateRecordId(aptId, startDate, endDate) {
  return aptId + '_' + (startDate || 'x') + '_' + (endDate || 'x');
}

// ── حذف سجل واحد من السحابة (مستخدم عند الإخلاء أو حذف من السجل) ──
async function deleteFromSupabase(table, column, value) {
  try {
    await supaFetch(table + '?' + column + '=eq.' + encodeURIComponent(value), {method:'DELETE', prefer:'return=minimal'});
  } catch (e) {
    console.error('delete error:', table, column, value, e); showKayanError('تعذر حذف السجل من السحابة');
  }
}

async function loadFromCloud() {
  const ind = document.getElementById("saveIndicator");
  // تحميل صامت في الخلفية بدون إشعار مزعج
  // لا تستبدل بيانات الجهاز قبل رفع كل ما لم يُرفع
  if (_kayanSaveTimer || _kayanSaveInFlight) { setTimeout(loadFromCloud, 1500); return; }
  try { await kayanFlush(); } catch (e) { console.error('pending upload error:', e); kayanShowPending(true); return; }
  const gen = _kayanWriteGen;
  try {
    const lData = await supaFetch('leases?select=*');
    const hData = await supaFetch('history?select=*');
    const pData = await supaFetch('payments?select=*');
    const mData = await supaFetch('meter_readings?select=*');
    const exData = await supaFetch('expenses?select=*');
    const incData = await supaFetch('extra_income?select=*');
    const clData = await supaFetch('month_closures?select=*');
    // حدث تعديل أثناء التحميل: لا تستبدله بنسخة أقدم، وأعد التحميل بعده
    if (gen !== _kayanWriteGen || _kayanSaveTimer || _kayanSaveInFlight) { setTimeout(loadFromCloud, 1500); return; }

    leases = {};
    (lData || []).forEach(function(r) {
      leases[r.apt_id] = {
        aptId: r.apt_id,
        tenantName: r.tenant_name,
        tenantId: r.tenant_id,
        tenantIdType: r.tenant_id_type || 'بطاقة شخصية',
        tenantPhone: r.tenant_phone,
        nationality: r.nationality,
        companions: r.companions,
        deposit: r.deposit,
        startDate: r.start_date,
        endDate: r.end_date,
        months: r.duration,
        price: r.price,
        notes: r.notes,
        contractNum: r.contract_num,
        rentedAt: r.rented_at,
        elecMeterIn:  r.elec_meter_in  || '',
        waterMeterIn: r.water_meter_in || '',
        tenantRating: r.tenant_rating || 'ok',
        ratingNote: r.rating_note || '',
        isRenewal: !!r.is_renewal
      };
    });
    localStorage.setItem("kayan_leases", JSON.stringify(leases));

    history = {};
    (hData || []).forEach(function(r) {
      if (!history[r.apt_id]) history[r.apt_id] = [];
      history[r.apt_id].push({
        recordId: r.record_id || generateRecordId(r.apt_id, r.start_date, r.end_date),
        tenantName: r.tenant_name,
        tenantId: r.tenant_id,
        tenantIdType: r.tenant_id_type || 'بطاقة شخصية',
        tenantPhone: r.tenant_phone,
        nationality: r.nationality,
        companions: r.companions,
        deposit: r.deposit,
        startDate: r.start_date,
        endDate: r.end_date,
        months: r.duration,
        price: r.price,
        notes: r.notes,
        contractNum: r.contract_num,
        reason: r.reason,
        endedAt: r.ended_at,
        aptId: r.apt_id,
        elecMeterIn:  r.elec_meter_in   || '',
        waterMeterIn: r.water_meter_in  || '',
        elecMeterOut: r.elec_meter_out  || '',
        waterMeterOut:r.water_meter_out || '',
        elecPrice:  r.elec_price  != null ? parseFloat(r.elec_price)  : null,
        waterPrice: r.water_price != null ? parseFloat(r.water_price) : null,
        elecAmount:  r.elec_amount  != null ? parseFloat(r.elec_amount)  : null,
        waterAmount: r.water_amount != null ? parseFloat(r.water_amount) : null,
        tenantRating: r.tenant_rating || 'ok',
        ratingNote: r.rating_note || '',
        isRenewal: !!r.is_renewal
      });
    });
    // ترتيب كل شقة تصاعدياً حسب تاريخ البداية — يضمن أن آخر عنصر بالمصفوفة هو فعلاً أحدث نزيل
    // (Supabase لا يضمن ترتيب الصفوف المُعادة، خصوصاً بعد استيراد بيانات تاريخية بالجملة)
    Object.keys(history).forEach(function(aptId) {
      history[aptId].sort(function(x, y) { return new Date(x.startDate) - new Date(y.startDate); });
    });
    localStorage.setItem("kayan_history", JSON.stringify(history));

    payments = {};
    (pData || []).forEach(function(r) {
      payments[paymentKey(r.apt_id, r.year, r.month, r.lease_start)] = {
        paid: r.paid,
        paidDate: r.paid_date,
        amount: r.amount,
        leaseStart: r.lease_start || ''
      };
    });
    localStorage.setItem("kayan_payments", JSON.stringify(payments));

    meterReadings = {};
    (mData || []).forEach(function(r) {
      meterReadings[meterKey(r.apt_id, r.year, r.month)] = {
        elec: r.elec_reading,
        water: r.water_reading,
        recordedAt: r.recorded_at
      };
    });
    localStorage.setItem("kayan_meters", JSON.stringify(meterReadings));

    expenseEntries = (exData || []).map(function(r){
      return { id: r.id, date: r.date, amount: r.amount, currency: r.currency || 'SAR', note: r.note || '' };
    });
    localStorage.setItem("kayan_expense_entries", JSON.stringify(expenseEntries));

    incomeEntries = (incData || []).map(function(r){
      return { id: r.id, date: r.date, amount: r.amount, currency: r.currency || 'SAR', note: r.note || '' };
    });
    localStorage.setItem("kayan_income_entries", JSON.stringify(incomeEntries));

    periodClosures = (clData || []).map(function(r){
      return { id: r.id, fromDate: r.from_date, toDate: r.to_date, totalRent: r.total_rent, totalIncSAR: r.total_inc_sar||0, totalIncYER: r.total_inc_yer||0, totalExpSAR: r.total_exp_sar, totalExpYER: r.total_exp_yer, exchangeRate: r.exchange_rate||0, salaries: r.salaries||0, netProfit: r.net_profit, closedAt: r.closed_at };
    });
    localStorage.setItem("kayan_closures", JSON.stringify(periodClosures));

    render();
    if (document.getElementById('tab-reports') && document.getElementById('tab-reports').style.display !== 'none') {
      renderReport();
      if (document.getElementById('customReportBlock') && document.getElementById('customReportBlock').style.display !== 'none') renderCustomReport();
    }
    ind.textContent = "";
    ind.style.color = "";
  } catch(err) {
    console.error('Load error:', err); showKayanError('تعذر تحميل البيانات من السحابة');
    ind.textContent = "⚠️ تعذّر التحميل";
    ind.style.color = "#E8A020";
    setTimeout(function(){ ind.textContent = ""; }, 3000);
  }
}

let leases   = loadData();
let history  = loadHistory();
let payments = loadPayments();
let currentFilter = "all";

// ── تتبع سداد الإيجار ──
// الإيجار يُدفع مرة واحدة لكامل مدة العقد (حتى لو امتدت لشهرين تقويميين) — مو دفعة منفصلة لكل شهر تقويمي.
// المفتاح يشمل تاريخ بداية العقد (leaseStart) حتى لا تختلط حالة سداد نزيل قديم مع نزيل جديد بنفس الشقة.
function paymentKey(aptId, year, month, leaseStart) {
  return aptId + '_' + year + '_' + month + (leaseStart ? '_' + leaseStart : '');
}
// يبحث عن أي سجل دفعة موجود لنفس العقد (leaseStart) بغض النظر عن الشهر المسجّل تحته أصلاً
function findExistingPaymentEntry(aptId, leaseStart) {
  if (!leaseStart) return null;
  var suffix = '_' + leaseStart;
  var foundKey = null;
  Object.keys(payments).forEach(function(k) {
    if (foundKey) return;
    if (k.indexOf(aptId + '_') === 0 && k.slice(-suffix.length) === suffix) {
      var parts = k.split('_');
      foundKey = { key: k, year: parts[1], month: parts[2], record: payments[k] };
    }
  });
  return foundKey;
}
function getPaymentStatus(aptId, year, month, leaseStart) {
  if (leaseStart) {
    var existing = findExistingPaymentEntry(aptId, leaseStart);
    if (existing) return existing.record;
  }
  var direct = payments[paymentKey(aptId, year, month, leaseStart)];
  if (direct) return direct;
  // توافق مع بيانات مسجّلة قبل هذا التحديث (كانت بدون ربط بتاريخ العقد)
  return payments[aptId + '_' + year + '_' + month] || null;
}
// ── فتح نافذة تأكيد/تعديل السداد: تسأل عن تاريخ الاستلام الفعلي والمبلغ بدل الافتراض التلقائي ──
function openPaymentModal(aptId, year, month, defaultAmount, leaseStart) {
  // لو فيه سجل دفعة موجود أصلاً لنفس العقد (بأي شهر)، نعدّل عليه بدل ما ننشئ سجل جديد بشهر مختلف
  var existing = leaseStart ? findExistingPaymentEntry(aptId, leaseStart) : null;
  if (existing) { year = existing.year; month = existing.month; }
  var key = paymentKey(aptId, year, month, leaseStart);
  var current = payments[key];
  var isPaid = !!(current && current.paid);
  var defaultDate = (isPaid && current.paidDate) ? current.paidDate.slice(0,10) : (leaseStart || new Date().toISOString().slice(0,10));
  var defaultAmt = isPaid ? current.amount : defaultAmount;

  var html = '<div style="direction:rtl;">'
    + '<div style="background:rgba(61,170,112,0.08);border:1px solid rgba(61,170,112,0.2);border-radius:10px;padding:12px;margin-bottom:14px;font-size:12px;color:#8FA3B1;">'
    + 'حدّد تاريخ الاستلام الفعلي للمبلغ (الافتراضي = تاريخ بداية العقد، حسب سياسة استلام الإيجار مقدماً)، والمبلغ المستلم فعلياً.'
    + '</div>'
    + '<div class="form-field"><label>تاريخ الاستلام الفعلي</label><input id="pm_date" type="date" value="' + defaultDate + '" style="width:100%;padding:9px 12px;border:1px solid rgba(201,168,76,0.2);border-radius:8px;font-family:inherit;font-size:14px;direction:rtl;background:rgba(255,255,255,0.04);color:#F0F4F8;outline:none;"></div>'
    + '<div class="form-field"><label>المبلغ المستلم (ريال)</label><input id="pm_amount" type="number" min="0" value="' + defaultAmt + '" style="width:100%;padding:9px 12px;border:1px solid rgba(201,168,76,0.2);border-radius:8px;font-family:inherit;font-size:14px;direction:rtl;background:rgba(255,255,255,0.04);color:#F0F4F8;outline:none;"></div>'
    + '<div style="display:flex;gap:10px;justify-content:flex-end;margin-top:8px;flex-wrap:wrap;">'
    + (isPaid ? `<button onclick="unmarkPayment(${aptId},${year},${month},'${leaseStart||''}')" style="padding:10px 18px;border-radius:9px;border:1px solid rgba(224,82,82,0.4);background:rgba(224,82,82,0.1);color:#FF8A8A;cursor:pointer;font-family:inherit;font-size:13px;font-weight:800;">إلغاء السداد</button>` : '')
    + '<button onclick="closeModal()" class="btn-cancel">إلغاء</button>'
    + `<button onclick="confirmPaymentModal(${aptId},${year},${month},'${leaseStart||''}')" style="padding:10px 20px;border-radius:9px;border:none;background:linear-gradient(135deg,#C9A84C,#E8C96A);color:#0D1B2A;cursor:pointer;font-family:inherit;font-size:14px;font-weight:800;">💾 ${isPaid?'حفظ التعديل':'تأكيد السداد'}</button>`
    + '</div></div>';
  openModal((isPaid ? '✏️ تعديل سداد' : '✅ تأكيد سداد') + ' — شقة ' + aptId, html);
}

async function confirmPaymentModal(aptId, year, month, leaseStart) {
  var dateVal = document.getElementById('pm_date')?.value;
  var amtVal = document.getElementById('pm_amount')?.value;
  if (!dateVal) { alert('حدد تاريخ الاستلام'); return; }
  if (!amtVal || Number(amtVal) <= 0) { alert('أدخل المبلغ المستلم'); return; }
  closeModal();
  await savePaymentRecord(aptId, year, month, leaseStart, true, dateVal, Number(amtVal));
}

async function unmarkPayment(aptId, year, month, leaseStart) {
  closeModal();
  await savePaymentRecord(aptId, year, month, leaseStart, false, null, 0);
}

async function savePaymentRecord(aptId, year, month, leaseStart, paidVal, dateVal, amountVal) {
  var key = paymentKey(aptId, year, month, leaseStart);
  var paidDateIso = paidVal ? (dateVal + 'T12:00:00.000Z') : null;
  payments[key] = { paid: paidVal, paidDate: paidDateIso, amount: amountVal, leaseStart: leaseStart || '' };
  localStorage.setItem('kayan_payments', JSON.stringify(payments));
  logActivity('تحديث حالة السداد', 'شقة ' + aptId + ' — ' + (paidVal ? '✅ مسدد' : '⏳ غير مسدد') + ' (' + MONTHS_AR[month-1] + ' ' + year + ')');
  render();
  if (document.getElementById('tab-reports') && document.getElementById('tab-reports').style.display !== 'none') {
    renderReport();
    if (document.getElementById('customReportBlock') && document.getElementById('customReportBlock').style.display !== 'none') renderCustomReport();
  }
  try {
    await supaFetch('payments?on_conflict=apt_id,year,month,lease_start', {
      method: 'POST',
      body: [{
        apt_id: aptId, year: year, month: month, lease_start: leaseStart || '',
        paid: paidVal,
        paid_date: paidDateIso,
        amount: amountVal
      }],
      prefer: 'resolution=merge-duplicates,return=minimal'
    });
  } catch (e) {
    console.error('payment save error:', e); showKayanError('تعذر حفظ بيانات الدفعة في السحابة');
  }
}

// دالة قديمة الاسم — تُبقى للتوافق مع أي استدعاء متبقٍّ، تفتح نفس نافذة التأكيد الجديدة
function togglePayment(aptId, year, month, amount, leaseStart) {
  openPaymentModal(aptId, year, month, amount, leaseStart);
}

// ── قراءة العداد الشهرية للنزلاء الحاليين ──
function loadMeterReadings() {
  try { return JSON.parse(localStorage.getItem("kayan_meters") || "{}"); } catch { return {}; }
}
let meterReadings = loadMeterReadings();

function meterKey(aptId, year, month) {
  return aptId + '_' + year + '_' + month;
}
function getMeterReading(aptId, year, month) {
  return meterReadings[meterKey(aptId, year, month)] || null;
}
// يبحث عن آخر قراءة مسجّلة قبل الشهر المحدد (حتى 24 شهراً للخلف)
function getPreviousMeterReading(aptId, year, month) {
  for (var i = 1; i <= 24; i++) {
    var m = month - i, y = year;
    while (m <= 0) { m += 12; y -= 1; }
    var r = getMeterReading(aptId, y, m);
    if (r) return r;
  }
  return null;
}
// القراءة المرجعية لبدء حساب استهلاك الشهر: آخر قراءة مسجّلة، أو قراءة الدخول إن لم تتوفر
function getMeterBaseline(aptId, year, month) {
  var prev = getPreviousMeterReading(aptId, year, month);
  if (prev) return { elec: parseFloat(prev.elec || 0), water: parseFloat(prev.water || 0) };
  var l = leases[aptId];
  return { elec: parseFloat(l?.elecMeterIn || 0), water: parseFloat(l?.waterMeterIn || 0) };
}
// آخر قراءة مسجّلة لشقة معينة على الإطلاق (تُستخدم كقاعدة عند الإخلاء لتجنب الفوترة المضاعفة)
function getLatestMeterReading(aptId) {
  var latest = null;
  Object.keys(meterReadings).forEach(function(k) {
    var parts = k.split('_');
    if (parseInt(parts[0]) !== aptId) return;
    var y = parseInt(parts[1]), m = parseInt(parts[2]);
    if (!latest || y > latest.year || (y === latest.year && m > latest.month)) {
      latest = { year: y, month: m, elec: meterReadings[k].elec, water: meterReadings[k].water };
    }
  });
  return latest;
}
// ── أسعار الكهرباء والماء: تُحفظ مع كل سجل تصفية، ويُقترح آخر سعر مستخدم (من السحابة) كقيمة افتراضية ──
function getDefaultUtilPrices() {
  var best = null;
  Object.keys(history).forEach(function(k) {
    (history[k] || []).forEach(function(h) {
      if (h.elecPrice || h.waterPrice) {
        var t = new Date(h.endedAt || h.endDate).getTime();
        if (!best || t > best.t) best = { t: t, e: h.elecPrice, w: h.waterPrice };
      }
    });
  });
  return {
    elec:  parseFloat((best && best.e) || localStorage.getItem('kayan_elec_price')  || 1000),
    water: parseFloat((best && best.w) || localStorage.getItem('kayan_water_price') || 15000)
  };
}
// سعر سجل تاريخي: المحفوظ فيه، وإلا السعر العام الحالي (للسجلات القديمة قبل هذا التعديل)
function recordUtilPrices(h) {
  return {
    elec:  parseFloat(h && h.elecPrice  || localStorage.getItem('kayan_elec_price')  || 1000),
    water: parseFloat(h && h.waterPrice || localStorage.getItem('kayan_water_price') || 15000)
  };
}
function utilPriceFieldsHtml(prefix, oninput) {
  var d = getDefaultUtilPrices();
  var st = 'width:100%;padding:8px 12px;border:1px solid rgba(201,168,76,0.3);border-radius:8px;font-family:inherit;font-size:14px;background:rgba(255,255,255,0.04);color:#F0F4F8;outline:none;text-align:right;';
  return '<div style="padding:12px;background:rgba(201,168,76,0.07);border:1px solid rgba(201,168,76,0.25);border-radius:10px;margin:12px 0;">'
    + '<div style="font-weight:800;color:#E8C96A;margin-bottom:8px;font-size:13px;">💲 أسعار اليوم (تُحفظ مع هذا السجل)</div>'
    + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">'
    + '<div><label style="display:block;font-size:12px;font-weight:700;color:#8FA3B1;margin-bottom:5px;">سعر الكيلو واط (ريال)</label><input id="' + prefix + '_eprice" type="number" min="0" value="' + d.elec + '" ' + (oninput ? 'oninput="' + oninput + '"' : '') + ' style="' + st + '"></div>'
    + '<div><label style="display:block;font-size:12px;font-weight:700;color:#8FA3B1;margin-bottom:5px;">سعر وحدة الماء (ريال)</label><input id="' + prefix + '_wprice" type="number" min="0" value="' + d.water + '" ' + (oninput ? 'oninput="' + oninput + '"' : '') + ' style="' + st + '"></div>'
    + '<div><label style="display:block;font-size:12px;font-weight:700;color:#E8C96A;margin-bottom:5px;">مبلغ الكهرباء النهائي (ريال)</label><input id="' + prefix + '_eamt" type="number" min="0" placeholder="يُحسب تلقائياً" oninput="this.dataset.manual=this.value===\'\'?\'\':\'1\'" style="' + st + '"></div>'
    + '<div><label style="display:block;font-size:12px;font-weight:700;color:#E8C96A;margin-bottom:5px;">مبلغ الماء النهائي (ريال)</label><input id="' + prefix + '_wamt" type="number" min="0" placeholder="يُحسب تلقائياً" oninput="this.dataset.manual=this.value===\'\'?\'\':\'1\'" style="' + st + '"></div>'
    + '</div>'
    + '<div style="font-size:11px;color:#8FA3B1;margin-top:8px;line-height:1.7;">المبلغان النهائيان يُحسبان تلقائياً من السعر والقراءات، لكن اكتب فيهما المبلغ الذي حسبه الموظف على النزيل في الكشف الورقي لو اختلف — هذا المبلغ هو ما يُعتمد في التقرير.</div>'
    + '</div>';
}
// يملأ المبلغين تلقائياً ما لم يكتبهما المستخدم يدوياً
function fillUtilAmounts(prefix, elecBill, waterBill) {
  var ea = document.getElementById(prefix + '_eamt'), wa = document.getElementById(prefix + '_wamt');
  if (ea && ea.dataset.manual !== '1') ea.value = Math.round(elecBill || 0);
  if (wa && wa.dataset.manual !== '1') wa.value = Math.round(waterBill || 0);
}
function readUtilPrices(prefix) {
  var e = parseFloat(document.getElementById(prefix + '_eprice')?.value);
  var w = parseFloat(document.getElementById(prefix + '_wprice')?.value);
  if (!(e > 0) || !(w > 0)) { alert('⛔ يرجى إدخال سعر الكهرباء وسعر الماء (أكبر من صفر)'); return null; }
  var ea = parseFloat(document.getElementById(prefix + '_eamt')?.value || 0) || 0;
  var wa = parseFloat(document.getElementById(prefix + '_wamt')?.value || 0) || 0;
  if (ea < 0 || wa < 0) { alert('⛔ المبلغ النهائي لا يمكن أن يكون سالباً'); return null; }
  return { elec: e, water: w, elecAmt: ea, waterAmt: wa };
}
// مبلغ سجل تاريخي: المبلغ النهائي المحفوظ إن وُجد، وإلا الحساب من السعر والقراءات
function recordUtilBills(h, elecRaw, waterRaw) {
  var rp = recordUtilPrices(h);
  var hasE = h && h.elecAmount != null && h.elecAmount !== '';
  var hasW = h && h.waterAmount != null && h.waterAmount !== '';
  return {
    eb: hasE ? parseFloat(h.elecAmount)  : Math.max(0, Math.max(0, elecRaw)  - 10) * rp.elec,
    wb: hasW ? parseFloat(h.waterAmount) : Math.max(0, Math.max(0, waterRaw) - 2)  * rp.water
  };
}
// آخر قراءة شهرية صالحة للعقد الحالي فقط: القراءة التي سُجّلت قبل بدء العقد الحالي (مثلاً قبل تجديد سبق تصفيته) لا تُستخدم مرجعاً
function getLeaseLatestReading(aptId) {
  var r = getLatestMeterReading(aptId);
  if (!r) return null;
  var l = leases[aptId];
  if (!l) return r;
  var key = meterKey(aptId, r.year, r.month);
  var rec = meterReadings[key];
  var start = new Date(l.rentedAt || l.startDate);
  var recAt = rec && rec.recordedAt ? new Date(rec.recordedAt) : null;
  if (recAt && !isNaN(start) && recAt < start) return null;
  if (!recAt) {
    var s2 = new Date(l.startDate);
    if (!isNaN(s2) && new Date(r.year, r.month, 0, 23, 59, 59) < s2) return null;
  }
  return r;
}
async function saveMeterReading(aptId, year, month, elec, water) {
  var key = meterKey(aptId, year, month);
  meterReadings[key] = { elec: elec, water: water, recordedAt: new Date().toISOString() };
  localStorage.setItem('kayan_meters', JSON.stringify(meterReadings));
  try {
    await supaFetch('meter_readings?on_conflict=apt_id,year,month', {
      method: 'POST',
      body: [{
        apt_id: aptId, year: year, month: month,
        elec_reading: elec, water_reading: water,
        recorded_at: meterReadings[key].recordedAt
      }],
      prefer: 'resolution=merge-duplicates,return=minimal'
    });
  } catch (e) {
    console.error('meter reading save error:', e); showKayanError('تعذر حفظ قراءة العداد في السحابة');
  }
}

