// ── نموذج الإيجار ──
function rentFormHtml(apt, defaults) {
  const today = new Date().toISOString().slice(0,10);
  const d = defaults || { tenantName:"", tenantId:"", tenantIdType:"بطاقة شخصية", tenantPhone:"", nationality:"", companions:"0",
    startDate: today, months:1, endDate: addMonths(today,1), price: apt.price, deposit:300, notes:"" };
  return `
    <div class="apt-info-bar">
      <span style="color:#E8C96A;font-weight:700">شقة رقم ${apt.number}</span>
      <span style="color:#8FA3B1">${apt.type}</span>
      <span style="color:#E8A020;font-weight:700">الإيجار: ${apt.price} ريال</span>
    </div>
    <div class="form-grid">
      <div class="form-field"><label>اسم المستأجر *</label><input id="f_name" value="${escHtml(d.tenantName)}" placeholder="الاسم الكامل"></div>
      ${idFieldHtml('f_idtype','f_id', d.tenantIdType, d.tenantId, 'f_id_warn', false)}
      <div id="f_id_warn" style="display:none;grid-column:1/-1;background:rgba(224,82,82,0.1);border:1px solid rgba(224,82,82,0.3);border-radius:8px;padding:8px 12px;font-size:12px;color:#FF8A8A;font-weight:600;"></div>
      ${phoneFieldHtml('f_phone_code','f_phone', d.tenantPhone, false)}
      <div class="form-field"><label>الجنسية</label><input id="f_nat" value="${escHtml(d.nationality)}" placeholder="يمني / سعودي ..."></div>
      <div class="form-field"><label>عدد المرافقين</label><input id="f_comp" type="number" min="0" value="${escHtml(d.companions)}"></div>
      <div class="form-field"><label>التأمين (ريال)</label><input id="f_dep" type="number" value="${escHtml(d.deposit)}"></div>
      <div class="form-field"><label>تاريخ البدء</label><input id="f_start" type="date" value="${d.startDate}" oninput="updateEnd()"></div>
      <div class="form-field"><label>نوع المدة</label>
        <select id="f_duration_type" oninput="toggleDurationType('f')" style="width:100%;padding:9px 12px;border:1px solid rgba(201,168,76,0.2);border-radius:8px;font-family:inherit;font-size:14px;direction:rtl;background:rgba(255,255,255,0.04);color:#F0F4F8;outline:none;">
          <option value="months">بالأشهر</option>
          <option value="days">بالأيام</option>
        </select>
      </div>
      <div class="form-field" id="f_months_div"><label>عدد الأشهر</label>
        <select id="f_months" oninput="updateEnd()">
          ${[1,2,3,6,12].map(m=>`<option value="${m}" ${d.months==m?"selected":""}>${m} ${m===1?"شهر":"أشهر"}</option>`).join("")}
        </select>
      </div>
      <div class="form-field" id="f_days_div" style="display:none"><label>عدد الأيام</label>
        <input id="f_days" type="number" min="1" max="365" value="10" oninput="updateEnd()" style="width:100%;padding:9px 12px;border:1px solid rgba(201,168,76,0.2);border-radius:8px;font-family:inherit;font-size:14px;direction:rtl;background:rgba(255,255,255,0.04);color:#F0F4F8;outline:none;">
      </div>
      <div class="form-field"><label>تاريخ الانتهاء</label><input id="f_end" value="${d.endDate}" readonly></div>
      <input type="hidden" id="f_base_price" value="${apt.price}">
      <div class="form-field"><label>الإيجار الشهري (ريال) — محسوب تلقائياً</label><input id="f_price" type="number" value="${d.price}" readonly style="background:rgba(255,255,255,0.02);color:#8FA3B1;cursor:not-allowed;">
        <div id="f_price_note" style="font-size:11px;color:#E8C96A;margin-top:5px;line-height:1.6;"></div>
      </div>
      <div class="form-field"><label>خصم يدوي (ريال — اختياري)</label><input id="f_discount" type="number" min="0" value="0" oninput="calcRenewalPrice()"></div>
      <div class="form-field"><label>عداد الكهرباء الآن (ك.و) *</label><input id="f_elec" type="number" min="0" value="${escHtml(d.elecMeterIn||'')}" placeholder="إجباري"></div>
      <div class="form-field"><label>عداد الماء الآن (وحدة) *</label><input id="f_water" type="number" min="0" value="${escHtml(d.waterMeterIn||'')}" placeholder="إجباري"></div>
    </div>
    <div class="form-field"><label>ملاحظات</label><textarea id="f_notes" placeholder="أي ملاحظات...">${escHtml(d.notes)}</textarea></div>
    <div class="form-actions">
      <button class="btn-cancel" onclick="closeModal()">إلغاء</button>
      <button class="btn-save" onclick="saveRent(${apt.id})">حفظ العقد</button>
    </div>`;
}

function addDays(dateStr, n) {
  var d = new Date(dateStr);
  d.setDate(d.getDate() + Number(n));
  return d.toISOString().slice(0,10);
}
function toggleDurationType(prefix) {
  var type = document.getElementById(prefix+'_duration_type').value;
  var mDiv = document.getElementById(prefix+'_months_div');
  var dDiv = document.getElementById(prefix+'_days_div');
  if (mDiv) mDiv.style.display = type==='days'?'none':'block';
  if (dDiv) dDiv.style.display = type==='days'?'block':'none';
  if (prefix==='f') updateEnd(); else updateNTEnd();
}
function updateEnd() {
  var s = document.getElementById('f_start')?.value;
  if (!s) return;
  var dtype = document.getElementById('f_duration_type')?.value||'months';
  if (dtype==='days') {
    var days = document.getElementById('f_days')?.value||10;
    document.getElementById('f_end').value = addDays(s, days);
  } else {
    var m = document.getElementById('f_months')?.value||1;
    document.getElementById('f_end').value = addMonths(s, m);
  }
  calcRenewalPrice();
}

// ── حساب سعر التجديد: قسمة بسيطة على 30 يوم بدون نسب إضافية (يختلف عن سياسة النزيل الجديد) ──
function calcRenewalPrice() {
  const priceField = document.getElementById('f_price');
  const baseField = document.getElementById('f_base_price');
  const noteEl = document.getElementById('f_price_note');
  if (!priceField || !baseField) return;
  const basePrice = Number(baseField.value) || 0;
  const discount = Number(document.getElementById('f_discount')?.value || 0);
  const dtype = document.getElementById('f_duration_type')?.value || 'months';
  let calcPrice, label;
  if (dtype === 'days') {
    const days = parseInt(document.getElementById('f_days')?.value) || 10;
    calcPrice = Math.round(basePrice / 30 * days);
    label = '(' + basePrice.toLocaleString() + ' ÷ 30 × ' + days + ' يوم)';
  } else {
    calcPrice = basePrice;
    label = 'السعر الشهري الأساسي';
  }
  const finalPrice = Math.max(0, calcPrice - discount);
  priceField.value = finalPrice;
  if (noteEl) {
    var txt = '💡 ' + label + ' = ' + calcPrice.toLocaleString() + ' ريال';
    if (discount > 0) txt += ' − خصم ' + discount.toLocaleString() + ' = <b style="color:#7ECFA0;">' + finalPrice.toLocaleString() + ' ريال</b>';
    noteEl.innerHTML = txt;
  }
}

function openRentModal(aptId) {
  const apt = APARTMENTS.find(a => a.id === aptId);
  openModal(`تأجير شقة ${apt.number}`, rentFormHtml(apt, null));
}

function openRenewModal(aptId) {
  const apt = APARTMENTS.find(a => a.id === aptId);
  const l = leases[aptId];
  const defaults = l ? { ...l, startDate: l.endDate, endDate: addMonths(l.endDate,1), months:1 } : null;
  openModal(`تجديد عقد شقة ${apt.number}`, rentFormHtml(apt, defaults));
  // mark as renew
  var rnSaveBtn = document.querySelector(".btn-save");
  rnSaveBtn.setAttribute("onclick", `saveRenew(${aptId})`);
  // أسعار الكهرباء والماء لتصفية العقد المنتهي — تُحفظ مع سجل النزيل
  rnSaveBtn.parentNode.insertAdjacentHTML('beforebegin', utilPriceFieldsHtml('rn', 'calcRenewUtil(' + aptId + ')'));
  ['f_elec', 'f_water'].forEach(function(id) {
    var el = document.getElementById(id);
    if (el) el.addEventListener('input', function() { calcRenewUtil(aptId); });
  });
  calcRenewalPrice();
}

// حساب مبلغ كهرباء/ماء العقد المنتهي عند التجديد (من قراءة التجديد مقابل آخر قراءة مرجعية)
function calcRenewUtil(aptId) {
  var old = leases[aptId];
  if (!old) return;
  var latest = getLeaseLatestReading(aptId);
  var elecBase  = latest ? parseFloat(latest.elec  || 0) : parseFloat(old.elecMeterIn  || 0);
  var waterBase = latest ? parseFloat(latest.water || 0) : parseFloat(old.waterMeterIn || 0);
  var eNow = document.getElementById('f_elec')?.value, wNow = document.getElementById('f_water')?.value;
  if (!eNow && !wNow) return;
  var ep = parseFloat(document.getElementById('rn_eprice')?.value) || 0;
  var wp = parseFloat(document.getElementById('rn_wprice')?.value) || 0;
  var eb = Math.max(0, Math.max(0, parseFloat(eNow || 0) - elecBase)  - 10) * ep;
  var wb = Math.max(0, Math.max(0, parseFloat(wNow || 0) - waterBase) - 2)  * wp;
  fillUtilAmounts('rn', eb, wb);
}

function collectForm() {
  return {
    tenantName:  document.getElementById("f_name").value.trim(),
    tenantId:    document.getElementById("f_id").value.trim(),
    tenantIdType: document.getElementById("f_idtype")?.value || 'بطاقة شخصية',
    tenantPhone: buildPhoneNumber(document.getElementById("f_phone_code")?.value, document.getElementById("f_phone")?.value),
    nationality: document.getElementById("f_nat").value.trim(),
    companions:  document.getElementById("f_comp").value,
    deposit:     document.getElementById("f_dep").value,
    startDate:   document.getElementById("f_start").value,
    months:      (document.getElementById("f_duration_type")?.value==="days" ? (document.getElementById("f_days")?.value+"d") : document.getElementById("f_months").value),
    endDate:     document.getElementById("f_end").value,
    price:       document.getElementById("f_price").value,
    elecMeterIn:  document.getElementById("f_elec")?.value  || '',
    waterMeterIn: document.getElementById("f_water")?.value || '',
    notes:       document.getElementById("f_notes").value,
    rentedAt:    new Date().toISOString()
  };
}

function saveRent(aptId) {
  const form = collectForm();
  if (!form.tenantName || !form.tenantId) { alert("يرجى إدخال اسم المستأجر ورقم هويته"); return; }
  if (!form.elecMeterIn || !form.waterMeterIn) { alert("يرجى إدخال قراءة عداد الكهرباء والماء — إجبارية لإصدار العقد"); return; }
  leases[aptId] = { ...form, aptId };
  saveData(); render(); closeModal();
  logActivity('تأجير شقة', 'شقة ' + aptId + ' — ' + form.tenantName);
  printContract(aptId);
}

async function saveRenew(aptId) {
  const old = leases[aptId];
  const form = collectForm();
  if (!form.tenantName || !form.tenantId) { alert("يرجى إدخال اسم المستأجر ورقم هويته"); return; }
  if (!form.elecMeterIn || !form.waterMeterIn) { alert("يرجى إدخال قراءة عداد الكهرباء والماء الحالية — إجبارية لإتمام التجديد"); return; }
  if (old) {
    var latestRn = getLeaseLatestReading(aptId);
    var elecInRn  = latestRn ? parseFloat(latestRn.elec  || 0) : parseFloat(old.elecMeterIn  || 0);
    var waterInRn = latestRn ? parseFloat(latestRn.water || 0) : parseFloat(old.waterMeterIn || 0);
    if (parseFloat(form.elecMeterIn) < elecInRn) {
      alert('⛔ خطأ: قراءة الكهرباء المدخلة (' + form.elecMeterIn + ') أقل من آخر قراءة مسجّلة (' + elecInRn + '). عداد الكهرباء لا يمكن أن يرجع للخلف — تحقق من الرقم وأعد الإدخال.');
      return;
    }
    if (parseFloat(form.waterMeterIn) < waterInRn) {
      alert('⛔ خطأ: قراءة الماء المدخلة (' + form.waterMeterIn + ') أقل من آخر قراءة مسجّلة (' + waterInRn + '). عداد الماء لا يمكن أن يرجع للخلف — تحقق من الرقم وأعد الإدخال.');
      return;
    }
    var rnPrices = readUtilPrices('rn');
    if (!rnPrices) return;
    var rnNow = new Date();
    var rnHist = { ...old, endedAt: rnNow.toISOString(), reason: "تجديد",
      elecMeterOut: form.elecMeterIn, waterMeterOut: form.waterMeterIn,
      elecPrice: rnPrices.elec, waterPrice: rnPrices.water,
      elecAmount: rnPrices.elecAmt, waterAmount: rnPrices.waterAmt,
      recordId: generateRecordId(aptId, old.startDate, old.endDate) };
    // التجديد يحمل رقم العقد الأصلي وتقييم المستأجر (النموذج لا يتضمنهما)
    var rnLease = { ...form, aptId, isRenewal: true,
      contractNum: old.contractNum, tenantRating: old.tenantRating, ratingNote: old.ratingNote };
    var rnNum = function(v) { return v != null && v !== '' ? parseFloat(v) : null; };
    var rpcOld = {
      record_id: rnHist.recordId, tenant_name: old.tenantName, tenant_id: old.tenantId || '',
      tenant_id_type: old.tenantIdType || 'بطاقة شخصية', tenant_phone: old.tenantPhone || '',
      nationality: old.nationality || '', companions: parseInt(old.companions) || 0,
      deposit: parseFloat(old.deposit) || 300, start_date: old.startDate || null, end_date: old.endDate || null,
      duration: String(old.months || '1'), price: parseFloat(old.price) || 0, reason: 'تجديد', notes: old.notes || '',
      contract_num: old.contractNum || null, elec_meter_in: old.elecMeterIn || null, water_meter_in: old.waterMeterIn || null,
      elec_meter_out: form.elecMeterIn || null, water_meter_out: form.waterMeterIn || null,
      tenant_rating: old.tenantRating || 'ok', rating_note: old.ratingNote || '',
      ended_at: rnHist.endedAt, is_renewal: !!old.isRenewal,
      elec_price: rnNum(rnPrices.elec), water_price: rnNum(rnPrices.water),
      elec_amount: rnNum(rnPrices.elecAmt), water_amount: rnNum(rnPrices.waterAmt)
    };
    var rpcNew = {
      tenant_name: form.tenantName, tenant_id: form.tenantId || '', tenant_id_type: form.tenantIdType || 'بطاقة شخصية',
      tenant_phone: form.tenantPhone || '', nationality: form.nationality || '',
      companions: parseInt(form.companions) || 0, deposit: parseFloat(form.deposit) || 300,
      start_date: form.startDate || null, end_date: form.endDate || null, duration: String(form.months || '1'),
      price: parseFloat(form.price) || 0, notes: form.notes || '', contract_num: old.contractNum || null,
      rented_at: form.rentedAt, elec_meter_in: form.elecMeterIn || null, water_meter_in: form.waterMeterIn || null,
      tenant_rating: old.tenantRating || 'ok', rating_note: old.ratingNote || '', is_renewal: true
    };
    var renewBtn = document.querySelector('.btn-save');
    if (renewBtn) { renewBtn.disabled = true; renewBtn.textContent = '⏳ جارِ الحفظ على السحابة...'; }
    try {
      // لا نبدأ والطابور فيه تعديلات قديمة
      await saveDataSync();
      await kayanFlush();
      await supaRequest('rpc/renew_lease', { method: 'POST', body: { p_apt_id: String(aptId), p_hist: rpcOld, p_lease: rpcNew } });
    } catch (e) {
      console.error('renew save error:', e);
      if (renewBtn) { renewBtn.disabled = false; renewBtn.textContent = 'حفظ العقد'; }
      alert('⛔ لم يتم التجديد ولم يُحفظ أي شيء. تحقق من الاتصال بالإنترنت ثم اضغط «حفظ العقد» مرة أخرى.');
      return;
    }
    // نجح على السحابة: حدّث نسخة الجهاز
    if (!history[aptId]) history[aptId] = [];
    history[aptId].push(rnHist);
    leases[aptId] = rnLease;
    localStorage.setItem("kayan_leases", JSON.stringify(leases));
    localStorage.setItem("kayan_history", JSON.stringify(history));
    render(); closeModal();
    logActivity('تجديد عقد', 'شقة ' + aptId + ' — ' + form.tenantName);
    printContract(aptId);
  }
}

function vacate(aptId) {
  const apt = APARTMENTS.find(a => a.id === aptId);
  const l = leases[aptId];
  if (!l) return;
  var latest = getLeaseLatestReading(aptId);
  var elecIn  = latest ? parseFloat(latest.elec  || 0) : parseFloat(l.elecMeterIn  || 0);
  var waterIn = latest ? parseFloat(latest.water || 0) : parseFloat(l.waterMeterIn || 0);
  var baselineNote = latest
    ? '<div style="font-size:11px;color:#8FA3B1;margin-top:4px;">* محسوبة من آخر قراءة شهرية مسجّلة (' + MONTHS_AR[latest.month-1] + ' ' + latest.year + ') لتجنّب الفوترة المضاعفة</div>'
    : '';
  openModal('إخلاء شقة ' + apt.number,
    '<div style="direction:rtl">'
    + '<div style="background:rgba(224,82,82,0.08);border:1px solid rgba(224,82,82,0.25);border-radius:10px;padding:12px 14px;margin-bottom:16px;font-size:13px;color:#FF8A8A;font-weight:600;">⚠️ سيتم نقل بيانات ' + escHtml(l.tenantName) + ' إلى السجل</div>'
    + '<div style="padding:14px;background:rgba(232,160,32,0.07);border:1px solid rgba(232,160,32,0.25);border-radius:10px;margin-bottom:14px;">'
    + '<div style="font-weight:800;color:#E8C96A;margin-bottom:10px;font-size:13px;">⚡ قراءة العداد عند الخروج</div>'
    + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">'
    + '<div><label style="display:block;font-size:12px;font-weight:700;color:#8FA3B1;margin-bottom:5px;">القراءة المرجعية - كهرباء</label><div style="padding:8px 12px;border:1px solid rgba(255,255,255,0.08);border-radius:8px;color:#8FA3B1;">' + (elecIn||'—') + ' ك.و</div></div>'
    + '<div><label style="display:block;font-size:12px;font-weight:700;color:#8FA3B1;margin-bottom:5px;">كهرباء عند الخروج (ك.و)</label><input id="vc_elec" type="number" min="0" placeholder="القراءة الحالية" oninput="calcVacateCost(' + aptId + ')" style="width:100%;padding:8px 12px;border:1px solid rgba(201,168,76,0.3);border-radius:8px;font-family:inherit;font-size:14px;background:rgba(255,255,255,0.04);color:#F0F4F8;outline:none;text-align:right;"></div>'
    + '<div><label style="display:block;font-size:12px;font-weight:700;color:#8FA3B1;margin-bottom:5px;">القراءة المرجعية - ماء</label><div style="padding:8px 12px;border:1px solid rgba(255,255,255,0.08);border-radius:8px;color:#8FA3B1;">' + (waterIn||'—') + ' وحدة</div></div>'
    + '<div><label style="display:block;font-size:12px;font-weight:700;color:#8FA3B1;margin-bottom:5px;">ماء عند الخروج (وحدة)</label><input id="vc_water" type="number" min="0" placeholder="القراءة الحالية" oninput="calcVacateCost(' + aptId + ')" style="width:100%;padding:8px 12px;border:1px solid rgba(201,168,76,0.3);border-radius:8px;font-family:inherit;font-size:14px;background:rgba(255,255,255,0.04);color:#F0F4F8;outline:none;text-align:right;"></div>'
    + '</div>'
    + baselineNote
    + utilPriceFieldsHtml('vc', 'calcVacateCost(' + aptId + ')')
    + '<div id="vacateCostBox" style="display:none;margin-top:12px;padding:12px;background:rgba(61,170,112,0.1);border:1px solid rgba(61,170,112,0.25);border-radius:8px;font-size:13px;"></div>'
    + '</div>'
    + '<div style="display:flex;gap:10px;justify-content:flex-end;">'
    + '<button onclick="closeModal()" class="btn-cancel">إلغاء</button>'
    + '<button onclick="confirmVacate(' + aptId + ')" style="padding:10px 24px;border-radius:9px;border:none;background:linear-gradient(135deg,#E05252,#FF7070);color:#fff;cursor:pointer;font-weight:800;font-family:inherit;font-size:14px;">تأكيد الإخلاء</button>'
    + '</div></div>'
  );
}

function calcVacateCost(aptId) {
  var l = leases[aptId];
  if (!l) return;
  var latest = getLeaseLatestReading(aptId);
  var elecIn    = latest ? parseFloat(latest.elec  || 0) : parseFloat(l.elecMeterIn  || 0);
  var waterIn   = latest ? parseFloat(latest.water || 0) : parseFloat(l.waterMeterIn || 0);
  var elecOut   = parseFloat(document.getElementById('vc_elec')?.value  || 0);
  var waterOut  = parseFloat(document.getElementById('vc_water')?.value || 0);
  var elecPrice  = parseFloat(document.getElementById('vc_eprice')?.value) || getDefaultUtilPrices().elec;
  var waterPrice = parseFloat(document.getElementById('vc_wprice')?.value) || getDefaultUtilPrices().water;
  var FREE_ELEC  = 10;
  var FREE_WATER = 2;
  var box = document.getElementById('vacateCostBox');
  if (!box) return;
  if (!elecOut && !waterOut) { box.style.display='none'; return; }
  var elecDiff  = Math.max(0, elecOut  - elecIn);
  var waterDiff = Math.max(0, waterOut - waterIn);
  var elecBill  = Math.max(0, elecDiff  - FREE_ELEC)  * elecPrice;
  var waterBill = Math.max(0, waterDiff - FREE_WATER) * waterPrice;
  var total = elecBill + waterBill;
  fillUtilAmounts('vc', elecBill, waterBill);
  box.style.display = 'block';
  box.innerHTML =
    '<div style="font-weight:800;color:#7ECFA0;margin-bottom:8px;">💡 حساب الاستهلاك (بالريال اليمني)</div>'
    + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:12px;margin-bottom:8px;">'
    + '<div style="color:#8FA3B1;">استهلاك كهرباء:</div><div style="color:#F0F4F8;font-weight:700;">' + elecDiff + ' ك.و (مجاني: ' + FREE_ELEC + ')</div>'
    + '<div style="color:#8FA3B1;">مبلغ الكهرباء:</div><div style="color:#E8C96A;font-weight:700;">' + elecBill.toLocaleString() + ' ﷼ي</div>'
    + '<div style="color:#8FA3B1;">استهلاك ماء:</div><div style="color:#F0F4F8;font-weight:700;">' + waterDiff + ' وحدة (مجاني: ' + FREE_WATER + ')</div>'
    + '<div style="color:#8FA3B1;">مبلغ الماء:</div><div style="color:#E8C96A;font-weight:700;">' + waterBill.toLocaleString() + ' ﷼ي</div>'
    + '</div>'
    + '<div style="font-size:15px;font-weight:800;color:#7ECFA0;border-top:1px solid rgba(61,170,112,0.3);padding-top:8px;">الإجمالي: ' + total.toLocaleString() + ' ريال يمني</div>';
}

async function confirmVacate(aptId) {
  var old = leases[aptId];
  if (!old) { closeModal(); return; }

  // إعادة حساب السعر تلقائياً لو الإخلاء صار قبل اكتمال مدة العقد المخطط لها (نسيان شائع عند الموظف)
  var apt = APARTMENTS.find(function(a){ return a.id === aptId; });
  var vacateDate = new Date();
  var startD = new Date(old.startDate);
  var plannedEnd = new Date(old.endDate);
  var actualDays = Math.round((vacateDate - startD) / 86400000);
  var finalPrice = Number(old.price);
  var priceNote = '';
  if (vacateDate < plannedEnd && actualDays > 0 && actualDays < 30) {
    var basePrice = apt ? apt.price : old.price;
    var recalced = Math.round(basePrice / 30 * actualDays);
    if (recalced !== finalPrice) {
      finalPrice = recalced;
      priceNote = '\n\n⚠️ إخلاء مبكر قبل اكتمال المدة (' + actualDays + ' يوم فعلي بدل الشهر الكامل) — تم تصحيح الإيجار تلقائياً من ' + Number(old.price).toLocaleString() + ' إلى ' + finalPrice.toLocaleString() + ' ريال حسب السياسة السعرية.';
    }
  }

  if (!confirm('هل تريد فعلاً إخلاء شقة ' + aptId + ' من النزيل "' + (old.tenantName||'') + '"؟' + priceNote)) return;
  var elecOut  = document.getElementById('vc_elec')?.value  || '';
  var waterOut = document.getElementById('vc_water')?.value || '';
  var latestVc = getLeaseLatestReading(aptId);
  var elecInVc  = latestVc ? parseFloat(latestVc.elec  || 0) : parseFloat(old.elecMeterIn  || 0);
  var waterInVc = latestVc ? parseFloat(latestVc.water || 0) : parseFloat(old.waterMeterIn || 0);
  if (elecOut !== '' && parseFloat(elecOut) < elecInVc) {
    alert('⛔ خطأ: قراءة الكهرباء عند الخروج (' + elecOut + ') أقل من القراءة المرجعية (' + elecInVc + '). عداد الكهرباء لا يمكن أن يرجع للخلف — تحقق من الرقم وأعد الإدخال.');
    return;
  }
  if (waterOut !== '' && parseFloat(waterOut) < waterInVc) {
    alert('⛔ خطأ: قراءة الماء عند الخروج (' + waterOut + ') أقل من القراءة المرجعية (' + waterInVc + '). عداد الماء لا يمكن أن يرجع للخلف — تحقق من الرقم وأعد الإدخال.');
    return;
  }
  var vcPrices = readUtilPrices('vc');
  if (!vcPrices) return;
  var confirmBtn = document.querySelector('[onclick="confirmVacate(' + aptId + ')"]');
  if (confirmBtn) { confirmBtn.disabled = true; confirmBtn.textContent = '⏳ جارِ الحفظ على السحابة...'; }

  // الإخلاء عملية واحدة على السحابة: السجل + حذف العقد + قراءة العداد، تنجح كلها أو لا يُحفظ شيء
  var vNow = new Date();
  var histEntry = { ...old,
    price: finalPrice,
    endedAt: vNow.toISOString(), reason: 'إخلاء',
    elecMeterOut: elecOut,
    waterMeterOut: waterOut,
    elecPrice: vcPrices.elec, waterPrice: vcPrices.water,
    elecAmount: vcPrices.elecAmt, waterAmount: vcPrices.waterAmt,
    recordId: generateRecordId(aptId, old.startDate, old.endDate)
  };
  var numOrNull = function(v) { return v != null && v !== '' ? parseFloat(v) : null; };
  var rpcHist = {
    record_id: histEntry.recordId, tenant_name: old.tenantName, tenant_id: old.tenantId || '',
    tenant_id_type: old.tenantIdType || 'بطاقة شخصية', tenant_phone: old.tenantPhone || '',
    nationality: old.nationality || '', companions: parseInt(old.companions) || 0,
    deposit: parseFloat(old.deposit) || 300, start_date: old.startDate || null, end_date: old.endDate || null,
    duration: String(old.months || '1'), price: parseFloat(finalPrice) || 0, reason: 'إخلاء', notes: old.notes || '',
    contract_num: old.contractNum || null, elec_meter_in: old.elecMeterIn || null, water_meter_in: old.waterMeterIn || null,
    elec_meter_out: elecOut || null, water_meter_out: waterOut || null,
    tenant_rating: old.tenantRating || 'ok', rating_note: old.ratingNote || '',
    ended_at: histEntry.endedAt, is_renewal: !!old.isRenewal,
    elec_price: numOrNull(vcPrices.elec), water_price: numOrNull(vcPrices.water),
    elec_amount: numOrNull(vcPrices.elecAmt), water_amount: numOrNull(vcPrices.waterAmt)
  };
  var rpcMeter = (elecOut || waterOut) ? {
    year: vNow.getFullYear(), month: vNow.getMonth() + 1,
    elec: numOrNull(elecOut), water: numOrNull(waterOut), recorded_at: vNow.toISOString()
  } : null;

  try {
    // لا نبدأ والطابور فيه تعديلات قديمة: قد تعيد العقد بعد حذفه
    await saveDataSync();
    await kayanFlush();
    await supaRequest('rpc/vacate_lease', { method: 'POST', body: { p_apt_id: String(aptId), p_hist: rpcHist, p_meter: rpcMeter } });
  } catch (e) {
    console.error('vacate save error:', e);
    if (confirmBtn) { confirmBtn.disabled = false; confirmBtn.textContent = 'تأكيد الإخلاء'; }
    alert('⛔ لم يتم الإخلاء ولم يُحفظ أي شيء. تحقق من الاتصال بالإنترنت ثم اضغط «تأكيد الإخلاء» مرة أخرى.');
    return;
  }
  // نجح على السحابة: حدّث نسخة الجهاز
  if (!history[aptId]) history[aptId] = [];
  history[aptId].push(histEntry);
  delete leases[aptId];
  localStorage.setItem("kayan_leases", JSON.stringify(leases));
  localStorage.setItem("kayan_history", JSON.stringify(history));
  if (elecOut || waterOut) {
    meterReadings[meterKey(aptId, vNow.getFullYear(), vNow.getMonth()+1)] = { elec: elecOut, water: waterOut, recordedAt: vNow.toISOString() };
    localStorage.setItem('kayan_meters', JSON.stringify(meterReadings));
  }
  logActivity('إخلاء شقة', 'شقة ' + aptId + ' — ' + (old.tenantName||'') + (priceNote ? ' (تصحيح سعر تلقائي)' : ''));
  render(); closeModal();
}


// ── قراءة العداد الشهرية للنزلاء الحاليين ──
function openMeterModal(aptId, year, month) {
  var apt = APARTMENTS.find(a => a.id === aptId);
  var l = leases[aptId];
  if (!l) return;
  var now = new Date();
  var y = year || now.getFullYear(), m = month || (now.getMonth() + 1);
  var baseline = getMeterBaseline(aptId, y, m);
  var existing = getMeterReading(aptId, y, m);
  var yearOptions = '', curY = now.getFullYear();
  for (var yy = curY; yy >= curY - 2; yy--) yearOptions += '<option value="' + yy + '"' + (yy===y?' selected':'') + '>' + yy + '</option>';
  var monthOptions = MONTHS_AR.map(function(name, idx){ var mm=idx+1; return '<option value="' + mm + '"' + (mm===m?' selected':'') + '>' + name + '</option>'; }).join('');
  openModal('⚡ قراءة عداد - شقة ' + apt.number,
    '<div style="direction:rtl">'
    + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px;">'
    + '<div class="form-field"><label>الشهر</label><select id="mr_month" onchange="switchMeterMonth(' + aptId + ')">' + monthOptions + '</select></div>'
    + '<div class="form-field"><label>السنة</label><select id="mr_year" onchange="switchMeterMonth(' + aptId + ')">' + yearOptions + '</select></div>'
    + '</div>'
    + '<div class="apt-info-bar" id="mr_baseline_bar">القراءة المرجعية (السابقة): كهرباء ' + (baseline.elec||0) + ' ك.و — ماء ' + (baseline.water||0) + ' وحدة</div>'
    + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px;">'
    + '<div class="form-field"><label>قراءة الكهرباء (ك.و)</label><input id="mr_elec" type="number" min="0" value="' + (existing ? existing.elec : '') + '" oninput="calcMeterReadingCost(' + aptId + ')" placeholder="مثال: 12650"></div>'
    + '<div class="form-field"><label>قراءة الماء (وحدة)</label><input id="mr_water" type="number" min="0" value="' + (existing ? existing.water : '') + '" oninput="calcMeterReadingCost(' + aptId + ')" placeholder="مثال: 55"></div>'
    + '</div>'
    + '<div id="meterCostBox" style="display:none;margin-top:4px;padding:12px;background:rgba(61,170,112,0.1);border:1px solid rgba(61,170,112,0.25);border-radius:8px;font-size:13px;"></div>'
    + '</div>'
    + '<div style="display:flex;gap:10px;justify-content:flex-end;margin-top:14px;">'
    + '<button onclick="closeModal()" class="btn-cancel">إلغاء</button>'
    + '<button id="mr_save_btn" onclick="saveMeterReadingFromModal(' + aptId + ')" style="padding:10px 24px;border-radius:9px;border:none;background:linear-gradient(135deg,#C9A84C,#E8C96A);color:#0D1B2A;cursor:pointer;font-weight:800;font-family:inherit;font-size:14px;">حفظ القراءة</button>'
    + '</div>'
  );
  if (existing) setTimeout(function(){ calcMeterReadingCost(aptId); }, 50);
}
function switchMeterMonth(aptId) {
  var y = parseInt(document.getElementById('mr_year').value);
  var m = parseInt(document.getElementById('mr_month').value);
  var baseline = getMeterBaseline(aptId, y, m);
  var existing = getMeterReading(aptId, y, m);
  document.getElementById('mr_baseline_bar').innerHTML = 'القراءة المرجعية (السابقة): كهرباء ' + (baseline.elec||0) + ' ك.و — ماء ' + (baseline.water||0) + ' وحدة';
  document.getElementById('mr_elec').value = existing ? existing.elec : '';
  document.getElementById('mr_water').value = existing ? existing.water : '';
  calcMeterReadingCost(aptId);
}

function calcMeterReadingCost(aptId) {
  var yEl = document.getElementById('mr_year'), mEl = document.getElementById('mr_month');
  var now = new Date();
  var y = yEl ? parseInt(yEl.value) : now.getFullYear();
  var m = mEl ? parseInt(mEl.value) : (now.getMonth() + 1);
  var baseline = getMeterBaseline(aptId, y, m);
  var elecNow  = parseFloat(document.getElementById('mr_elec')?.value  || 0);
  var waterNow = parseFloat(document.getElementById('mr_water')?.value || 0);
  var elecPrice  = parseFloat(localStorage.getItem('kayan_elec_price')  || 1000);
  var waterPrice = parseFloat(localStorage.getItem('kayan_water_price') || 15000);
  var FREE_ELEC = 10, FREE_WATER = 2;
  var box = document.getElementById('meterCostBox');
  if (!box) return;
  if (!elecNow && !waterNow) { box.style.display = 'none'; return; }
  var elecDiff  = Math.max(0, elecNow  - baseline.elec);
  var waterDiff = Math.max(0, waterNow - baseline.water);
  var elecBill  = Math.max(0, elecDiff  - FREE_ELEC)  * elecPrice;
  var waterBill = Math.max(0, waterDiff - FREE_WATER) * waterPrice;
  var total = elecBill + waterBill;
  box.style.display = 'block';
  box.innerHTML =
    '<div style="font-weight:800;color:#7ECFA0;margin-bottom:8px;">💡 استهلاك شهر ' + MONTHS_AR[m-1] + ' ' + y + ' (بالريال اليمني)</div>'
    + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:12px;margin-bottom:8px;">'
    + '<div style="color:#8FA3B1;">استهلاك كهرباء:</div><div style="color:#F0F4F8;font-weight:700;">' + elecDiff + ' ك.و (مجاني: ' + FREE_ELEC + ')</div>'
    + '<div style="color:#8FA3B1;">مبلغ الكهرباء:</div><div style="color:#E8C96A;font-weight:700;">' + elecBill.toLocaleString() + ' ﷼ي</div>'
    + '<div style="color:#8FA3B1;">استهلاك ماء:</div><div style="color:#F0F4F8;font-weight:700;">' + waterDiff + ' وحدة (مجاني: ' + FREE_WATER + ')</div>'
    + '<div style="color:#8FA3B1;">مبلغ الماء:</div><div style="color:#E8C96A;font-weight:700;">' + waterBill.toLocaleString() + ' ﷼ي</div>'
    + '</div>'
    + '<div style="font-size:15px;font-weight:800;color:#7ECFA0;border-top:1px solid rgba(61,170,112,0.3);padding-top:8px;">الإجمالي: ' + total.toLocaleString() + ' ريال يمني</div>';
}

async function saveMeterReadingFromModal(aptId) {
  var year = parseInt(document.getElementById('mr_year').value);
  var month = parseInt(document.getElementById('mr_month').value);
  var elec  = parseFloat(document.getElementById('mr_elec')?.value  || 0);
  var water = parseFloat(document.getElementById('mr_water')?.value || 0);
  var baseline = getMeterBaseline(aptId, year, month);
  if (elec && elec < baseline.elec) {
    alert('⛔ خطأ: قراءة الكهرباء المدخلة (' + elec + ') أقل من القراءة المرجعية للشهر السابق (' + baseline.elec + '). عداد الكهرباء لا يمكن أن يرجع للخلف — تحقق من الرقم أو صحّح قراءة الشهر السابق أولاً.');
    return;
  }
  if (water && water < baseline.water) {
    alert('⛔ خطأ: قراءة الماء المدخلة (' + water + ') أقل من القراءة المرجعية للشهر السابق (' + baseline.water + '). عداد الماء لا يمكن أن يرجع للخلف — تحقق من الرقم أو صحّح قراءة الشهر السابق أولاً.');
    return;
  }
  var mrBtn = document.getElementById('mr_save_btn');
  if (mrBtn) { mrBtn.disabled = true; mrBtn.textContent = '⏳ جارِ الحفظ على السحابة...'; }
  try {
    await saveMeterReading(aptId, year, month, elec, water);
    logActivity('قراءة عداد شهرية', 'شقة ' + aptId + ' — كهرباء: ' + elec + ' ك.و، ماء: ' + water + ' وحدة (' + MONTHS_AR[month-1] + ' ' + year + ')');
    closeModal();
    render();
    if (document.getElementById('tab-reports') && document.getElementById('tab-reports').style.display !== 'none') {
      renderReport();
    }
  } catch (e) {
    console.error('meter reading save error:', e);
    if (mrBtn) { mrBtn.disabled = false; mrBtn.textContent = 'حفظ القراءة'; }
    alert('⚠️ تعذّر حفظ القراءة على السحابة (مشكلة اتصال). لا تقفل الشاشة، واضغط الزر مرة ثانية بعد التأكد من الإنترنت.');
  }
}


// ── سجل شقة ──

// ── تعديل بيانات النزيل ──
function openEditModal(aptId) {
  const apt = APARTMENTS.find(a => a.id === aptId);
  const l   = leases[aptId];
  if (!apt || !l) return;

  openModal('✏️ تعديل بيانات شقة ' + apt.number, '<div style="direction:rtl">'
    + '<div style="background:rgba(201,168,76,0.08);border:1px solid rgba(201,168,76,0.2);border-radius:10px;padding:10px 14px;margin-bottom:16px;font-size:13px;color:var(--gold2);font-weight:600;">تعديل أي بيانات ثم اضغط حفظ</div>'
    + '<div class="form-grid">'
    + '<div class="form-field"><label>اسم النزيل *</label><input id="ed_name" value="'+escHtml(l.tenantName)+'"></div>'
    + idFieldHtml('ed_idtype','ed_id', l.tenantIdType, l.tenantId, null, false)
    + phoneFieldHtml('ed_phone_code','ed_phone', l.tenantPhone, false)
    + '<div class="form-field"><label>الجنسية</label><input id="ed_nat" value="'+escHtml((l.nationality||''))+'"></div>'
    + '<div class="form-field"><label>عدد المرافقين</label><input id="ed_comp" type="number" min="0" value="'+escHtml((l.companions||0))+'"></div>'
    + '<div class="form-field"><label>التأمين (ريال)</label><input id="ed_dep" type="number" value="'+escHtml((l.deposit||300))+'"></div>'
    + '<div class="form-field"><label>تاريخ البدء</label><input id="ed_start" type="date" value="'+(l.startDate||'')+'"></div>'
    + '<div class="form-field"><label>تاريخ الانتهاء</label><input id="ed_end" type="date" value="'+(l.endDate||'')+'"></div>'
    + '<div class="form-field"><label>الإيجار الشهري (ريال)</label><input id="ed_price" type="number" value="'+(l.price||'')+'"></div>'
    + '</div>'
    + '<div class="form-field"><label>ملاحظات</label><textarea id="ed_notes" style="width:100%;padding:9px 12px;border:1px solid rgba(201,168,76,0.2);border-radius:8px;font-family:inherit;font-size:14px;direction:rtl;background:rgba(255,255,255,0.04);color:#F0F4F8;outline:none;min-height:60px;resize:vertical;">'+escHtml((l.notes||''))+'</textarea></div>'
    + '<div style="padding:14px;background:rgba(224,82,82,0.06);border:1px solid rgba(224,82,82,0.2);border-radius:10px;margin-bottom:14px;">'
    + '<div style="font-weight:800;color:#FF8A8A;margin-bottom:10px;font-size:13px;">⭐ تقييم النزيل</div>'
    + '<div class="form-grid">'
    + '<div class="form-field"><label>التقييم</label><select id="ed_rating">'
    +   '<option value="ok"'+((l.tenantRating||'ok')==='ok'?' selected':'')+'>✅ مقبول</option>'
    +   '<option value="bad"'+(l.tenantRating==='bad'?' selected':'')+'>⚠️ غير مقبول</option>'
    + '</select></div>'
    + '<div class="form-field"><label>سبب التقييم (إن وُجد)</label><input id="ed_ratingNote" value="'+escHtml((l.ratingNote||''))+'" placeholder="مثال: تأخر في السداد، أضرار بالشقة..."></div>'
    + '</div></div>'
    + '<div style="padding:14px;background:rgba(232,160,32,0.07);border:1px solid rgba(232,160,32,0.25);border-radius:10px;margin-bottom:14px;">'
    + '<div style="font-weight:800;color:#E8C96A;margin-bottom:10px;font-size:13px;">⚡ قراءة العداد عند الدخول</div>'
    + '<div class="form-grid">'
    + '<div class="form-field"><label>عداد الكهرباء (ك.و)</label><input id="ed_elec" type="number" min="0" placeholder="مثال: 12540" value="'+escHtml((l.elecMeterIn||''))+'"></div>'
    + '<div class="form-field"><label>عداد الماء (وحدة)</label><input id="ed_water" type="number" min="0" placeholder="مثال: 50" value="'+escHtml((l.waterMeterIn||''))+'"></div>'
    + '</div></div>'
    + '<div style="display:flex;gap:10px;justify-content:flex-end;">'
    + '<button onclick="closeModal()" class="btn-cancel">إلغاء</button>'
    + '<button onclick="saveEdit('+aptId+')" style="padding:10px 24px;border-radius:9px;border:none;background:linear-gradient(135deg,#C9A84C,#E8C96A);color:#0D1B2A;cursor:pointer;font-weight:800;font-family:inherit;font-size:14px;">💾 حفظ التعديلات</button>'
    + '</div></div>'
  );
}

function saveEdit(aptId) {
  var l = leases[aptId];
  if (!l) return;
  var name = document.getElementById('ed_name')?.value.trim();
  var id   = document.getElementById('ed_id')?.value.trim();
  if (!name || !id) { alert('يرجى إدخال اسم النزيل ورقم هويته'); return; }
  var startVal = document.getElementById('ed_start')?.value || l.startDate;
  var endVal   = document.getElementById('ed_end')?.value   || l.endDate;
  if (startVal && endVal && new Date(endVal) < new Date(startVal)) {
    alert('⛔ خطأ: تاريخ الانتهاء أقدم من تاريخ البدء — تحقق من التاريخين.');
    return;
  }
  var priceVal = document.getElementById('ed_price')?.value;
  if (priceVal !== '' && priceVal !== null && parseFloat(priceVal) < 0) {
    alert('⛔ خطأ: الإيجار الشهري لا يمكن أن يكون رقماً سالباً.');
    return;
  }
  leases[aptId] = {
    ...l,
    tenantName:   name,
    tenantId:     id,
    tenantIdType: document.getElementById('ed_idtype')?.value || 'بطاقة شخصية',
    tenantPhone:  buildPhoneNumber(document.getElementById('ed_phone_code')?.value, document.getElementById('ed_phone')?.value),
    nationality:  document.getElementById('ed_nat')?.value.trim()    || '',
    companions:   document.getElementById('ed_comp')?.value          || 0,
    deposit:      document.getElementById('ed_dep')?.value           || 300,
    startDate:    startVal,
    endDate:      endVal,
    price:        document.getElementById('ed_price')?.value         || l.price,
    notes:        document.getElementById('ed_notes')?.value         || '',
    elecMeterIn:  document.getElementById('ed_elec')?.value          || '',
    waterMeterIn: document.getElementById('ed_water')?.value         || '',
    tenantRating: document.getElementById('ed_rating')?.value        || 'ok',
    ratingNote:   document.getElementById('ed_ratingNote')?.value.trim() || ''
  };
  saveData();
  logActivity('تعديل بيانات نزيل', 'شقة ' + aptId + ' — ' + name);
  render();
  closeModal();
}

function openAptHistory(aptId) {
  const apt = APARTMENTS.find(a => a.id === aptId);
  const l = leases[aptId];
  const hist = (history[aptId] || []).slice().reverse();
  let html = "";
  if (l) {
    html += `<div class="current-tenant-box">
      <div class="current-tenant-title">● المستأجر الحالي</div>
      ${[["الاسم",l.tenantName],["نوع الهوية",l.tenantIdType||"بطاقة شخصية"],["رقم الهوية",l.tenantId],["الجوال",l.tenantPhone||"—"],
         ["من",formatDate(l.startDate)],["حتى",formatDate(l.endDate)],
         ["الإيجار",Number(l.price).toLocaleString()+" ريال"],["التأمين",Number(l.deposit).toLocaleString()+" ريال"],
         ["الجنسية",l.nationality||"—"],["المرافقون",l.companions||"0"],["ملاحظات",l.notes||"—"]]
        .map(([k,v])=>`<div class="info-row"><span style="font-weight:600">${escHtml(v)}</span><span style="color:#8FA3B1">${k}</span></div>`).join("")}
    </div>`;
  }
  html += `<div style="font-weight:700;color:#E8C96A;margin-bottom:8px">السجل السابق</div>`;
  if (!hist.length) html += `<div class="empty">لا يوجد سجل سابق</div>`;
  else hist.forEach(h => {
    html += `<div class="past-record">
      <div class="past-record-header" style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
        <div style="display:flex;align-items:center;gap:8px;">
          <span class="badge ${h.reason==="إخلاء"?"badge-red":h.reason==="نقل لشقة أخرى"?"badge-blue":"badge-green"}">${escHtml(h.reason)}</span>
          <span style="font-weight:600">${escHtml(h.tenantName)}</span>
        </div>
        <button onclick="openEditHistoryModal(${aptId},'${h.recordId}')" style="padding:4px 12px;border-radius:7px;border:1px solid rgba(201,168,76,0.35);background:rgba(201,168,76,0.1);color:var(--gold2);cursor:pointer;font-size:11px;font-family:inherit;white-space:nowrap;">✏️ تعديل</button>
        ${h.reason==='إخلاء' ? `<button onclick="undoVacate(${aptId},'${h.startDate}')" style="padding:4px 12px;border-radius:7px;border:1px solid rgba(232,160,32,0.35);background:rgba(232,160,32,0.1);color:#E8C96A;cursor:pointer;font-size:11px;font-family:inherit;white-space:nowrap;">↩️ تراجع</button>` : ''}
      </div>
      <div style="color:#8FA3B1">${formatDate(h.startDate)} ← ${formatDate(h.endDate)}</div>
      ${(h.elecMeterIn||h.elecMeterOut) ? `<div style="color:#8FA3B1;font-size:11.5px;margin-top:3px;">⚡ الكهرباء: ${escHtml(h.elecMeterIn||'—')} → ${escHtml(h.elecMeterOut||'—')}</div>` : ''}
      ${(h.waterMeterIn||h.waterMeterOut) ? `<div style="color:#8FA3B1;font-size:11.5px;">💧 الماء: ${escHtml(h.waterMeterIn||'—')} → ${escHtml(h.waterMeterOut||'—')}</div>` : ''}
    </div>`;
  });
  openModal(`سجل شقة ${apt.number}`, html);
}

// ── تعديل سجل تاريخي (بدل الحاجة لأوامر SQL يدوية عند أي خطأ إدخال) ──
function openEditHistoryModal(aptId, recordId) {
  const h = (history[aptId] || []).find(x => x.recordId === recordId);
  if (!h) { alert('السجل غير موجود'); return; }
  const fld = (label, id, val, type) => `<div style="margin-bottom:10px;">
    <label style="display:block;font-size:12px;font-weight:700;color:#8FA3B1;margin-bottom:5px;">${label}</label>
    <input id="${id}" type="${type||'text'}" value="${escHtml(val)}" style="width:100%;padding:9px 12px;border:1px solid rgba(201,168,76,0.3);border-radius:8px;font-family:inherit;font-size:14px;background:rgba(255,255,255,0.04);color:#F0F4F8;outline:none;">
  </div>`;
  const html = `<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
      ${fld('اسم النزيل','eh_name',h.tenantName)}
      ${fld('رقم الجوال','eh_phone',h.tenantPhone)}
      ${fld('رقم الهوية','eh_id',h.tenantId)}
      ${fld('الجنسية','eh_nat',h.nationality)}
      ${fld('تاريخ البداية','eh_start',h.startDate,'date')}
      ${fld('تاريخ النهاية','eh_end',h.endDate,'date')}
      ${fld('الإيجار الشهري','eh_price',h.price,'number')}
      ${fld('التأمين','eh_deposit',h.deposit,'number')}
      ${fld('كهرباء عند الدخول','eh_elec_in',h.elecMeterIn,'number')}
      ${fld('كهرباء عند الخروج','eh_elec_out',h.elecMeterOut,'number')}
      ${fld('ماء عند الدخول','eh_water_in',h.waterMeterIn,'number')}
      ${fld('ماء عند الخروج','eh_water_out',h.waterMeterOut,'number')}
      ${fld('سعر الكيلو واط (ريال)','eh_eprice',h.elecPrice,'number')}
      ${fld('سعر وحدة الماء (ريال)','eh_wprice',h.waterPrice,'number')}
      ${fld('مبلغ الكهرباء النهائي (ريال)','eh_eamt',h.elecAmount,'number')}
      ${fld('مبلغ الماء النهائي (ريال)','eh_wamt',h.waterAmount,'number')}
    </div>
    <div style="font-size:11px;color:#8FA3B1;margin:-4px 0 10px;">* إذا تُركت الأسعار فارغة يُستخدم السعر العام الحالي، وإذا تُرك المبلغ النهائي فارغاً يُحسب من السعر والقراءات.</div>
    <div style="margin-bottom:10px;">
      <label style="display:block;font-size:12px;font-weight:700;color:#8FA3B1;margin-bottom:5px;">ملاحظات</label>
      <textarea id="eh_notes" rows="2" style="width:100%;padding:9px 12px;border:1px solid rgba(201,168,76,0.3);border-radius:8px;font-family:inherit;font-size:13px;background:rgba(255,255,255,0.04);color:#F0F4F8;outline:none;">${escHtml(h.notes||'')}</textarea>
    </div>
    <button onclick="saveEditHistoryRecord(${aptId},'${recordId}')" style="width:100%;padding:11px;border-radius:9px;border:none;background:linear-gradient(135deg,#C9A84C,#E8C96A);color:#0D1B2A;cursor:pointer;font-family:inherit;font-size:14px;font-weight:800;">💾 حفظ التعديل</button>`;
  openModal('تعديل سجل: ' + h.tenantName, html);
}

async function saveEditHistoryRecord(aptId, recordId) {
  const arr = history[aptId] || [];
  const idx = arr.findIndex(x => x.recordId === recordId);
  if (idx === -1) { alert('السجل غير موجود'); return; }
  const g = id => document.getElementById(id)?.value ?? '';
  var elecIn = parseFloat(g('eh_elec_in')||0), elecOut = parseFloat(g('eh_elec_out')||0);
  var waterIn = parseFloat(g('eh_water_in')||0), waterOut = parseFloat(g('eh_water_out')||0);
  if (g('eh_elec_out') !== '' && g('eh_elec_in') !== '' && elecOut < elecIn) {
    alert('⛔ خطأ: قراءة "كهرباء عند الخروج" (' + elecOut + ') أقل من "كهرباء عند الدخول" (' + elecIn + '). عداد الكهرباء لا يمكن أن يرجع للخلف — تحقق من الرقمين.');
    return;
  }
  if (g('eh_water_out') !== '' && g('eh_water_in') !== '' && waterOut < waterIn) {
    alert('⛔ خطأ: قراءة "ماء عند الخروج" (' + waterOut + ') أقل من "ماء عند الدخول" (' + waterIn + '). عداد الماء لا يمكن أن يرجع للخلف — تحقق من الرقمين.');
    return;
  }
  if (g('eh_end') && g('eh_start') && new Date(g('eh_end')) < new Date(g('eh_start'))) {
    alert('⛔ خطأ: تاريخ النهاية أقدم من تاريخ البداية — تحقق من التاريخين.');
    return;
  }
  arr[idx] = {
    ...arr[idx],
    tenantName: g('eh_name'),
    tenantPhone: g('eh_phone'),
    tenantId: g('eh_id'),
    nationality: g('eh_nat'),
    startDate: g('eh_start'),
    endDate: g('eh_end'),
    price: parseFloat(g('eh_price')) || 0,
    deposit: parseFloat(g('eh_deposit')) || 0,
    elecMeterIn: g('eh_elec_in'),
    elecMeterOut: g('eh_elec_out'),
    waterMeterIn: g('eh_water_in'),
    waterMeterOut: g('eh_water_out'),
    elecPrice:  g('eh_eprice')  !== '' ? parseFloat(g('eh_eprice'))  : null,
    waterPrice: g('eh_wprice') !== '' ? parseFloat(g('eh_wprice')) : null,
    elecAmount:  g('eh_eamt') !== '' ? parseFloat(g('eh_eamt')) : null,
    waterAmount: g('eh_wamt') !== '' ? parseFloat(g('eh_wamt')) : null,
    notes: g('eh_notes')
  };
  saveData();
  logActivity('تعديل سجل تاريخي', 'شقة ' + aptId + ' — ' + arr[idx].tenantName);
  closeModal();
  render();
  openAptHistory(aptId);
}

// ── طباعة العقد ──
const LOGO_DATA_URL = "data:image/jpeg;base64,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";

// التاريخ بالتوقيت المحلي (toISOString يرجعه يوماً في توقيت الكويت واليمن)
function localYMD(d) {
  return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
}

function isContractNumUsed(num) {
  var all = Object.values(leases);
  Object.values(history).forEach(function(list){ all = all.concat(list || []); });
  return all.some(function(r){ return r && Number(r.contractNum) === Number(num); });
}

// الرقم التالي: لا يقل عن أعلى رقم مستخدم في البيانات + 1، فعدّاد الجهاز وحده قد يتأخر
function peekContractNum() {
  var next = parseInt(localStorage.getItem('kayan_contract_next') || '97') || 97;
  var all = Object.values(leases);
  Object.values(history).forEach(function(list){ all = all.concat(list || []); });
  all.forEach(function(r){ var n = Number(r && r.contractNum); if (n >= next) next = n + 1; });
  return next;
}

function getNextContractNum() {
  var next = peekContractNum();
  localStorage.setItem('kayan_contract_next', String(next + 1));
  return next;
}

function contractFileName(apt, l){
  var n = ('عقد شقة ' + (apt && apt.number) + ' - ' + (l && l.tenantName || '')).replace(/[\\\/:*?"<>|]/g,'').trim();
  return n;
}

function getContractHTML(aptId, useNewNum, overrideLease) {
  var apt = APARTMENTS.find(function(a){ return a.id===aptId; });
  var l = overrideLease || leases[aptId];
  if (!apt || !l) return null;

  var today = new Date().toLocaleDateString('ar-YE');
  var yr    = new Date().getFullYear();

  // رقم العقد: إما مخزّن مع العقد أو جديد
  if (useNewNum && !l.contractNum) {
    l.contractNum = getNextContractNum();
    leases[aptId] = l;
    saveData();
  }
  var cnum = (l.contractNum || '—') + ' / ' + yr + (l.isRenewal ? ' (تجديد)' : '');

  function mkrows(rows){ return rows.map(function(r){
    return '<tr><td class="lb">'+r[0]+'</td><td>'+escHtml(r[1])+'</td><td class="lb">'+r[2]+'</td><td>'+escHtml(r[3])+'</td></tr>';
  }).join(''); }

  var rows1 = [
    ['الاسم الكامل', l.tenantName, 'الجنسية', l.nationality||'—'],
    ['نوع الهوية', l.tenantIdType||'بطاقة شخصية', 'رقم الهوية', l.tenantId],
    ['رقم الجوال', l.tenantPhone||'—', 'عدد المرافقين', l.companions||'0'],
    ['الغرض', 'سكن', '', ''],
  ];
  var rows2 = [
    ['رقم الشقة',       apt.number,                      'نوع الشقة',    apt.type],
    ['بداية المدة',     formatDate(l.startDate),          'نهاية المدة',  formatDate(l.endDate)],
    ['مدة الإيجار', (l.months && String(l.months).endsWith('d') ? String(l.months).replace('d','') + ' يوم' : (l.months||'1') + ' شهر'), 'عدد الأيام', (function(){ var d=new Date(l.endDate)-new Date(l.startDate); return Math.ceil(d/86400000)+' يوم'; }())],
    ['الإيجار الشهري',  Number(l.price).toLocaleString()+' ريال سعودي', 'مبلغ التأمين', Number(l.deposit).toLocaleString()+' ريال سعودي'],
    ['طريقة الدفع',    'نقداً / تحويل بنكي',             'موعد الدفع',   'مقدماً قبل بدء كل شهر'],
  ];

  var clauses = [
    'يُعدّ هذا العقد ملزماً للطرفين من تاريخ التوقيع عليه.',
    'مدة الإيجار شهر واحد وينتهي تلقائياً بانتهاء مدته دون الحاجة لأي إشعار. وإذا رغب المستأجر في التجديد وجب عليه إبلاغ الإدارة كتابةً قبل (5) أيام من انتهاء العقد، ويُوقَّع عقد جديد لكل فترة تجديد.',
    'يلتزم المستأجر بالدفع مقدماً في اليوم الأول من كل شهر.',
    'يدفع المستأجر عند التعاقد مبلغ ('+Number(l.deposit).toLocaleString()+') ريال سعودي كتأمين، يُستردّ عند الإخلاء بعد إجراء الجرد والتحقق من سلامة محتويات الشقة وخصم قيمة أي تلفيات.',
    'على المستأجر إبراز هويته الشخصية سارية المفعول عند التعاقد، وإبراز وثيقة عقد الزواج في حال كانت الإقامة مع العائلة — وذلك امتثالاً لتعليمات السلطة المحلية في محافظة تعز.',
    'يُرشَّد استهلاك الكهرباء والماء؛ يتحمل المالك (10) كيلوواط من الكهرباء و(2000) لتر من الماء شهرياً، وما زاد عن ذلك يتحمله المستأجر ويُحتسب وفق التعريفة الرسمية.',
    'يلتزم المستأجر بالمحافظة على محتويات الشقة، ويتحمل تكلفة إصلاح أي تلف ناجم عن إهماله أو إهمال مرافقيه.',
    'الحد الأقصى للسكان هو عدد الأشخاص المذكورين في هذا العقد، وأي إضافة تستلزم موافقة المؤجر كتابةً.',
    'يلتزم المستأجر بالآداب العامة وهدوء المكان.',
    'الإدارة غير مسؤولة عن فقدان الأشياء الثمينة والشخصية داخل الشقة.',
    'وقت الخروج النهائي لا يتجاوز الساعة الثانية ظهراً من اليوم الأخير للعقد، وأي تأخير يُحتسب إيجار يوم إضافي.',
    'الإيجار المدفوع مقدماً عن الشهر الكامل غير قابل للاسترداد في جميع الأحوال، إذ يُعدّ حجزاً للشقة طوال المدة المتفق عليها بصرف النظر عن تاريخ الإخلاء الفعلي. ويُستردّ التأمين وفق البند (4) أعلاه.',
    'في حالة تغيب المستأجر بعد انتهاء العقد بثلاثة أيام، يحق للإدارة فتح الشقة والتصرف فيها ورفع ممتلكات المستأجر إلى المستودع بالتنسيق مع الجهات المختصة، مع تحميل المستأجر كافة المصاريف والتعويض الناتج عن ذلك.',
    'يُعتبر هذا العقد لاغياً فور مخالفة أي شرط جوهري، ويحق للمؤجر طلب الإخلاء الفوري عند: الإضرار بالممتلكات، أو الإخلال بالنظام العام.',
    'يُعدّ تجديد العقد مشروطاً بسداد الإيجار خلال (5) أيام من تاريخ انتهاء المدة السابقة. وفي حال عدم السداد خلال هذه المهلة، يُعتبر المستأجر غير راغب في التجديد، ويحق للإدارة اتخاذ إجراءات استرداد الشقة المنصوص عليها في البند المتعلق بالتغيُّب، مع بقاء المستأجر مُلزماً بسداد الإيجار عن الفترة التي أقام فيها فعلياً حتى تاريخ تسليم الشقة.',
  ].map(function(t,i){ return '<p style="margin:1.5px 0;font-size:10.5px;line-height:1.45"><b style="color:#2C5F8A">'+(i+1)+'- </b>'+t+'</p>'; }).join('');

  var css = ''
  +'*{box-sizing:border-box;margin:0;padding:0}'
  +'body{font-family:Arial,sans-serif;direction:rtl;color:#111;font-size:11px;line-height:1.5;'
  +'  padding:8mm 10mm;}'
  +'.hdr{display:flex;align-items:center;justify-content:space-between;border-bottom:3px solid #2C5F8A;padding-bottom:8px;margin-bottom:10px;page-break-inside:avoid}'
  +'.hdr img{width:60px;height:60px;object-fit:contain}'
  +'.hdr-mid{text-align:center;flex:1}'
  +'.hdr-mid h1{font-size:17px;font-weight:800;color:#2C5F8A;margin-bottom:2px}'
  +'.hdr-mid p{color:#555;font-size:10px;margin:1px 0}'
  +'.ttl{text-align:center;font-size:18px;font-weight:800;color:#2C5F8A;margin:8px 0 3px;page-break-inside:avoid}'
  +'.cnum{display:flex;gap:8px;justify-content:center;margin-bottom:10px;page-break-inside:avoid}'
  +'.cnum span{background:#EBF3FA;padding:2px 10px;border-radius:5px;font-size:11px}'
  +'.sec{font-size:11.5px;font-weight:800;color:#2C5F8A;border-bottom:2px solid #2C5F8A;padding-bottom:2px;margin:8px 0 5px;text-align:center;page-break-inside:avoid;page-break-after:avoid}'
  +'table{width:100%;border-collapse:collapse;margin-bottom:6px;page-break-inside:avoid}'
  +'tr{page-break-inside:avoid}'
  +'td{border:1px solid #ccc;padding:3.5px 7px;font-size:10.5px}'
  +'td.lb{background:#EBF3FA;font-weight:700;color:#2C5F8A;width:19%;white-space:nowrap}'
  +'.sgn{display:flex;gap:10px;margin-top:10px;page-break-inside:avoid}'
  +'.sgn-box{flex:1;border:1px solid #ccc;border-radius:5px;padding:8px 10px;background:#EBF3FA}'
  +'.sgn-box h3{color:#2C5F8A;font-size:11px;margin-bottom:5px;text-align:center;font-weight:800}'
  +'.sgn-box p{font-size:10px;margin:3px 0}'
  +'.ftr{text-align:center;border-top:1px solid #2C5F8A;margin-top:8px;padding-top:5px;font-size:9.5px;color:#777;font-style:italic;page-break-inside:avoid}'
  +'@media print{'
  +'  @page{size:A4;margin:0}'
  +'  html,body{height:auto !important}'
  +'  body{padding:8mm 10mm;}'
  +'}';

  return '<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8">'
  +'<title>'+escHtml(contractFileName(apt,l))+'</title>'
  +'<style>'+css+'</style></head><body>'
  +'<div class="hdr">'
  +'  <div style="width:60px"></div>'
  +'  <div class="hdr-mid">'
  +'    <h1>كيان للشقق المفروشة</h1>'
  +'    <p>اليمن - تعز - وادي الدحي</p>'
  +'    <p>السجل التجاري: 4/16746 &nbsp;|&nbsp; الرخصة: 82</p>'
  +'    <p>المدير المسؤول: محمد عبد العزيز سعيد</p>'
  +'    <p>جوال: 739970539 &nbsp;|&nbsp; هاتف: 241461</p>'
  +'  </div>'
  +'  <img src="data:image/jpeg;base64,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" alt="كيان">'
  +'</div>'
  +'<div class="ttl">عقد إيجار شقة مفروشة</div>'
  +'<div class="cnum"><span>رقم العقد: '+cnum+'</span><span>تاريخ الإنشاء: '+today+'</span></div>'
  +'<div class="sec">أولاً: بيانات المستأجر</div>'
  +'<table>'+mkrows(rows1)+'</table>'
  +'<div class="sec">ثانياً: تفاصيل الشقة والإيجار</div>'
  +'<table>'+mkrows(rows2)+'</table>'
  +'<div class="sec">ثالثاً: الشروط والأحكام</div>'
  +clauses
  +'<div class="sec">رابعاً: التوقيعات</div>'
  +'<div class="sgn">'
  +'<div class="sgn-box"><h3>المؤجر / كيان للشقق المفروشة</h3>'
  +'<p>المدير المسؤول: محمد عبد العزيز سعيد</p>'
  +'<p>التوقيع: ............................................</p>'
  +'<p>التاريخ: ............................................</p></div>'
  +'<div class="sgn-box"><h3>المستأجر</h3>'
  +'<p>الاسم: '+escHtml(l.tenantName)+'</p>'
  +'<p>التوقيع: ............................................</p>'
  +'<p>التاريخ: ............................................</p></div>'
  +'</div>'
  +'<div class="ftr">أقرّ أنا الموقّع أدناه بأنني اطّلعت على جميع شروط هذا العقد وفهمتها ووافقت عليها طوعاً</div>'
  +'<div style="page-break-before:always"></div>'
  +'<div style="padding:20mm 15mm;font-family:Arial,sans-serif;direction:rtl;color:#111;">'
  +'<div style="text-align:center;border-bottom:3px solid #2C5F8A;padding-bottom:14px;margin-bottom:20px;"><h1 style="font-size:20px;font-weight:800;color:#2C5F8A;margin:0 0 4px;">كيان للشقق المفروشة</h1><p style="color:#555;font-size:11px;margin:0;">اليمن - تعز - وادي الدحي | جوال: 739970539</p></div>'
  +'<div style="text-align:center;font-size:18px;font-weight:800;color:#2C5F8A;margin-bottom:20px;">بطاقة تسليم الشقة</div>'
  +'<table style="width:100%;border-collapse:collapse;margin-bottom:14px;">'
  +'<tr><td style="border:1px solid #ccc;padding:7px 10px;background:#EBF3FA;font-weight:700;color:#2C5F8A;width:25%">اسم المستأجر</td><td style="border:1px solid #ccc;padding:7px 10px;">'+escHtml(l.tenantName)+'</td><td style="border:1px solid #ccc;padding:7px 10px;background:#EBF3FA;font-weight:700;color:#2C5F8A;width:25%">رقم الشقة</td><td style="border:1px solid #ccc;padding:7px 10px;">'+apt.number+'</td></tr>'
  +'<tr><td style="border:1px solid #ccc;padding:7px 10px;background:#EBF3FA;font-weight:700;color:#2C5F8A;">نوع الهوية</td><td style="border:1px solid #ccc;padding:7px 10px;">'+escHtml((l.tenantIdType||'بطاقة شخصية'))+'</td><td style="border:1px solid #ccc;padding:7px 10px;background:#EBF3FA;font-weight:700;color:#2C5F8A;">رقم الهوية</td><td style="border:1px solid #ccc;padding:7px 10px;">'+escHtml(l.tenantId)+'</td></tr>'
  +'<tr><td style="border:1px solid #ccc;padding:7px 10px;background:#EBF3FA;font-weight:700;color:#2C5F8A;">رقم الجوال</td><td style="border:1px solid #ccc;padding:7px 10px;" colspan="3">'+escHtml((l.tenantPhone||'—'))+'</td></tr>'
  +'<tr><td style="border:1px solid #ccc;padding:7px 10px;background:#EBF3FA;font-weight:700;color:#2C5F8A;">تاريخ الدخول</td><td style="border:1px solid #ccc;padding:7px 10px;">'+formatDate(l.startDate)+'</td><td style="border:1px solid #ccc;padding:7px 10px;background:#EBF3FA;font-weight:700;color:#2C5F8A;">تاريخ الانتهاء</td><td style="border:1px solid #ccc;padding:7px 10px;">'+formatDate(l.endDate)+'</td></tr>'
  +'<tr><td style="border:1px solid #ccc;padding:7px 10px;background:#EBF3FA;font-weight:700;color:#2C5F8A;">الإيجار الشهري</td><td style="border:1px solid #ccc;padding:7px 10px;font-weight:700;color:#C9701A;">'+Number(l.price).toLocaleString()+' ريال</td><td style="border:1px solid #ccc;padding:7px 10px;background:#EBF3FA;font-weight:700;color:#2C5F8A;">مبلغ التأمين</td><td style="border:1px solid #ccc;padding:7px 10px;">'+Number(l.deposit).toLocaleString()+' ريال</td></tr>'
  +'</table>'
  +'<div style="background:#EBF3FA;border-radius:8px;padding:14px;margin-bottom:14px;">'
  +'<div style="font-weight:800;color:#2C5F8A;margin-bottom:10px;font-size:14px;">⚡ قراءة العداد عند الدخول</div>'
  +'<table style="width:100%;border-collapse:collapse;">'
  +'<tr><td style="border:1px solid #ccc;padding:7px 10px;background:#fff;font-weight:700;color:#2C5F8A;width:30%">عداد الكهرباء (ك.و)</td><td style="border:1px solid #ccc;padding:7px 14px;font-size:16px;font-weight:800;">'+escHtml((l.elecMeterIn||'............'))+'</td><td style="border:1px solid #ccc;padding:7px 10px;background:#fff;font-weight:700;color:#2C5F8A;width:30%">عداد الماء (وحدة)</td><td style="border:1px solid #ccc;padding:7px 14px;font-size:16px;font-weight:800;">'+escHtml((l.waterMeterIn||'............'))+'</td></tr>'
  +'</table>'
  +'<div style="margin-top:8px;font-size:11px;color:#555;">المجاني: <b>10 ك.و كهرباء</b> + <b>وحدتان ماء (2000 لتر)</b> شهرياً — ما زاد يُحتسب وفق التعريفة السارية</div>'
  +'</div>'
  +'<div style="margin-bottom:14px;">'
  +'<div style="font-weight:800;color:#2C5F8A;margin-bottom:10px;font-size:14px;">📋 حالة الشقة عند التسليم</div>'
  +'<table style="width:100%;border-collapse:collapse;">'
  +'<tr><td style="border:1px solid #ccc;padding:7px 10px;background:#EBF3FA;font-weight:700;color:#2C5F8A;width:30%">الأجهزة الكهربائية</td><td style="border:1px solid #ccc;padding:7px 10px;font-size:11px;">☐ جيد &nbsp;&nbsp;&nbsp; ☐ غير جيد، الملاحظات: ....................................................</td></tr>'
  +'<tr><td style="border:1px solid #ccc;padding:7px 10px;background:#EBF3FA;font-weight:700;color:#2C5F8A;">الفرش (المراتب والأغطية)</td><td style="border:1px solid #ccc;padding:7px 10px;font-size:11px;">☐ جيد &nbsp;&nbsp;&nbsp; ☐ غير جيد، الملاحظات: ....................................................</td></tr>'
  +'<tr><td style="border:1px solid #ccc;padding:7px 10px;background:#EBF3FA;font-weight:700;color:#2C5F8A;">غرفة النوم (سرير، دولاب...)</td><td style="border:1px solid #ccc;padding:7px 10px;font-size:11px;">☐ جيد &nbsp;&nbsp;&nbsp; ☐ غير جيد، الملاحظات: ....................................................</td></tr>'
  +'<tr><td style="border:1px solid #ccc;padding:7px 10px;background:#EBF3FA;font-weight:700;color:#2C5F8A;">غرفة الأطفال</td><td style="border:1px solid #ccc;padding:7px 10px;font-size:11px;">☐ جيد &nbsp;&nbsp;&nbsp; ☐ غير جيد، الملاحظات: ....................................................</td></tr>'
  +'<tr><td style="border:1px solid #ccc;padding:7px 10px;background:#EBF3FA;font-weight:700;color:#2C5F8A;">غرفة الجلوس</td><td style="border:1px solid #ccc;padding:7px 10px;font-size:11px;">☐ جيد &nbsp;&nbsp;&nbsp; ☐ غير جيد، الملاحظات: ....................................................</td></tr>'
  +'<tr><td style="border:1px solid #ccc;padding:7px 10px;background:#EBF3FA;font-weight:700;color:#2C5F8A;">الصالة</td><td style="border:1px solid #ccc;padding:7px 10px;font-size:11px;">☐ جيد &nbsp;&nbsp;&nbsp; ☐ غير جيد، الملاحظات: ....................................................</td></tr>'
  +'<tr><td style="border:1px solid #ccc;padding:7px 10px;background:#EBF3FA;font-weight:700;color:#2C5F8A;">المطبخ وأدواته</td><td style="border:1px solid #ccc;padding:7px 10px;font-size:11px;">☐ جيد &nbsp;&nbsp;&nbsp; ☐ غير جيد، الملاحظات: ....................................................</td></tr>'
  +'</table>'
  +'</div>'
  +'<div style="margin-top:16px;padding:12px;border:1px solid #ccc;border-radius:6px;">'
  +'<div style="font-weight:800;color:#2C5F8A;margin-bottom:8px;">بيانات التسليم</div>'
  +'<p style="font-size:12px;color:#333;line-height:1.8;">تم تسليم شقة رقم <b>'+apt.number+'</b> للمستأجر <b>'+escHtml(l.tenantName)+'</b> بتاريخ <b>'+formatDate(l.startDate)+'</b> بحالة جيدة عموماً. قراءة عداد الكهرباء عند التسليم: <b>'+escHtml(l.elecMeterIn||'......')+'</b> ك.و — قراءة عداد الماء: <b>'+escHtml(l.waterMeterIn||'......')+'</b> وحدة.</p>'
  +'</div>'
  +'</div>'
  +'</body></html>';
}


// ── طباعة/مشاركة عقد نزيل من السجل التاريخي بالذات (مو النزيل الحالي للشقة) ──
function findHistoryLease(aptId, startDate) {
  return (history[aptId] || []).find(function(h){ return String(h.startDate) === String(startDate); }) || null;
}

// ── تراجع عن إخلاء تم بالخطأ: يرجّع النزيل من السجل التاريخي كعقد نشط بالشقة من جديد ──
async function undoVacate(aptId, startDate) {
  var rec = findHistoryLease(aptId, startDate);
  if (!rec) { alert('تعذر إيجاد هذا السجل'); return; }
  if (rec.reason !== 'إخلاء') { alert('هذا السجل مو إخلاء (تجديد على الأغلب) — التراجع متاح فقط لعمليات الإخلاء'); return; }
  if (leases[aptId]) {
    alert('⚠️ ما يمكن التراجع — شقة ' + aptId + ' فيها نزيل حالي نشط الآن ("' + leases[aptId].tenantName + '"). لازم تخلي الشقة أول قبل ما ترجع هذا النزيل.');
    return;
  }
  if (!confirm('هل تريد التراجع عن إخلاء "' + rec.tenantName + '" من شقة ' + aptId + '؟ (سيرجع نزيل نشط بالشقة من جديد)')) return;

  // إزالة الحقول الخاصة بالإخلاء وإرجاعه كعقد نشط
  var restored = { ...rec };
  delete restored.endedAt;
  delete restored.reason;
  delete restored.recordId;
  var elecOut = restored.elecMeterOut, waterOut = restored.waterMeterOut;
  delete restored.elecMeterOut;
  delete restored.waterMeterOut;

  leases[aptId] = restored;
  history[aptId] = (history[aptId] || []).filter(function(h){ return h.recordId !== rec.recordId; });
  saveData();
  try { await deleteFromSupabase('history', 'record_id', rec.recordId); } catch(e) { console.error(e); }
  logActivity('تراجع عن إخلاء', 'شقة ' + aptId + ' — ' + rec.tenantName);
  render();
  closeModal();
  showKayanError('✅ تم التراجع — "' + escHtml(rec.tenantName) + '" صار نزيل نشط بشقة ' + aptId + ' من جديد.');
}

function printHistoryContract(aptId, startDate) {
  var rec = findHistoryLease(aptId, startDate);
  if (!rec) { alert('تعذر إيجاد بيانات هذا العقد'); return; }
  printContract(aptId, false, rec);
}
function shareHistoryContractPdf(aptId, startDate) {
  var rec = findHistoryLease(aptId, startDate);
  if (!rec) { alert('تعذر إيجاد بيانات هذا العقد'); return; }
  shareContractPdf(aptId, false, rec);
}

function printContract(aptId, useNewNum, overrideLease) {
  var contractHTML = getContractHTML(aptId, useNewNum, overrideLease);
  if (!contractHTML) { alert('لا توجد بيانات'); return; }
  var iframe = document.createElement('iframe');
  iframe.style.cssText = 'position:fixed;top:0;left:-10000px;width:1px;height:1px;border:0;';
  document.body.appendChild(iframe);
  var _apt = APARTMENTS.find(function(a){ return a.id===aptId; });
  var _l = overrideLease || leases[aptId];
  var _name = contractFileName(_apt,_l), _oldTitle = document.title;
  document.title = _name;
  var _restore = function(){ document.title = _oldTitle; };
  window.addEventListener('afterprint', _restore, {once:true});
  setTimeout(_restore, 60000);
  iframe.onload = function() {
    setTimeout(function() {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
    }, 200);
  };
  iframe.srcdoc = contractHTML;
  // إزالة الـiframe بعد فترة كافية (بعد ما يفتح المستخدم شاشة الطباعة ويتصرف فيها)
  setTimeout(function(){ if (iframe.parentNode) document.body.removeChild(iframe); }, 60000);
}

// ── مشاركة العقد كملف PDF حقيقي عبر واتساب/أي تطبيق ──
async function shareContractPdf(aptId, useNewNum, overrideLease) {
  if (typeof html2pdf === 'undefined') { showKayanError('تعذر تحميل أداة PDF — تحقق من الإنترنت'); return; }
  var contractHTML = getContractHTML(aptId, useNewNum, overrideLease);
  if (!contractHTML) { alert('لا توجد بيانات'); return; }

  var btn = event && event.target;
  var origText = btn ? btn.textContent : null;
  if (btn) { btn.disabled = true; btn.textContent = '⏳ جارٍ التجهيز...'; }

  var iframe = null;
  try {
    // نستخدم iframe مخفي يعرض العقد كصفحة كاملة مستقلة (بدل تقطيع الـHTML يدوياً)
    // هذا يضمن ظهور كل التنسيق والمحتوى صح بدل ما يطلع فاضي
    iframe = document.createElement('iframe');
    iframe.style.cssText = 'position:fixed;top:0;left:-10000px;width:210mm;height:297mm;border:0;background:#fff;';
    document.body.appendChild(iframe);

    await new Promise(function(resolve) {
      iframe.onload = resolve;
      iframe.srcdoc = contractHTML;
    });
    // مهلة بسيطة إضافية لضمان اكتمال الرسم داخل الـiframe قبل التصوير
    await new Promise(function(r){ setTimeout(r, 150); });

    var bodyContent = iframe.contentDocument.body;

    var opt = {
      margin: 5,
      filename: contractFileName(APARTMENTS.find(function(a){return a.id===aptId;}), overrideLease||leases[aptId]) + '.pdf',
      image: { type: 'jpeg', quality: 0.95 },
      html2canvas: { scale: 2, useCORS: true, windowWidth: bodyContent.scrollWidth || 800 },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };

    var pdfBlob = await html2pdf().set(opt).from(bodyContent).outputPdf('blob');
    var fileName = 'عقد_شقة_' + aptId + '.pdf';

    // تنزيل الملف مباشرة كملف PDF حقيقي (أكثر استقراراً من واجهة المشاركة على بعض الأجهزة)
    var dlUrl = URL.createObjectURL(pdfBlob);
    var dlA = document.createElement('a');
    dlA.href = dlUrl; dlA.download = fileName;
    document.body.appendChild(dlA); dlA.click();
    document.body.removeChild(dlA);
    setTimeout(function(){ URL.revokeObjectURL(dlUrl); }, 1000);
    showKayanError('✅ تم تنزيل ملف العقد — افتح مجلد التنزيلات وشاركه لواتساب من هناك');
  } catch (e) {
    if (e.name !== 'AbortError') { // المستخدم ألغى المشاركة — ليس خطأ
      showKayanError('تعذر إنشاء ملف PDF: ' + (e.message||'خطأ غير معروف'));
    }
  } finally {
    if (iframe && iframe.parentNode) document.body.removeChild(iframe);
    if (btn) { btn.disabled = false; btn.textContent = origText; }
  }
}

function closeContract() {
  var el = document.getElementById('contractOverlay');
  if (el) el.remove();
}


function openNewTenantModal() {
  const vacantApts = APARTMENTS.filter(a => !leases[a.id]);
  if (!vacantApts.length) {
    alert("لا توجد شقق شاغرة حالياً");
    return;
  }
  const today = new Date().toISOString().slice(0,10);
  const options = vacantApts.map(a =>
    `<option value="${a.id}">${a.number} — ${a.type} — ${a.price} ريال</option>`
  ).join('');

  openModal('+ إضافة نزيل جديد', `
    <div style="direction:rtl">
      <div style="background:rgba(201,168,76,0.08);border:1px solid rgba(201,168,76,0.2);border-radius:10px;padding:12px 16px;margin-bottom:18px;font-size:13px;color:#E8C96A;font-weight:600;">
        اختر الشقة أولاً، ثم أدخل بيانات النزيل
      </div>
      <div class="form-field">
        <label>اختر الشقة الشاغرة *</label>
        <select id="nt_apt" onchange="updateNewTenantPrice()" style="width:100%;padding:10px 12px;border:1px solid rgba(201,168,76,0.2);border-radius:8px;font-family:inherit;font-size:14px;direction:rtl;background:rgba(255,255,255,0.04);color:#F0F4F8;outline:none;">
          <option value="">-- اختر الشقة --</option>
          ${options}
        </select>
      </div>
      <div id="nt_apt_info" style="display:none;background:rgba(61,170,112,0.1);border:1px solid rgba(61,170,112,0.25);border-radius:8px;padding:10px 14px;margin-bottom:14px;font-size:13px;color:#7ECFA0;"></div>
      <div class="form-grid">
        <div class="form-field"><label>اسم النزيل *</label><input id="nt_name" placeholder="الاسم الكامل" style="width:100%;padding:9px 12px;border:1px solid rgba(201,168,76,0.2);border-radius:8px;font-family:inherit;font-size:14px;direction:rtl;background:rgba(255,255,255,0.04);color:#F0F4F8;outline:none;"></div>
        <div class="form-field"><label>رقم العقد</label><input id="nt_contract" type="number" value="${peekContractNum()}" style="width:100%;padding:9px 12px;border:1px solid rgba(201,168,76,0.2);border-radius:8px;font-family:inherit;font-size:14px;direction:rtl;background:rgba(255,255,255,0.04);color:#F0F4F8;outline:none;"></div>
        ${idFieldHtml('nt_idtype','nt_id', 'بطاقة شخصية', '', 'nt_id_warn', true)}
        <div id="nt_id_warn" style="display:none;background:rgba(224,82,82,0.1);border:1px solid rgba(224,82,82,0.3);border-radius:8px;padding:8px 12px;font-size:12px;color:#FF8A8A;font-weight:600;"></div>
        ${phoneFieldHtml('nt_phone_code','nt_phone', '', true)}
        <div class="form-field"><label>الجنسية</label><input id="nt_nat" placeholder="يمني / سعودي ..." style="width:100%;padding:9px 12px;border:1px solid rgba(201,168,76,0.2);border-radius:8px;font-family:inherit;font-size:14px;direction:rtl;background:rgba(255,255,255,0.04);color:#F0F4F8;outline:none;"></div>
        <div class="form-field"><label>عدد المرافقين</label><input id="nt_comp" type="number" min="0" value="0" style="width:100%;padding:9px 12px;border:1px solid rgba(201,168,76,0.2);border-radius:8px;font-family:inherit;font-size:14px;direction:rtl;background:rgba(255,255,255,0.04);color:#F0F4F8;outline:none;"></div>
        <div class="form-field"><label>التأمين (ريال)</label><input id="nt_dep" type="number" value="300" style="width:100%;padding:9px 12px;border:1px solid rgba(201,168,76,0.2);border-radius:8px;font-family:inherit;font-size:14px;direction:rtl;background:rgba(255,255,255,0.04);color:#F0F4F8;outline:none;"></div>
        <div class="form-field"><label>تاريخ البدء</label><input id="nt_start" type="date" value="${today}" oninput="updateNTEnd()" style="width:100%;padding:9px 12px;border:1px solid rgba(201,168,76,0.2);border-radius:8px;font-family:inherit;font-size:14px;direction:rtl;background:rgba(255,255,255,0.04);color:#F0F4F8;outline:none;"></div>
        <div class="form-field"><label>نوع المدة</label>
          <select id="nt_duration_type" oninput="toggleDurationType('nt')" style="width:100%;padding:9px 12px;border:1px solid rgba(201,168,76,0.2);border-radius:8px;font-family:inherit;font-size:14px;direction:rtl;background:rgba(255,255,255,0.04);color:#F0F4F8;outline:none;">
            <option value="months">بالأشهر</option>
            <option value="days">بالأيام</option>
          </select>
        </div>
        <div class="form-field" id="nt_months_div"><label>عدد الأشهر</label>
          <select id="nt_months" oninput="updateNTEnd()" style="width:100%;padding:9px 12px;border:1px solid rgba(201,168,76,0.2);border-radius:8px;font-family:inherit;font-size:14px;direction:rtl;background:rgba(255,255,255,0.04);color:#F0F4F8;outline:none;">
            ${[1,2,3,6,12].map(m=>`<option value="${m}">${m} ${m===1?'شهر':'أشهر'}</option>`).join('')}
          </select>
        </div>
        <div class="form-field" id="nt_days_div" style="display:none"><label>عدد الأيام</label>
          <input id="nt_days" type="number" min="1" max="365" value="10" oninput="updateNTEnd()" style="width:100%;padding:9px 12px;border:1px solid rgba(201,168,76,0.2);border-radius:8px;font-family:inherit;font-size:14px;direction:rtl;background:rgba(255,255,255,0.04);color:#F0F4F8;outline:none;">
        </div>
        <div class="form-field"><label>تاريخ الانتهاء</label><input id="nt_end" readonly style="width:100%;padding:9px 12px;border:1px solid rgba(255,255,255,0.08);border-radius:8px;font-family:inherit;font-size:14px;direction:rtl;background:rgba(255,255,255,0.02);color:#8FA3B1;outline:none;" value="${addMonths(today,1)}"></div>
        <div class="form-field"><label>الإيجار الشهري (ريال) — محسوب تلقائياً حسب السياسة السعرية</label><input id="nt_price" type="number" readonly style="width:100%;padding:9px 12px;border:1px solid rgba(201,168,76,0.2);border-radius:8px;font-family:inherit;font-size:14px;direction:rtl;background:rgba(255,255,255,0.02);color:#8FA3B1;outline:none;cursor:not-allowed;">
          <div id="nt_price_note" style="font-size:11px;color:#E8C96A;margin-top:5px;line-height:1.6;"></div>
        </div>
        <div class="form-field"><label>خصم يدوي (ريال — اختياري)</label><input id="nt_discount" type="number" min="0" value="0" oninput="calcNewTenantPrice()" style="width:100%;padding:9px 12px;border:1px solid rgba(61,170,112,0.3);border-radius:8px;font-family:inherit;font-size:14px;direction:rtl;background:rgba(255,255,255,0.04);color:#F0F4F8;outline:none;">
        </div>
      </div>
      <div style="margin:14px 0;padding:14px;background:rgba(232,160,32,0.07);border:1px solid rgba(232,160,32,0.25);border-radius:10px;">
        <div style="font-weight:800;color:#E8C96A;margin-bottom:10px;font-size:13px;">⚡ قراءة العداد عند الدخول</div>
        <div class="form-grid">
          <div class="form-field"><label>عداد الكهرباء (كيلو واط) *</label><input id="nt_elec_meter" type="number" min="0" placeholder="إجباري — مثال: 12540" style="width:100%;padding:9px 12px;border:1px solid rgba(201,168,76,0.2);border-radius:8px;font-family:inherit;font-size:14px;direction:rtl;background:rgba(255,255,255,0.04);color:#F0F4F8;outline:none;"></div>
          <div class="form-field"><label>عداد الماء (وحدات — كل وحدة 1000 لتر) *</label><input id="nt_water_meter" type="number" min="0" placeholder="إجباري — مثال: 50" style="width:100%;padding:9px 12px;border:1px solid rgba(201,168,76,0.2);border-radius:8px;font-family:inherit;font-size:14px;direction:rtl;background:rgba(255,255,255,0.04);color:#F0F4F8;outline:none;"></div>
        </div>
      </div>
      <div class="form-field"><label>ملاحظات</label><textarea id="nt_notes" placeholder="أي ملاحظات..." style="width:100%;padding:9px 12px;border:1px solid rgba(201,168,76,0.2);border-radius:8px;font-family:inherit;font-size:14px;direction:rtl;background:rgba(255,255,255,0.04);color:#F0F4F8;outline:none;min-height:60px;resize:vertical;"></textarea></div>
      <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:8px;">
        <button onclick="closeModal()" class="btn-cancel">إلغاء</button>
        <button onclick="saveNewTenant()" style="padding:10px 24px;border-radius:9px;border:none;background:linear-gradient(135deg,#C9A84C,#E8C96A);color:#0D1B2A;cursor:pointer;font-weight:800;font-family:inherit;font-size:14px;">
          💾 حفظ وإصدار العقد
        </button>
      </div>
    </div>
  `);
}

function updateNewTenantPrice() {
  const aptId = parseInt(document.getElementById('nt_apt').value);
  const apt = APARTMENTS.find(a => a.id === aptId);
  const info = document.getElementById('nt_apt_info');
  if (apt) {
    info.style.display = 'block';
    info.innerHTML = `<b>شقة ${apt.number}</b> — ${apt.type} — الطابق: ${apt.floor} — <b style="color:#E8A020">${apt.price.toLocaleString()} ريال/شهر</b>`;
  } else {
    info.style.display = 'none';
  }
  calcNewTenantPrice();
}

// ── حساب السعر التلقائي لنزيل جديد حسب سياسة كيان السعرية للإقامات القصيرة ──
// أقل من 10 أيام: 150% | من 10 إلى 29 يوم: 125% | شهر فأكثر: 100% (السعر الأساسي)
function calcNewTenantPrice() {
  const aptId = parseInt(document.getElementById('nt_apt')?.value);
  const apt = APARTMENTS.find(a => a.id === aptId);
  const priceField = document.getElementById('nt_price');
  const noteEl = document.getElementById('nt_price_note');
  if (!apt || !priceField) return;
  const discount = Number(document.getElementById('nt_discount')?.value || 0);
  const dtype = document.getElementById('nt_duration_type')?.value || 'months';
  let calcPrice, label;
  if (dtype === 'months') {
    calcPrice = apt.price;
    label = 'السعر الأساسي';
  } else {
    const days = parseInt(document.getElementById('nt_days')?.value) || 10;
    let mult;
    if (days < 10) { mult = 1.5; label = 'أقل من 10 أيام — تعرفة 150%'; }
    else if (days < 25) { mult = 1.25; label = '10-24 يوم — تعرفة 125%'; }
    else { mult = 1.0; label = '25 يوم فأكثر — السعر الأساسي 100%'; }
    calcPrice = Math.round(apt.price / 30 * days * mult);
  }
  const finalPrice = Math.max(0, calcPrice - discount);
  priceField.value = finalPrice;
  if (noteEl) {
    var txt = '💡 ' + label + ' = ' + calcPrice.toLocaleString() + ' ريال';
    if (discount > 0) txt += ' − خصم ' + discount.toLocaleString() + ' = <b style="color:#7ECFA0;">' + finalPrice.toLocaleString() + ' ريال</b>';
    txt += '. تقدر تعدّل السعر يدوياً لو احتجت.';
    noteEl.innerHTML = txt;
  }
}

function updateNTEnd() {
  var s = document.getElementById('nt_start')?.value;
  if (!s) return;
  var dtype = document.getElementById('nt_duration_type')?.value || 'months';
  if (dtype === 'days') {
    var days = document.getElementById('nt_days')?.value || 10;
    document.getElementById('nt_end').value = addDays(s, days);
  } else {
    var m = document.getElementById('nt_months')?.value || 1;
    document.getElementById('nt_end').value = addMonths(s, m);
  }
  calcNewTenantPrice();
}

async function saveNewTenant() {
  const aptId = parseInt(document.getElementById('nt_apt').value);
  if (!aptId) { alert('يرجى اختيار الشقة أولاً'); return; }
  const name = document.getElementById('nt_name').value.trim();
  const id   = document.getElementById('nt_id').value.trim();
  if (!name || !id) { alert('يرجى إدخال اسم النزيل ورقم هويته'); return; }
  const elecMeter  = document.getElementById('nt_elec_meter')?.value  || '';
  const waterMeter = document.getElementById('nt_water_meter')?.value || '';
  if (!elecMeter || !waterMeter) { alert('يرجى إدخال قراءة عداد الكهرباء والماء — إجبارية لإصدار العقد'); return; }
  var latestNt = getLatestMeterReading(aptId);
  var lastElecOut = latestNt ? parseFloat(latestNt.elec || 0) : null;
  var lastWaterOut = latestNt ? parseFloat(latestNt.water || 0) : null;
  if (lastElecOut === null) {
    var histArrNt = (history[aptId] || []).slice().sort(function(a,b){ return new Date(b.endedAt||b.endDate) - new Date(a.endedAt||a.endDate); });
    if (histArrNt.length && histArrNt[0].elecMeterOut) lastElecOut = parseFloat(histArrNt[0].elecMeterOut);
    if (histArrNt.length && histArrNt[0].waterMeterOut) lastWaterOut = parseFloat(histArrNt[0].waterMeterOut);
  }
  if (lastElecOut !== null && parseFloat(elecMeter) < lastElecOut) {
    alert('⛔ خطأ: قراءة الكهرباء المدخلة (' + elecMeter + ') أقل من آخر قراءة مسجّلة لهذه الشقة (' + lastElecOut + '). عداد الكهرباء لا يمكن أن يرجع للخلف — تحقق من الرقم.');
    return;
  }
  if (lastWaterOut !== null && parseFloat(waterMeter) < lastWaterOut) {
    alert('⛔ خطأ: قراءة الماء المدخلة (' + waterMeter + ') أقل من آخر قراءة مسجّلة لهذه الشقة (' + lastWaterOut + '). عداد الماء لا يمكن أن يرجع للخلف — تحقق من الرقم.');
    return;
  }

  var wantedNum = parseInt(document.getElementById('nt_contract')?.value);
  if (wantedNum && isContractNumUsed(wantedNum)) {
    alert('⛔ رقم العقد ' + wantedNum + ' مستخدم من قبل. الرقم المتاح: ' + peekContractNum());
    return;
  }

  const form = {
    aptId,
    tenantName:  name,
    tenantId:    id,
    tenantIdType: document.getElementById('nt_idtype')?.value || 'بطاقة شخصية',
    tenantPhone: buildPhoneNumber(document.getElementById('nt_phone_code')?.value, document.getElementById('nt_phone')?.value),
    nationality: document.getElementById('nt_nat').value.trim(),
    companions:  document.getElementById('nt_comp').value,
    deposit:     document.getElementById('nt_dep').value,
    startDate:   document.getElementById('nt_start').value,
    months:      (document.getElementById('nt_duration_type')?.value==='days'
                   ? (document.getElementById('nt_days')?.value + 'd')
                   : document.getElementById('nt_months').value),
    endDate:     document.getElementById('nt_end').value,
    price:       document.getElementById('nt_price').value,
    notes:       document.getElementById('nt_notes').value,
    contractNum: wantedNum || peekContractNum(),
    rentedAt:    new Date().toISOString()
  };
  // تحديث العداد ليكون الرقم التالي بعد المُدخَل
  var usedNum = parseInt(form.contractNum);
  var storedNext = parseInt(localStorage.getItem('kayan_contract_next') || '97');
  if (usedNum >= storedNext) {
    localStorage.setItem('kayan_contract_next', String(usedNum + 1));
  }

  form.elecMeterIn  = elecMeter;
  form.waterMeterIn = waterMeter;
  leases[aptId] = form;
  var ntBtn = document.querySelector('.btn-save');
  if (ntBtn) { ntBtn.disabled = true; ntBtn.textContent = '⏳ جارِ الحفظ على السحابة...'; }
  try {
    await saveDataSync();
    render();
    closeModal();
    logActivity('تأجير جديد', 'شقة ' + aptId + ' — ' + form.tenantName + ' (عقد#' + form.contractNum + ')');
    printContract(aptId, true);
  } catch (e) {
    console.error('new tenant save error:', e);
    if (ntBtn) { ntBtn.disabled = false; ntBtn.textContent = 'حفظ العقد'; }
    alert('⚠️ تعذّر حفظ العقد الجديد على السحابة (مشكلة اتصال). البيانات محفوظة محلياً فقط حالياً — لا تقفل الشاشة، واضغط الزر مرة ثانية بعد التأكد من الإنترنت.');
  }
}

// ── نقل نزيل من شقة إلى شقة أخرى قبل اكتمال مدته (مثال: أُعجب بشقة شاغرة وأراد الانتقال إليها) ──
// يجمع بين منطق إخلاء الشقة الحالية (تصحيح الإيجار للمدة الفعلية + تصفية الكهرباء والماء)
// ومنطق فتح عقد جديد لنفس النزيل في الشقة الجديدة (قراءة عداد دخول إجبارية + تحقق من عدم رجوع العداد للخلف)
function openTransferModal(fromAptId) {
  const fromApt = APARTMENTS.find(a => a.id === fromAptId);
  const l = leases[fromAptId];
  if (!fromApt || !l) return;
  const vacantApts = APARTMENTS.filter(a => a.id !== fromAptId && !leases[a.id]);
  if (!vacantApts.length) { alert('لا توجد شقق شاغرة حالياً للنقل إليها'); return; }
  const today = new Date().toISOString().slice(0,10);
  const old_endDate = l.endDate;
  const options = vacantApts.map(a => `<option value="${a.id}">${a.number} — ${a.type} — ${a.price} ريال</option>`).join('');
  var latestSrc = getLeaseLatestReading(fromAptId);
  var srcElecIn  = latestSrc ? parseFloat(latestSrc.elec  || 0) : parseFloat(l.elecMeterIn  || 0);
  var srcWaterIn = latestSrc ? parseFloat(latestSrc.water || 0) : parseFloat(l.waterMeterIn || 0);
  var srcBaselineNote = latestSrc
    ? '<div style="font-size:11px;color:#8FA3B1;margin-top:4px;">* محسوبة من آخر قراءة شهرية مسجّلة (' + MONTHS_AR[latestSrc.month-1] + ' ' + latestSrc.year + ') لتجنّب الفوترة المضاعفة</div>'
    : '';

  openModal('🔄 نقل النزيل ' + escHtml(l.tenantName) + ' من شقة ' + fromApt.number,
    '<div style="direction:rtl">'
    + '<div style="background:rgba(44,95,138,0.1);border:1px solid rgba(44,95,138,0.3);border-radius:10px;padding:12px 14px;margin-bottom:16px;font-size:13px;color:#7FB3D9;font-weight:600;">سيتم إخلاء شقة ' + fromApt.number + ' وتصفيتها (الإيجار المستحق عن المدة الفعلية + الكهرباء والماء)، وفتح عقد جديد لنفس النزيل في الشقة التي تختارها أدناه بنفس بياناته الشخصية.</div>'

    + '<div class="form-field"><label>انقل إلى الشقة الشاغرة *</label><select id="tr_to_apt" onchange="updateTransferTarget(' + fromAptId + ')" style="width:100%;padding:10px 12px;border:1px solid rgba(201,168,76,0.2);border-radius:8px;font-family:inherit;font-size:14px;direction:rtl;background:rgba(255,255,255,0.04);color:#F0F4F8;outline:none;"><option value="">-- اختر الشقة --</option>' + options + '</select></div>'
    + '<div id="tr_apt_info" style="display:none;background:rgba(61,170,112,0.1);border:1px solid rgba(61,170,112,0.25);border-radius:8px;padding:10px 14px;margin-bottom:14px;font-size:13px;color:#7ECFA0;"></div>'

    + '<div style="padding:14px;background:rgba(232,160,32,0.07);border:1px solid rgba(232,160,32,0.25);border-radius:10px;margin-bottom:14px;">'
    + '<div style="font-weight:800;color:#E8C96A;margin-bottom:10px;font-size:13px;">⚡ قراءة العداد عند الخروج — شقة ' + fromApt.number + ' (الحالية)</div>'
    + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">'
    + '<div><label style="display:block;font-size:12px;font-weight:700;color:#8FA3B1;margin-bottom:5px;">القراءة المرجعية - كهرباء</label><div style="padding:8px 12px;border:1px solid rgba(255,255,255,0.08);border-radius:8px;color:#8FA3B1;">' + (srcElecIn||'—') + ' ك.و</div></div>'
    + '<div><label style="display:block;font-size:12px;font-weight:700;color:#8FA3B1;margin-bottom:5px;">كهرباء عند الخروج (ك.و)</label><input id="tr_src_elec" type="number" min="0" placeholder="القراءة الحالية" oninput="calcTransferSourceCost(' + fromAptId + ')" style="width:100%;padding:8px 12px;border:1px solid rgba(201,168,76,0.3);border-radius:8px;font-family:inherit;font-size:14px;background:rgba(255,255,255,0.04);color:#F0F4F8;outline:none;text-align:right;"></div>'
    + '<div><label style="display:block;font-size:12px;font-weight:700;color:#8FA3B1;margin-bottom:5px;">القراءة المرجعية - ماء</label><div style="padding:8px 12px;border:1px solid rgba(255,255,255,0.08);border-radius:8px;color:#8FA3B1;">' + (srcWaterIn||'—') + ' وحدة</div></div>'
    + '<div><label style="display:block;font-size:12px;font-weight:700;color:#8FA3B1;margin-bottom:5px;">ماء عند الخروج (وحدة)</label><input id="tr_src_water" type="number" min="0" placeholder="القراءة الحالية" oninput="calcTransferSourceCost(' + fromAptId + ')" style="width:100%;padding:8px 12px;border:1px solid rgba(201,168,76,0.3);border-radius:8px;font-family:inherit;font-size:14px;background:rgba(255,255,255,0.04);color:#F0F4F8;outline:none;text-align:right;"></div>'
    + '</div>'
    + srcBaselineNote
    + utilPriceFieldsHtml('tr', 'calcTransferSourceCost(' + fromAptId + ')')
    + '<div id="tr_srcCostBox" style="display:none;margin-top:12px;padding:12px;background:rgba(61,170,112,0.1);border:1px solid rgba(61,170,112,0.25);border-radius:8px;font-size:13px;"></div>'
    + '</div>'

    + '<div style="padding:14px;background:rgba(44,95,138,0.07);border:1px solid rgba(44,95,138,0.25);border-radius:10px;margin-bottom:14px;">'
    + '<div style="font-weight:800;color:#7FB3D9;margin-bottom:10px;font-size:13px;">⚡ قراءة العداد عند الدخول — الشقة الجديدة</div>'
    + '<div class="form-grid">'
    + '<div class="form-field"><label>عداد الكهرباء (كيلو واط) *</label><input id="tr_dst_elec" type="number" min="0" placeholder="إجباري — مثال: 12540" style="width:100%;padding:9px 12px;border:1px solid rgba(201,168,76,0.2);border-radius:8px;font-family:inherit;font-size:14px;direction:rtl;background:rgba(255,255,255,0.04);color:#F0F4F8;outline:none;"></div>'
    + '<div class="form-field"><label>عداد الماء (وحدات) *</label><input id="tr_dst_water" type="number" min="0" placeholder="إجباري — مثال: 50" style="width:100%;padding:9px 12px;border:1px solid rgba(201,168,76,0.2);border-radius:8px;font-family:inherit;font-size:14px;direction:rtl;background:rgba(255,255,255,0.04);color:#F0F4F8;outline:none;"></div>'
    + '</div></div>'

    + '<div class="form-grid">'
    + '<div class="form-field"><label>تاريخ بدء العقد الجديد</label><input id="tr_start" type="date" value="' + today + '" oninput="updateTransferEnd(' + fromAptId + ')" style="width:100%;padding:9px 12px;border:1px solid rgba(201,168,76,0.2);border-radius:8px;font-family:inherit;font-size:14px;direction:rtl;background:rgba(255,255,255,0.04);color:#F0F4F8;outline:none;"></div>'
    + '<div class="form-field"><label>مدة العقد في الشقة الجديدة</label><select id="tr_term_mode" onchange="toggleTransferTermMode(' + fromAptId + ')" style="width:100%;padding:9px 12px;border:1px solid rgba(201,168,76,0.2);border-radius:8px;font-family:inherit;font-size:14px;direction:rtl;background:rgba(255,255,255,0.04);color:#F0F4F8;outline:none;"><option value="remaining">يستمر بنفس مدته المتبقية من عقد شقة ' + fromApt.number + ' (حتى ' + formatDate(old_endDate) + ')</option><option value="new">عقد جديد بمدة جديدة كاملة</option></select></div>'
    + '</div>'
    + '<div class="form-grid" id="tr_duration_wrap" style="display:none">'
    + '<div class="form-field"><label>نوع المدة</label><select id="tr_duration_type" onchange="toggleTransferDuration(' + fromAptId + ')" style="width:100%;padding:9px 12px;border:1px solid rgba(201,168,76,0.2);border-radius:8px;font-family:inherit;font-size:14px;direction:rtl;background:rgba(255,255,255,0.04);color:#F0F4F8;outline:none;"><option value="months">بالأشهر</option><option value="days">بالأيام</option></select></div>'
    + '<div class="form-field" id="tr_months_div"><label>عدد الأشهر</label><select id="tr_months" onchange="updateTransferEnd(' + fromAptId + ')" style="width:100%;padding:9px 12px;border:1px solid rgba(201,168,76,0.2);border-radius:8px;font-family:inherit;font-size:14px;direction:rtl;background:rgba(255,255,255,0.04);color:#F0F4F8;outline:none;">' + [1,2,3,6,12].map(function(m){return '<option value="'+m+'">'+m+(m===1?' شهر':' أشهر')+'</option>';}).join('') + '</select></div>'
    + '<div class="form-field" id="tr_days_div" style="display:none"><label>عدد الأيام</label><input id="tr_days" type="number" min="1" max="365" value="10" oninput="updateTransferEnd(' + fromAptId + ')" style="width:100%;padding:9px 12px;border:1px solid rgba(201,168,76,0.2);border-radius:8px;font-family:inherit;font-size:14px;direction:rtl;background:rgba(255,255,255,0.04);color:#F0F4F8;outline:none;"></div>'
    + '</div>'
    + '<div class="form-grid">'
    + '<div class="form-field"><label>تاريخ الانتهاء</label><input id="tr_end" readonly style="width:100%;padding:9px 12px;border:1px solid rgba(255,255,255,0.08);border-radius:8px;font-family:inherit;font-size:14px;direction:rtl;background:rgba(255,255,255,0.02);color:#8FA3B1;outline:none;" value="' + old_endDate + '"></div>'
    + '<div class="form-field"><label>الإيجار المستحق للشقة الجديدة (ريال) — يُحدَّد تلقائياً</label><input id="tr_price" type="number" readonly style="width:100%;padding:9px 12px;border:1px solid rgba(201,168,76,0.2);border-radius:8px;font-family:inherit;font-size:14px;direction:rtl;background:rgba(255,255,255,0.02);color:#8FA3B1;outline:none;cursor:not-allowed;"><div id="tr_price_note" style="font-size:11px;color:#E8C96A;margin-top:5px;line-height:1.6;"></div></div>'
    + '<div class="form-field"><label>خصم يدوي (ريال — اختياري)</label><input id="tr_discount" type="number" min="0" value="0" oninput="calcTransferPrice(' + fromAptId + ')" style="width:100%;padding:9px 12px;border:1px solid rgba(61,170,112,0.3);border-radius:8px;font-family:inherit;font-size:14px;direction:rtl;background:rgba(255,255,255,0.04);color:#F0F4F8;outline:none;"></div>'
    + '<div class="form-field"><label>التأمين (ريال)</label><input id="tr_dep" type="number" value="' + (l.deposit||300) + '" style="width:100%;padding:9px 12px;border:1px solid rgba(201,168,76,0.2);border-radius:8px;font-family:inherit;font-size:14px;direction:rtl;background:rgba(255,255,255,0.04);color:#F0F4F8;outline:none;"></div>'
    + '</div>'
    + '<div class="form-field"><label>ملاحظات</label><textarea id="tr_notes" style="width:100%;padding:9px 12px;border:1px solid rgba(201,168,76,0.2);border-radius:8px;font-family:inherit;font-size:14px;direction:rtl;background:rgba(255,255,255,0.04);color:#F0F4F8;outline:none;min-height:60px;resize:vertical;">منقول من شقة ' + fromApt.number + (l.notes ? ' — ' + escHtml(l.notes) : '') + '</textarea></div>'

    + '<div style="display:flex;gap:10px;justify-content:flex-end;margin-top:8px;">'
    + '<button onclick="closeModal()" class="btn-cancel">إلغاء</button>'
    + '<button id="tr_confirm_btn" onclick="confirmTransfer(' + fromAptId + ')" style="padding:10px 24px;border-radius:9px;border:none;background:linear-gradient(135deg,#2C5F8A,#7FB3D9);color:#fff;cursor:pointer;font-weight:800;font-family:inherit;font-size:14px;">🔄 تأكيد النقل</button>'
    + '</div>'
    + '</div>'
  );
}

function toggleTransferDuration(fromAptId) {
  var type = document.getElementById('tr_duration_type').value;
  var mDiv = document.getElementById('tr_months_div');
  var dDiv = document.getElementById('tr_days_div');
  if (mDiv) mDiv.style.display = type==='days' ? 'none' : 'block';
  if (dDiv) dDiv.style.display = type==='days' ? 'block' : 'none';
  updateTransferEnd(fromAptId);
}

// ── التبديل بين "استمرار بنفس المدة المتبقية من العقد الحالي" و"عقد جديد بمدة جديدة" ──
function toggleTransferTermMode(fromAptId) {
  var mode = document.getElementById('tr_term_mode').value;
  var wrap = document.getElementById('tr_duration_wrap');
  if (wrap) wrap.style.display = mode === 'new' ? 'grid' : 'none';
  updateTransferEnd(fromAptId);
}

function updateTransferTarget(fromAptId) {
  var toAptId = parseInt(document.getElementById('tr_to_apt')?.value);
  var apt = APARTMENTS.find(function(a){ return a.id === toAptId; });
  var info = document.getElementById('tr_apt_info');
  if (apt) {
    info.style.display = 'block';
    info.innerHTML = '<b>شقة ' + apt.number + '</b> — ' + apt.type + ' — الطابق: ' + apt.floor + ' — <b style="color:#E8A020">' + apt.price.toLocaleString() + ' ريال/شهر</b>';
  } else {
    info.style.display = 'none';
  }
  calcTransferPrice(fromAptId);
}

function updateTransferEnd(fromAptId) {
  var s = document.getElementById('tr_start')?.value;
  if (!s) return;
  var mode = document.getElementById('tr_term_mode')?.value || 'remaining';
  var old = leases[fromAptId];
  if (mode === 'remaining' && old) {
    document.getElementById('tr_end').value = old.endDate;
  } else {
    var dtype = document.getElementById('tr_duration_type')?.value || 'months';
    if (dtype === 'days') {
      var days = document.getElementById('tr_days')?.value || 10;
      document.getElementById('tr_end').value = addDays(s, days);
    } else {
      var m = document.getElementById('tr_months')?.value || 1;
      document.getElementById('tr_end').value = addMonths(s, m);
    }
  }
  calcTransferPrice(fromAptId);
}

// ── حساب سعر عقد الشقة الجديدة: إما استكمال المدة المتبقية من العقد الحالي، أو مدة جديدة كاملة (بسياسة كيان السعرية للإقامات القصيرة) ──
function calcTransferPrice(fromAptId) {
  var toAptId = parseInt(document.getElementById('tr_to_apt')?.value);
  var apt = APARTMENTS.find(function(a){ return a.id === toAptId; });
  var priceField = document.getElementById('tr_price');
  var noteEl = document.getElementById('tr_price_note');
  if (!apt || !priceField) return;
  var discount = Number(document.getElementById('tr_discount')?.value || 0);
  var mode = document.getElementById('tr_term_mode')?.value || 'remaining';
  var old = leases[fromAptId];
  var calcPrice, label;
  if (mode === 'remaining' && old) {
    var s = document.getElementById('tr_start')?.value || new Date().toISOString().slice(0,10);
    var remDays = Math.round((new Date(old.endDate) - new Date(s)) / 86400000);
    if (remDays < 1) remDays = 1;
    calcPrice = Math.round(apt.price / 30 * remDays);
    label = 'استكمال المدة المتبقية من عقد الشقة السابقة (' + remDays + ' يوم — حتى ' + formatDate(old.endDate) + ')';
  } else {
    var dtype = document.getElementById('tr_duration_type')?.value || 'months';
    if (dtype === 'months') {
      calcPrice = apt.price;
      label = 'السعر الأساسي';
    } else {
      var days = parseInt(document.getElementById('tr_days')?.value) || 10;
      var mult;
      if (days < 10) { mult = 1.5; label = 'أقل من 10 أيام — تعرفة 150%'; }
      else if (days < 25) { mult = 1.25; label = '10-24 يوم — تعرفة 125%'; }
      else { mult = 1.0; label = '25 يوم فأكثر — السعر الأساسي 100%'; }
      calcPrice = Math.round(apt.price / 30 * days * mult);
    }
  }
  var finalPrice = Math.max(0, calcPrice - discount);
  priceField.value = finalPrice;
  if (noteEl) {
    var txt = '💡 ' + label + ' = ' + calcPrice.toLocaleString() + ' ريال';
    if (discount > 0) txt += ' − خصم ' + discount.toLocaleString() + ' = <b style="color:#7ECFA0;">' + finalPrice.toLocaleString() + ' ريال</b>';
    txt += '. تقدر تعدّل السعر يدوياً لو احتجت.';
    noteEl.innerHTML = txt;
  }
}

function calcTransferSourceCost(fromAptId) {
  var l = leases[fromAptId];
  if (!l) return;
  var latest = getLeaseLatestReading(fromAptId);
  var elecIn    = latest ? parseFloat(latest.elec  || 0) : parseFloat(l.elecMeterIn  || 0);
  var waterIn   = latest ? parseFloat(latest.water || 0) : parseFloat(l.waterMeterIn || 0);
  var elecOut   = parseFloat(document.getElementById('tr_src_elec')?.value  || 0);
  var waterOut  = parseFloat(document.getElementById('tr_src_water')?.value || 0);
  var elecPrice  = parseFloat(document.getElementById('tr_eprice')?.value) || getDefaultUtilPrices().elec;
  var waterPrice = parseFloat(document.getElementById('tr_wprice')?.value) || getDefaultUtilPrices().water;
  var FREE_ELEC = 10, FREE_WATER = 2;
  var box = document.getElementById('tr_srcCostBox');
  if (!box) return;
  if (!elecOut && !waterOut) { box.style.display='none'; return; }
  var elecDiff  = Math.max(0, elecOut  - elecIn);
  var waterDiff = Math.max(0, waterOut - waterIn);
  var elecBill  = Math.max(0, elecDiff  - FREE_ELEC)  * elecPrice;
  var waterBill = Math.max(0, waterDiff - FREE_WATER) * waterPrice;
  var total = elecBill + waterBill;
  fillUtilAmounts('tr', elecBill, waterBill);
  box.style.display = 'block';
  box.innerHTML =
    '<div style="font-weight:800;color:#7ECFA0;margin-bottom:8px;">💡 حساب استهلاك الشقة الحالية قبل النقل (بالريال اليمني)</div>'
    + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:12px;margin-bottom:8px;">'
    + '<div style="color:#8FA3B1;">استهلاك كهرباء:</div><div style="color:#F0F4F8;font-weight:700;">' + elecDiff + ' ك.و (مجاني: ' + FREE_ELEC + ')</div>'
    + '<div style="color:#8FA3B1;">مبلغ الكهرباء:</div><div style="color:#E8C96A;font-weight:700;">' + elecBill.toLocaleString() + ' ﷼ي</div>'
    + '<div style="color:#8FA3B1;">استهلاك ماء:</div><div style="color:#F0F4F8;font-weight:700;">' + waterDiff + ' وحدة (مجاني: ' + FREE_WATER + ')</div>'
    + '<div style="color:#8FA3B1;">مبلغ الماء:</div><div style="color:#E8C96A;font-weight:700;">' + waterBill.toLocaleString() + ' ﷼ي</div>'
    + '</div>'
    + '<div style="font-size:15px;font-weight:800;color:#7ECFA0;border-top:1px solid rgba(61,170,112,0.3);padding-top:8px;">الإجمالي: ' + total.toLocaleString() + ' ريال يمني</div>';
}

async function confirmTransfer(fromAptId) {
  var old = leases[fromAptId];
  if (!old) { closeModal(); return; }
  var toAptId = parseInt(document.getElementById('tr_to_apt')?.value);
  if (!toAptId) { alert('يرجى اختيار الشقة المنقول إليها أولاً'); return; }
  if (leases[toAptId]) { alert('⛔ الشقة المختارة لم تعد شاغرة — اختر شقة أخرى'); return; }
  var toApt = APARTMENTS.find(function(a){ return a.id === toAptId; });
  var fromApt = APARTMENTS.find(function(a){ return a.id === fromAptId; });

  // 1) تحقق قراءة الخروج من الشقة الحالية (نفس منطق الإخلاء — يرفض أي رجوع للخلف بالعداد)
  var elecOut  = document.getElementById('tr_src_elec')?.value  || '';
  var waterOut = document.getElementById('tr_src_water')?.value || '';
  var latestSrc = getLeaseLatestReading(fromAptId);
  var elecInSrc  = latestSrc ? parseFloat(latestSrc.elec  || 0) : parseFloat(old.elecMeterIn  || 0);
  var waterInSrc = latestSrc ? parseFloat(latestSrc.water || 0) : parseFloat(old.waterMeterIn || 0);
  if (elecOut !== '' && parseFloat(elecOut) < elecInSrc) {
    alert('⛔ خطأ: قراءة الكهرباء عند الخروج من شقة ' + fromApt.number + ' (' + elecOut + ') أقل من القراءة المرجعية (' + elecInSrc + '). عداد الكهرباء لا يمكن أن يرجع للخلف — تحقق من الرقم.');
    return;
  }
  if (waterOut !== '' && parseFloat(waterOut) < waterInSrc) {
    alert('⛔ خطأ: قراءة الماء عند الخروج من شقة ' + fromApt.number + ' (' + waterOut + ') أقل من القراءة المرجعية (' + waterInSrc + '). عداد الماء لا يمكن أن يرجع للخلف — تحقق من الرقم.');
    return;
  }

  // 2) تحقق قراءة الدخول للشقة الجديدة (إجبارية + لا يمكن أن ترجع للخلف عن آخر قراءة مسجّلة لتلك الشقة)
  var elecIn  = document.getElementById('tr_dst_elec')?.value  || '';
  var waterIn = document.getElementById('tr_dst_water')?.value || '';
  if (!elecIn || !waterIn) { alert('يرجى إدخال قراءة عداد الكهرباء والماء عند الدخول للشقة الجديدة — إجبارية لإصدار العقد'); return; }
  var latestDst = getLatestMeterReading(toAptId);
  var lastElecDst = latestDst ? parseFloat(latestDst.elec || 0) : null;
  var lastWaterDst = latestDst ? parseFloat(latestDst.water || 0) : null;
  if (lastElecDst === null) {
    var histArrDst = (history[toAptId] || []).slice().sort(function(a,b){ return new Date(b.endedAt||b.endDate) - new Date(a.endedAt||a.endDate); });
    if (histArrDst.length && histArrDst[0].elecMeterOut) lastElecDst = parseFloat(histArrDst[0].elecMeterOut);
    if (histArrDst.length && histArrDst[0].waterMeterOut) lastWaterDst = parseFloat(histArrDst[0].waterMeterOut);
  }
  if (lastElecDst !== null && parseFloat(elecIn) < lastElecDst) {
    alert('⛔ خطأ: قراءة الكهرباء المدخلة للشقة الجديدة (' + elecIn + ') أقل من آخر قراءة مسجّلة لهذه الشقة (' + lastElecDst + '). عداد الكهرباء لا يمكن أن يرجع للخلف.');
    return;
  }
  if (lastWaterDst !== null && parseFloat(waterIn) < lastWaterDst) {
    alert('⛔ خطأ: قراءة الماء المدخلة للشقة الجديدة (' + waterIn + ') أقل من آخر قراءة مسجّلة لهذه الشقة (' + lastWaterDst + '). عداد الماء لا يمكن أن يرجع للخلف.');
    return;
  }

  // 3) إعادة حساب إيجار الشقة الحالية تلقائياً لو النقل صار قبل اكتمال المدة المخطط لها
  var vacateDate = new Date();
  var startD = new Date(old.startDate);
  var plannedEnd = new Date(old.endDate);
  var actualDays = Math.round((vacateDate - startD) / 86400000);
  var finalPrice = Number(old.price);
  var priceNote = '';
  if (vacateDate < plannedEnd && actualDays > 0 && actualDays < 30) {
    var basePrice = fromApt ? fromApt.price : old.price;
    var recalced = Math.round(basePrice / 30 * actualDays);
    if (recalced !== finalPrice) {
      finalPrice = recalced;
      priceNote = '\n\n⚠️ نقل قبل اكتمال مدة العقد في شقة ' + fromApt.number + ' (' + actualDays + ' يوم فعلي بدل الشهر الكامل) — تم تصحيح الإيجار المستحق تلقائياً من ' + Number(old.price).toLocaleString() + ' إلى ' + finalPrice.toLocaleString() + ' ريال.';
    }
  }

  var newStart   = document.getElementById('tr_start')?.value || vacateDate.toISOString().slice(0,10);
  var newEnd     = document.getElementById('tr_end')?.value;
  var newPrice   = document.getElementById('tr_price')?.value;
  var newDeposit = document.getElementById('tr_dep')?.value || old.deposit || 300;
  var newNotes   = document.getElementById('tr_notes')?.value || '';
  var termMode   = document.getElementById('tr_term_mode')?.value || 'remaining';
  var termNote   = '';
  var newMonths;
  if (termMode === 'remaining') {
    var remDaysFinal = Math.round((new Date(newEnd) - new Date(newStart)) / 86400000);
    newMonths = (remDaysFinal > 0 ? remDaysFinal : 1) + 'd';
    termNote = '\n\nسيستمر النزيل في الشقة الجديدة بنفس مدته المتبقية من عقد شقة ' + fromApt.number + ' — حتى ' + newEnd + '.';
  } else {
    var dtype = document.getElementById('tr_duration_type')?.value || 'months';
    newMonths = dtype === 'days' ? (document.getElementById('tr_days')?.value + 'd') : document.getElementById('tr_months')?.value;
  }

  if (!newPrice || !toApt) { alert('يرجى التأكد من اختيار الشقة الجديدة وضبط مدة العقد قبل التأكيد'); return; }

  if (!confirm('هل تريد فعلاً نقل النزيل "' + (old.tenantName||'') + '" من شقة ' + fromApt.number + ' إلى شقة ' + toApt.number + '؟' + termNote + priceNote)) return;

  var trPrices = readUtilPrices('tr');
  if (!trPrices) return;
  var confirmBtn = document.getElementById('tr_confirm_btn');
  if (confirmBtn) { confirmBtn.disabled = true; confirmBtn.textContent = '⏳ جارِ الحفظ على السحابة...'; }

  var vNow = new Date();
  var trNum = function(v) { return v != null && v !== '' ? parseFloat(v) : null; };
  // إغلاق الشقة الحالية في السجل التاريخي (نفس منطق الإخلاء تماماً)
  var trHist = { ...old,
    price: finalPrice,
    endedAt: vNow.toISOString(), reason: 'نقل لشقة أخرى',
    elecMeterOut: elecOut,
    waterMeterOut: waterOut,
    elecPrice: trPrices.elec, waterPrice: trPrices.water,
    elecAmount: trPrices.elecAmt, waterAmount: trPrices.waterAmt,
    recordId: generateRecordId(fromAptId, old.startDate, old.endDate)
  };
  // عقد جديد لنفس النزيل في الشقة الجديدة (بياناته + تقييمه + قراءة دخول جديدة + رقم عقد جديد)
  var contractNum = peekContractNum(); // لا يُستهلك الرقم إلا بعد نجاح الحفظ
  var trLease = {
    aptId: toAptId,
    tenantName: old.tenantName,
    tenantId: old.tenantId,
    tenantIdType: old.tenantIdType || 'بطاقة شخصية',
    tenantPhone: old.tenantPhone || '',
    nationality: old.nationality || '',
    companions: old.companions || 0,
    deposit: newDeposit,
    startDate: newStart,
    months: newMonths,
    endDate: newEnd,
    price: newPrice,
    notes: newNotes,
    contractNum: contractNum,
    rentedAt: vNow.toISOString(),
    elecMeterIn: elecIn,
    waterMeterIn: waterIn,
    tenantRating: old.tenantRating,
    ratingNote: old.ratingNote
  };
  var rpcFrom = {
    record_id: trHist.recordId, tenant_name: old.tenantName, tenant_id: old.tenantId || '',
    tenant_id_type: old.tenantIdType || 'بطاقة شخصية', tenant_phone: old.tenantPhone || '',
    nationality: old.nationality || '', companions: parseInt(old.companions) || 0,
    deposit: parseFloat(old.deposit) || 300, start_date: old.startDate || null, end_date: old.endDate || null,
    duration: String(old.months || '1'), price: parseFloat(finalPrice) || 0, reason: 'نقل لشقة أخرى', notes: old.notes || '',
    contract_num: old.contractNum || null, elec_meter_in: old.elecMeterIn || null, water_meter_in: old.waterMeterIn || null,
    elec_meter_out: elecOut || null, water_meter_out: waterOut || null,
    tenant_rating: old.tenantRating || 'ok', rating_note: old.ratingNote || '',
    ended_at: trHist.endedAt, is_renewal: !!old.isRenewal,
    elec_price: trNum(trPrices.elec), water_price: trNum(trPrices.water),
    elec_amount: trNum(trPrices.elecAmt), water_amount: trNum(trPrices.waterAmt)
  };
  var rpcTo = {
    tenant_name: old.tenantName, tenant_id: old.tenantId || '', tenant_id_type: old.tenantIdType || 'بطاقة شخصية',
    tenant_phone: old.tenantPhone || '', nationality: old.nationality || '',
    companions: parseInt(old.companions) || 0, deposit: parseFloat(newDeposit) || 300,
    start_date: newStart || null, end_date: newEnd || null, duration: String(newMonths || '1'),
    price: parseFloat(newPrice) || 0, notes: newNotes || '', contract_num: contractNum,
    rented_at: trLease.rentedAt, elec_meter_in: elecIn || null, water_meter_in: waterIn || null,
    tenant_rating: old.tenantRating || 'ok', rating_note: old.ratingNote || ''
  };
  var rpcMeter = (elecOut || waterOut) ? {
    year: vNow.getFullYear(), month: vNow.getMonth() + 1,
    elec: trNum(elecOut), water: trNum(waterOut), recorded_at: vNow.toISOString()
  } : null;

  try {
    // لا نبدأ والطابور فيه تعديلات قديمة
    await saveDataSync();
    await kayanFlush();
    await supaRequest('rpc/transfer_lease', { method: 'POST',
      body: { p_from_apt: String(fromAptId), p_to_apt: String(toAptId), p_hist: rpcFrom, p_lease: rpcTo, p_meter: rpcMeter } });
  } catch (e) {
    console.error('transfer save error:', e);
    if (confirmBtn) { confirmBtn.disabled = false; confirmBtn.textContent = '🔄 تأكيد النقل'; }
    alert('⛔ لم يتم النقل ولم يُحفظ أي شيء. تحقق من الاتصال بالإنترنت ثم اضغط «تأكيد النقل» مرة أخرى. وإن تكرر الفشل فقد تكون الشقة الجديدة مشغولة على جهاز آخر.');
    return;
  }
  // نجح على السحابة: حدّث نسخة الجهاز
  getNextContractNum();
  if (!history[fromAptId]) history[fromAptId] = [];
  history[fromAptId].push(trHist);
  delete leases[fromAptId];
  leases[toAptId] = trLease;
  localStorage.setItem("kayan_leases", JSON.stringify(leases));
  localStorage.setItem("kayan_history", JSON.stringify(history));
  if (elecOut || waterOut) {
    meterReadings[meterKey(fromAptId, vNow.getFullYear(), vNow.getMonth()+1)] = { elec: elecOut, water: waterOut, recordedAt: vNow.toISOString() };
    localStorage.setItem('kayan_meters', JSON.stringify(meterReadings));
  }
  logActivity('نقل نزيل لشقة أخرى', (old.tenantName||'') + ' — من شقة ' + fromApt.number + ' إلى شقة ' + toApt.number + (priceNote ? ' (تصحيح سعر تلقائي)' : ''));
  render();
  closeModal();
  printContract(toAptId, true);
}

