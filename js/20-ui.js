// ── مساعدات ──
function formatDate(d) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("ar-YE", { year:"numeric", month:"short", day:"numeric" });
}

// ── طباعة وإرسال العقد ──
function printAndSendContract(aptId) {
  var apt = APARTMENTS.find(a => a.id === aptId);
  var l = leases[aptId];
  if (!l) return;
  openModal('🖨 طباعة وإرسال العقد — شقة ' + apt.number,
    '<div style="direction:rtl;">'
    + '<div style="background:rgba(61,170,112,0.08);border:1px solid rgba(61,170,112,0.2);border-radius:10px;padding:14px;margin-bottom:16px;">'
    + '<div style="font-weight:800;color:#7ECFA0;margin-bottom:10px;">خطوات إرسال العقد عبر واتساب:</div>'
    + '<div style="font-size:13px;color:#F0F4F8;line-height:2;">'
    + '<b style="color:#E8C96A;">١.</b> اضغط "طباعة" أدناه — بتفتح لك شاشة الطباعة تلقائياً<br>'
    + '<b style="color:#E8C96A;">٢.</b> غيّر الوجهة من "طابعة" إلى <b>"حفظ كـ PDF"</b> واضغط حفظ<br>'
    + '<b style="color:#E8C96A;">٣.</b> افتح تطبيق "الملفات" → مجلد Downloads → افتح الملف المحفوظ وشاركه لواتساب من هناك'
    + '</div></div>'
    + '<div style="display:flex;gap:10px;justify-content:flex-end;">'
    + '<button onclick="closeModal()" class="btn-cancel">إلغاء</button>'
    + `<button onclick="closeModal();printContract(${aptId})" style="padding:10px 18px;border-radius:9px;border:none;background:linear-gradient(135deg,#2D8A5E,#1B5E3B);color:#fff;cursor:pointer;font-weight:800;font-family:inherit;font-size:13px;">🖨 طباعة</button>`
    + '</div></div>'
  );
}

// ── نوع الهوية ورقمها ──
const ID_TYPES = ['بطاقة شخصية','جواز سفر','أخرى'];
function idTypeOptionsHtml(selectedType) {
  var type = selectedType || ID_TYPES[0];
  return ID_TYPES.map(function(t) {
    return '<option value="'+t+'"'+(t===type?' selected':'')+'>'+t+'</option>';
  }).join('');
}
// HTML لحقل نوع الهوية + رقم الهوية معاً
function idFieldHtml(selectId, inputId, existingType, existingId, warnBoxId, inline) {
  var selStyle = inline
    ? 'flex:0 0 120px;padding:9px 6px;border:1px solid rgba(201,168,76,0.2);border-radius:8px;font-family:inherit;font-size:13px;direction:rtl;background:rgba(255,255,255,0.04);color:#F0F4F8;outline:none;'
    : 'flex:0 0 120px;';
  var inpStyle = inline
    ? 'flex:1;min-width:0;padding:9px 12px;border:1px solid rgba(201,168,76,0.2);border-radius:8px;font-family:inherit;font-size:14px;direction:rtl;background:rgba(255,255,255,0.04);color:#F0F4F8;outline:none;'
    : 'flex:1;min-width:0;';
  var onInput = warnBoxId ? ' oninput="checkTenantRating(this.value,\''+warnBoxId+'\')"' : '';
  return '<div class="form-field"><label>الهوية *</label>'
    + '<div style="display:flex;gap:6px;">'
    + '<select id="'+selectId+'" style="'+selStyle+'">'+idTypeOptionsHtml(existingType)+'</select>'
    + '<input id="'+inputId+'" value="'+escHtml((existingId||''))+'" placeholder="رقم الهوية"'+onInput+' style="'+inpStyle+'">'
    + '</div></div>';
}

// ── أكواد الدول لحقل رقم الجوال ──
const COUNTRY_CODES = [
  {code:'967', flag:'🇾🇪', name:'اليمن'},
  {code:'966', flag:'🇸🇦', name:'السعودية'},
  {code:'965', flag:'🇰🇼', name:'الكويت'},
  {code:'974', flag:'🇶🇦', name:'قطر'},
  {code:'973', flag:'🇧🇭', name:'البحرين'},
  {code:'1',   flag:'🇺🇸', name:'أمريكا'}
];
function countryCodeOptionsHtml(selectedCode) {
  return COUNTRY_CODES.map(function(c) {
    return '<option value="'+c.code+'"'+(c.code===selectedCode?' selected':'')+'>'+c.flag+' +'+c.code+' '+c.name+'</option>';
  }).join('');
}
// يستخرج كود الدولة والرقم المحلي من رقم مخزّن مسبقاً (للتعديل/التجديد)
function splitPhoneNumber(phone) {
  var digits = String(phone||'').replace(/[^0-9]/g,'');
  if (digits.startsWith('00')) digits = digits.slice(2);
  for (var i=0;i<COUNTRY_CODES.length;i++) {
    var c = COUNTRY_CODES[i].code;
    if (digits.startsWith(c) && digits.length > c.length) {
      return {code:c, number: digits.slice(c.length)};
    }
  }
  if (digits.startsWith('0')) digits = digits.slice(1);
  return {code:'967', number: digits};
}
// يبني رقم الجوال الكامل (كود الدولة + الرقم المحلي) للتخزين
function buildPhoneNumber(code, number) {
  var digits = String(number||'').replace(/[^0-9]/g,'');
  if (digits.startsWith('0')) digits = digits.slice(1);
  if (!digits) return '';
  return (code||'967') + digits;
}
// HTML لحقل رقم الجوال مع قائمة اختيار كود الدولة
function phoneFieldHtml(selectId, inputId, existingPhone, inline) {
  var parsed = splitPhoneNumber(existingPhone);
  var selStyle = inline
    ? 'flex:0 0 150px;padding:9px 6px;border:1px solid rgba(201,168,76,0.2);border-radius:8px;font-family:inherit;font-size:13px;direction:rtl;background:rgba(255,255,255,0.04);color:#F0F4F8;outline:none;'
    : 'flex:0 0 150px;';
  var inpStyle = inline
    ? 'flex:1;min-width:0;padding:9px 12px;border:1px solid rgba(201,168,76,0.2);border-radius:8px;font-family:inherit;font-size:14px;direction:rtl;background:rgba(255,255,255,0.04);color:#F0F4F8;outline:none;'
    : 'flex:1;min-width:0;';
  return '<div class="form-field"><label>رقم الجوال</label>'
    + '<div style="display:flex;gap:6px;">'
    + '<select id="'+selectId+'" style="'+selStyle+'">'+countryCodeOptionsHtml(parsed.code)+'</select>'
    + '<input id="'+inputId+'" value="'+escHtml(parsed.number)+'" placeholder="7xxxxxxxx" style="'+inpStyle+'">'
    + '</div></div>';
}

// ── التحقق من تقييم النزيل السابق عبر رقم الهوية ──
function checkTenantRating(idVal, warnBoxId) {
  var id = String(idVal || '').trim();
  var box = document.getElementById(warnBoxId);
  if (!box) return;
  if (!id) { box.style.display = 'none'; return; }
  var found = null;
  Object.values(leases).forEach(function(l) {
    if (!found && String(l.tenantId || '').trim() === id && l.tenantRating === 'bad') found = l;
  });
  Object.keys(history).forEach(function(aptId) {
    (history[aptId] || []).forEach(function(h) {
      if (!found && String(h.tenantId || '').trim() === id && h.tenantRating === 'bad') found = h;
    });
  });
  if (found) {
    box.style.display = 'block';
    box.innerHTML = '⚠️ <b>تنبيه:</b> نزيل سابق بهذا رقم الهوية ("' + escHtml(found.tenantName || '') + '") مُسجَّل بتقييم <b>غير مقبول</b>'
      + (found.ratingNote ? ' — ' + escHtml(found.ratingNote) : '');
  } else {
    box.style.display = 'none';
  }
}

// ── إرسال استبيان رضا النزيل عبر واتساب ──
const SURVEY_FORM_URL = "https://forms.gle/FC9hJ3Ybx4i4jPmx5";
function formatWhatsAppNumber(phone) {
  var digits = String(phone || '').replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('967')) return digits;
  if (digits.startsWith('0')) digits = digits.slice(1);
  if (digits.length >= 10) return digits;
  return '967' + digits;
}
function sendSurvey(tenantName, phone) {
  var num = formatWhatsAppNumber(phone);
  if (!num) { alert('رقم جوال النزيل غير مسجّل'); return; }
  var msg = 'مرحباً ' + (tenantName||'') + '،\n'
    + 'شكراً لإقامتك معنا في كيان للشقق المفروشة 🏠\n'
    + 'نقدّر آراءك ونسعى دائماً لتحسين خدماتنا.\n'
    + 'يسعدنا تعبئة استبيان قصير عن تجربتك:\n'
    + SURVEY_FORM_URL;
  logActivity('إرسال استبيان', 'للنزيل: ' + (tenantName||''));
  window.open('https://wa.me/' + num + '?text=' + encodeURIComponent(msg), '_blank');
}

// ── بطاقة تسليم الشقة (إرسال عبر واتساب بدل المستند الورقي) ──
function sendHandoverCard(aptId) {
  var apt = APARTMENTS.find(a => a.id === aptId);
  var l = leases[aptId];
  if (!l) return;
  var num = formatWhatsAppNumber(l.tenantPhone);
  if (!num) { alert('رقم جوال النزيل غير مسجّل'); return; }
  openModal('📤 إرسال بطاقة التسليم — شقة ' + apt.number,
    '<div style="direction:rtl">'
    + '<div style="background:rgba(61,170,112,0.08);border:1px solid rgba(61,170,112,0.2);border-radius:10px;padding:12px 14px;margin-bottom:14px;font-size:12px;color:#8FA3B1;line-height:1.8;">'
    + '<b style="color:#7ECFA0;">الرسالة التي ستُرسل:</b><br>'
    + 'مرحباً <b>' + escHtml((l.tenantName||'')) + '</b>،<br>'
    + 'نؤكد استلامكم لشقة رقم <b>' + apt.number + '</b> بتاريخ ' + formatDate(l.startDate) + '<br>'
    + '⚡ كهرباء: <b>' + escHtml((l.elecMeterIn||'—')) + '</b> ك.و &nbsp; 💧 ماء: <b>' + escHtml((l.waterMeterIn||'—')) + '</b> وحدة<br>'
    + 'تم التسليم بحالة جيدة عموماً (الأجهزة الكهربائية، الفرش، غرفة النوم، الصالة، والمطبخ).'
    + '</div>'
    + '<div class="form-field"><label>ملاحظات إضافية (اختياري) — مثال: التكييف يصدر صوتاً مرتفعاً</label>'
    + '<textarea id="handover_notes" rows="3" placeholder="اكتب أي ملاحظة على حالة الشقة هنا..." style="width:100%;padding:9px 12px;border:1px solid rgba(201,168,76,0.2);border-radius:8px;font-family:inherit;font-size:13px;direction:rtl;background:rgba(255,255,255,0.04);color:#F0F4F8;outline:none;resize:vertical;"></textarea>'
    + '</div>'
    + '<div style="display:flex;gap:10px;justify-content:flex-end;margin-top:8px;">'
    + '<button onclick="closeModal()" class="btn-cancel">إلغاء</button>'
    + '<button onclick="confirmSendHandover(' + aptId + ')" style="padding:10px 24px;border-radius:9px;border:none;background:linear-gradient(135deg,#25D366,#128C7E);color:#fff;cursor:pointer;font-weight:800;font-family:inherit;font-size:14px;">📤 إرسال واتساب</button>'
    + '</div></div>'
  );
}
function confirmSendHandover(aptId) {
  var apt = APARTMENTS.find(a => a.id === aptId);
  var l = leases[aptId];
  var num = formatWhatsAppNumber(l.tenantPhone);
  var notes = (document.getElementById('handover_notes')?.value || '').trim();
  var msg = 'مرحباً ' + (l.tenantName||'') + '،\n'
    + 'نؤكد استلامكم لشقة رقم ' + apt.number + ' بتاريخ ' + formatDate(l.startDate) + '.\n\n'
    + '⚡ قراءة عداد الكهرباء عند الاستلام: ' + (l.elecMeterIn || '—') + ' ك.و\n'
    + '💧 قراءة عداد الماء عند الاستلام: ' + (l.waterMeterIn || '—') + ' وحدة\n\n'
    + 'تم تسليم الشقة بحالة جيدة عموماً (الأجهزة الكهربائية، الفرش، غرفة النوم، الصالة، والمطبخ).'
    + (notes ? '\n\n⚠️ ملاحظات عند التسليم: ' + notes : '')
    + '\n\nنتمنى لكم إقامة طيبة معنا في كيان للشقق المفروشة 🏠';
  closeModal();
  logActivity('إرسال بطاقة تسليم', 'شقة ' + aptId + ' — ' + (l.tenantName||'') + (notes ? ' — ملاحظة: ' + notes : ''));
  window.open('https://wa.me/' + num + '?text=' + encodeURIComponent(msg), '_blank');
}

function addMonths(dateStr, n) {
  const d = new Date(dateStr);
  d.setMonth(d.getMonth() + Number(n));
  return d.toISOString().slice(0, 10);
}
function daysUntil(dateStr) {
  if (!dateStr) return null;
  return Math.ceil((new Date(dateStr) - new Date()) / 86400000);
}
function isExpiringSoon(dateStr) {
  const d = daysUntil(dateStr);
  return d !== null && d >= 0 && d <= 7;
}
function isExpired(dateStr) {
  return dateStr && new Date(dateStr) < new Date();
}
function aptStatus(apt) {
  const l = leases[apt.id];
  if (!l) return "vacant";
  if (isExpired(l.endDate)) return "expired";
  if (isExpiringSoon(l.endDate)) return "expiring";
  return "occupied";
}

// ── بناء الواجهة ──
function render() {
  renderAlerts();
  renderStats();
  renderGrid();
  renderHistory();
  updateBellNotifications();
  updateRoleBadge();
  // إخفاء تبويب التقارير عن الموظف (إحصائيات مالية حساسة)
  var reportsTabBtn = document.getElementById('tab-btn-reports');
  if (reportsTabBtn) reportsTabBtn.style.display = isOwner() ? '' : 'none';
}

function renderAlerts() {
  const c = document.getElementById("alertsContainer");
  let html = "";
  APARTMENTS.forEach(a => {
    const l = leases[a.id];
    if (!l) return;
    if (isExpired(l.endDate)) {
      html += `<div class="alert alert-red">⚠️ انتهى عقد شقة ${a.number} — ${escHtml(l.tenantName)} <span class="badge badge-red">منتهٍ</span></div>`;
    } else if (isExpiringSoon(l.endDate)) {
      html += `<div class="alert alert-yellow">🔔 ينتهي عقد شقة ${a.number} خلال ${daysUntil(l.endDate)} يوم — ${escHtml(l.tenantName)} <span class="badge badge-yellow">قريب</span></div>`;
    }
  });
  c.innerHTML = html;
}

// ── بانر تذكير العقود المنتهية/القريبة عند الدخول ──
function showExpiryReminderPopup() {
  // مرة واحدة فقط لكل جلسة دخول
  if (sessionStorage.getItem('kayan_expiry_popup_shown')) return;

  var expiring = [], expired = [];
  APARTMENTS.forEach(function(a) {
    var l = leases[a.id];
    if (!l) return;
    if (isExpired(l.endDate)) {
      expired.push({ num: a.number, aptId: a.id, name: l.tenantName, endDate: l.endDate });
    } else if (isExpiringSoon(l.endDate)) {
      expiring.push({ num: a.number, aptId: a.id, name: l.tenantName, days: daysUntil(l.endDate), endDate: l.endDate });
    }
  });

  if (!expired.length && !expiring.length) return;
  sessionStorage.setItem('kayan_expiry_popup_shown', '1');

  var rows = ''
    + expired.map(function(e){ return '<div class="exp-popup-row exp-popup-red" onclick="goToApt('+e.aptId+')">'
        + '<span>⚠️ شقة ' + e.num + ' — ' + escHtml(e.name) + '</span>'
        + '<span class="exp-popup-badge exp-popup-badge-red">منتهٍ</span></div>'; }).join('')
    + expiring.map(function(e){ return '<div class="exp-popup-row exp-popup-yellow" onclick="goToApt('+e.aptId+')">'
        + '<span>🔔 شقة ' + e.num + ' — ' + escHtml(e.name) + '</span>'
        + '<span class="exp-popup-badge exp-popup-badge-yellow">' + e.days + ' يوم</span></div>'; }).join('');

  var overlay = document.createElement('div');
  overlay.id = 'expiryPopupOverlay';
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;';
  overlay.innerHTML = '<div style="background:#172B3C;border:1px solid rgba(201,168,76,0.4);border-radius:18px;max-width:480px;width:100%;max-height:80vh;overflow-y:auto;padding:22px;box-shadow:0 20px 60px rgba(0,0,0,0.5);">'
    + '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;">'
    + '<div style="font-weight:800;color:#E8C96A;font-size:16px;">⏰ تذكير بالعقود</div>'
    + '<button onclick="document.getElementById(\'expiryPopupOverlay\').remove()" style="background:none;border:none;color:#8FA3B1;font-size:20px;cursor:pointer;">✕</button>'
    + '</div>'
    + '<div style="font-size:12px;color:#8FA3B1;margin-bottom:14px;">' + (expired.length ? expired.length + ' عقد منتهٍ' : '') + (expired.length && expiring.length ? ' — ' : '') + (expiring.length ? expiring.length + ' عقد قريب الانتهاء' : '') + '</div>'
    + '<div style="display:flex;flex-direction:column;gap:8px;">' + rows + '</div>'
    + '<button onclick="document.getElementById(\'expiryPopupOverlay\').remove()" style="margin-top:18px;width:100%;padding:11px;background:linear-gradient(135deg,#C9A84C,#E8C96A);color:#0D1B2A;border:none;border-radius:10px;font-family:inherit;font-size:13px;font-weight:800;cursor:pointer;">حسناً</button>'
    + '</div>';
  document.body.appendChild(overlay);
}

function goToApt(aptId) {
  document.getElementById('expiryPopupOverlay')?.remove();
  switchTab('dashboard');
  setTimeout(function() {
    var card = document.querySelector('[data-apt-id="' + aptId + '"]');
    if (card) {
      card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      card.style.outline = '3px solid #E8C96A';
      setTimeout(function(){ card.style.outline = ''; }, 2500);
    }
  }, 100);
}

function renderStats() {
  const occupied = APARTMENTS.filter(a => leases[a.id]);
  const vacant   = APARTMENTS.filter(a => !leases[a.id]);
  const expiring = occupied.filter(a => isExpiringSoon(leases[a.id]?.endDate));
  const revenue  = occupied.reduce((s, a) => s + Number(leases[a.id]?.price || 0), 0);
  const now2 = new Date();
  const needsFollowupList = occupied.filter(function(a) {
    var l = leases[a.id];
    if (!l || !l.isRenewal) return false;
    var st = getPaymentStatus(a.id, now2.getFullYear(), now2.getMonth()+1, l.startDate);
    return !(st && st.paid);
  });
  var statCards = [
    { icon:"🏢", val: APARTMENTS.length, label:"إجمالي الشقق",    color:"#2C5F8A" },
    { icon:"👤", val: occupied.length,   label:"مؤجرة",           color:"#2D8A5E" },
    { icon:"🔑", val: vacant.length,     label:"شاغرة",           color:"#6B7A8D" },
    { icon:"⏰", val: expiring.length,   label:"تنتهي قريباً",    color:"#E8A020" },
  ];
  if (needsFollowupList.length > 0) {
    statCards.push({ icon:"⚠️", val: needsFollowupList.length, label:"مجدِّدون يحتاجون متابعة", color:"#E05252" });
  }
  if (isOwner()) {
    statCards.push({ icon:"💰", val: revenue.toLocaleString()+" ﷼", label:"الإيراد الشهري", color:"#E8C96A" });
  }
  document.getElementById("statsContainer").innerHTML = statCards.map(s => `<div class="stat-card">
    <div class="stat-icon">${s.icon}</div>
    <div class="stat-value" style="color:${s.color}">${s.val}</div>
    <div class="stat-label">${s.label}</div>
  </div>`).join("");
  setTimeout(renderDashboardCharts, 100);
}

function drawDonut(canvasId, val, total, color, emptyColor) {
  var canvas = document.getElementById(canvasId);
  if (!canvas) return;
  var ctx = canvas.getContext('2d');
  var cx = canvas.width/2, cy = canvas.height/2, r = 60, w = 18;
  ctx.clearRect(0,0,canvas.width,canvas.height);
  // background
  ctx.beginPath(); ctx.arc(cx,cy,r,0,2*Math.PI);
  ctx.strokeStyle = emptyColor||'rgba(255,255,255,0.08)'; ctx.lineWidth=w; ctx.stroke();
  // value
  if (total > 0) {
    var angle = (val/total)*2*Math.PI;
    ctx.beginPath(); ctx.arc(cx,cy,r,-Math.PI/2,-Math.PI/2+angle);
    ctx.strokeStyle = color; ctx.lineWidth=w; ctx.lineCap='round'; ctx.stroke();
  }
  // center text
  ctx.fillStyle='#F0F4F8'; ctx.font='bold 22px Arial'; ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillText(total>0 ? Math.round((val/total)*100)+'%' : '0%', cx, cy);
}

function drawBars(canvasId, labels, values, color) {
  var canvas = document.getElementById(canvasId);
  if (!canvas) return;
  var ctx = canvas.getContext('2d');
  var W = canvas.offsetWidth || 300;
  canvas.width = W; canvas.height = 120;
  ctx.clearRect(0,0,W,120);
  if (!values.length) return;
  var max = Math.max(...values, 1);
  var barW = Math.floor((W - 40) / values.length) - 6;
  var pad = 20;
  values.forEach(function(v, i) {
    var x = pad + i * ((W-40)/values.length);
    var h = Math.round((v/max) * 80);
    var y = 95 - h;
    // bar
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x, y, barW, h, 4) : ctx.rect(x, y, barW, h);
    ctx.fill();
    // label
    ctx.fillStyle = '#8FA3B1'; ctx.font = '10px Arial'; ctx.textAlign='center';
    ctx.fillText(labels[i], x+barW/2, 110);
    // value
    if (v > 0) {
      ctx.fillStyle = '#E8C96A'; ctx.font = 'bold 9px Arial';
      ctx.fillText(v>999 ? Math.round(v/1000)+'k' : v, x+barW/2, y-4);
    }
  });
}

function row_(label, val, color) {
  return '<div style="display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-bottom:1px solid rgba(255,255,255,0.07);">'
    +'<span style="font-size:12px;color:#8FA3B1;">'+label+'</span>'
    +'<span style="font-size:15px;font-weight:800;color:'+color+';">'+val+'</span>'
    +'</div>';
}

function renderDashboardCharts() {
  // دائرة الإشغال
  var occupied = APARTMENTS.filter(a => leases[a.id]).length;
  var total = APARTMENTS.length;
  drawDonut('occupancyChart', occupied, total, '#2D8A5E', 'rgba(255,255,255,0.06)');
  var ol = document.getElementById('occupancyLabel');
  if (ol) ol.textContent = occupied + ' مؤجرة من ' + total;

  // دائرة السداد
  var now = new Date(); var y = now.getFullYear(), m = now.getMonth()+1;
  var occ = APARTMENTS.filter(a => leases[a.id]);
  var paid = occ.filter(a => { var st=getPaymentStatus(a.id,y,m,leases[a.id].startDate); return st&&st.paid; }).length;
  drawDonut('paymentChart', paid, occ.length, '#C9A84C', 'rgba(255,255,255,0.06)');
  var pl = document.getElementById('paymentLabel');
  if (pl) pl.textContent = occ.length>0 ? paid+' سدّد من '+occ.length : 'لا يوجد نزلاء';

  // ملخص الشهر الحالي
  var now = new Date(); var y = now.getFullYear(), m = now.getMonth()+1;
  var occ = APARTMENTS.filter(a => leases[a.id]);
  var totalRent = occ.reduce((s,a) => s + Number(leases[a.id]?.price||0), 0);
  var paidList = occ.filter(a => { var st=getPaymentStatus(a.id,y,m,leases[a.id].startDate); return st&&st.paid; });
  var unpaidList = occ.filter(a => { var st=getPaymentStatus(a.id,y,m,leases[a.id].startDate); return !(st&&st.paid); });
  var paidRent = paidList.reduce((s,a) => s + Number(leases[a.id]?.price||0), 0);
  var unpaidRent = unpaidList.reduce((s,a) => s + Number(leases[a.id]?.price||0), 0);

  // مستحقات الكهرباء والماء
  var elecTotal = 0, waterTotal = 0;
  var elecRate = parseFloat(localStorage.getItem('kayan_elec_rate')||'0.5');
  var waterRate = parseFloat(localStorage.getItem('kayan_water_rate')||'160');
  var freeElec = parseFloat(localStorage.getItem('kayan_free_elec')||'10');
  var freeWater = parseFloat(localStorage.getItem('kayan_free_water')||'2');
  occ.forEach(function(a) {
    var mr = getMeterReading(a.id, y, m);
    if (mr) {
      var eUsed = Math.max(0, (mr.elec_reading||0) - freeElec);
      var wUsed = Math.max(0, (mr.water_reading||0) - freeWater);
      elecTotal += eUsed * elecRate;
      waterTotal += wUsed * waterRate;
    }
  });

  var ms = document.getElementById('monthlySummary');
  if (ms) ms.innerHTML =
    '<div style="font-size:12px;color:#8FA3B1;margin-bottom:6px;">' + MONTHS_AR[m-1] + ' ' + y + '</div>'
    + row_('إجمالي الإيجارات', totalRent.toLocaleString()+' ﷼', '#F0F4F8')
    + row_('✅ مسدّد', paidRent.toLocaleString()+' ﷼', '#7ECFA0')
    + row_('⏳ غير مسدّد', unpaidRent.toLocaleString()+' ﷼', unpaidRent>0?'#FF8A8A':'#7ECFA0')
    + row_('⚡ كهرباء/ماء مستحق', (elecTotal+waterTotal).toLocaleString()+' ﷼س', '#E8C96A');

  // تنبيهات فورية
  var alerts = [];
  APARTMENTS.forEach(function(a) {
    var l = leases[a.id];
    if (l) {
      var d = daysUntil(l.endDate);
      if (d < 0) alerts.push({ type:'expired', msg:'شقة '+a.number+' — '+escHtml(l.tenantName)+' (منتهية منذ '+Math.abs(d)+' يوم)', color:'#FF8A8A' });
      else if (d <= 7) alerts.push({ type:'expiring', msg:'شقة '+a.number+' — '+escHtml(l.tenantName)+' (تنتهي خلال '+d+' يوم)', color:'#E8C96A' });
    } else {
      // شقة شاغرة — احسب أيام الشغور من آخر سجل
      var hist = history[a.id];
      if (hist && hist.length) {
        var last = hist[hist.length-1];
        var vacantDays = last.endedAt ? Math.floor((new Date()-new Date(last.endedAt))/(1000*60*60*24)) : null;
        if (vacantDays !== null && vacantDays > 7)
          alerts.push({ type:'vacant', msg:'شقة '+a.number+' شاغرة منذ '+vacantDays+' يوم', color:'#8FA3B1' });
      } else {
        alerts.push({ type:'vacant', msg:'شقة '+a.number+' شاغرة', color:'#8FA3B1' });
      }
    }
  });

  var ia = document.getElementById('instantAlerts');
  if (ia) {
    if (!alerts.length) {
      ia.innerHTML = '<div style="color:#7ECFA0;font-size:13px;text-align:center;padding:16px 0;">✅ لا توجد تنبيهات</div>';
    } else {
      ia.innerHTML = alerts.map(function(al) {
        return '<div style="font-size:12px;color:'+al.color+';padding:5px 0;border-bottom:1px solid rgba(255,255,255,0.05);">'+al.msg+'</div>';
      }).join('');
    }
  }

  // آخر العمليات
  if (isOwner() && window._activityLogs && window._activityLogs.length) {
    var cont = document.getElementById('recentOpsContainer');
    var list = document.getElementById('recentOpsList');
    if (cont) cont.style.display = 'block';
    if (list) {
      list.innerHTML = (window._activityLogs||[]).slice(0,5).map(function(l) {
        var d = new Date(l.created_at);
        var t = d.toLocaleTimeString('ar-YE',{hour:'2-digit',minute:'2-digit'}) + ' ' +
                d.toLocaleDateString('ar-YE',{day:'numeric',month:'short'});
        return '<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid rgba(255,255,255,0.05);font-size:12px;">'
          +'<span style="color:#E8C96A;font-weight:700;">'+escHtml(l.action)+'</span>'
          +'<span style="color:#8FA3B1;">'+t+'</span>'
          +'</div>';
      }).join('');
    }
  }
}



function renderGrid() {
  const filtered = APARTMENTS.filter(a => {
    if (currentFilter === "occupied") return !!leases[a.id] && !isExpired(leases[a.id]?.endDate);
    if (currentFilter === "vacant")   return !leases[a.id];
    if (currentFilter === "expiring") return isExpiringSoon(leases[a.id]?.endDate);
    if (currentFilter === "expired")  return isExpired(leases[a.id]?.endDate);
    return true;
  });
  document.getElementById("aptGrid").innerHTML = filtered.map(a => buildAptCard(a)).join("") ||
    `<div class="empty" style="grid-column:1/-1">لا توجد شقق ضمن هذا الفلتر</div>`;
}

function buildAptCard(apt) {
  const l = leases[apt.id];
  const status = aptStatus(apt);
  const days = l ? daysUntil(l.endDate) : null;
  const badgeMap = { vacant:"badge-blue", occupied:"badge-green", expiring:"badge-yellow", expired:"badge-red" };
  const labelMap = { vacant:"شاغرة", occupied:"مؤجر", expiring:`ينتهي خلال ${days} يوم`, expired:"منتهي" };
  // حساب حالة السداد مبكراً (يُستخدم في كرت النزيل وصف السداد معاً)
  let curIsPaid = false;
  if (l) {
    const _now = new Date();
    const _st = getPaymentStatus(apt.id, _now.getFullYear(), _now.getMonth()+1, l.startDate);
    curIsPaid = !!(_st && _st.paid);
  }
  const needsFollowup = l && l.isRenewal && !curIsPaid;

  let tenantHtml = "";
  if (l) {
    const valClass = status === "expired" ? "red" : status === "expiring" ? "yellow" : "";
    const renewBadge = l.isRenewal
      ? (needsFollowup
          ? '<span style="background:rgba(224,82,82,0.18);color:#FF8A8A;border:1px solid rgba(224,82,82,0.4);padding:2px 8px;border-radius:12px;font-size:10.5px;font-weight:800;margin-right:6px;white-space:nowrap;">⚠️ مجدِّد — يحتاج متابعة</span>'
          : '<span style="background:rgba(232,160,32,0.15);color:#E8C96A;border:1px solid rgba(232,160,32,0.35);padding:2px 8px;border-radius:12px;font-size:10.5px;font-weight:800;margin-right:6px;white-space:nowrap;">🔄 مجدِّد</span>')
      : '<span style="background:rgba(61,170,112,0.12);color:#7ECFA0;border:1px solid rgba(61,170,112,0.3);padding:2px 8px;border-radius:12px;font-size:10.5px;font-weight:800;margin-right:6px;white-space:nowrap;">🆕 جديد</span>';
    const tbClass = needsFollowup ? 'tb-alert' : (l.isRenewal ? 'tb-renew' : 'tb-new');
    tenantHtml = `<div class="tenant-box ${tbClass}">
      <div class="tenant-row"><span class="tenant-key">المستأجر</span><span class="tenant-val">${escHtml(l.tenantName)} ${renewBadge}</span></div>
      <div class="tenant-row"><span class="tenant-key">الجوال</span><span class="tenant-val">${escHtml(l.tenantPhone||"—")}</span></div>
      <div class="tenant-row"><span class="tenant-key">من</span><span class="tenant-val">${formatDate(l.startDate)}</span></div>
      <div class="tenant-row"><span class="tenant-key">حتى</span><span class="tenant-val ${valClass}">${formatDate(l.endDate)}</span></div>
    </div>`;
  }
  // حساب أيام الشغور
  let vacantDaysHtml = '';
  if (!l) {
    const hist = history[apt.id];
    let vacantDays = null;
    if (hist && hist.length) {
      const last = hist[hist.length-1];
      if (last.endedAt) {
        vacantDays = Math.floor((new Date() - new Date(last.endedAt)) / (1000*60*60*24));
      }
    }
    let counterColor, counterBg, counterIcon;
    if (vacantDays === null) {
      counterColor = '#8FA3B1'; counterBg = 'rgba(143,163,177,0.1)'; counterIcon = '🔑';
    } else if (vacantDays < 7) {
      counterColor = '#7ECFA0'; counterBg = 'rgba(61,170,112,0.1)'; counterIcon = '🟢';
    } else if (vacantDays <= 14) {
      counterColor = '#E8C96A'; counterBg = 'rgba(232,160,32,0.1)'; counterIcon = '🟡';
    } else {
      counterColor = '#FF8A8A'; counterBg = 'rgba(224,82,82,0.1)'; counterIcon = '🔴';
    }
    const daysTxt = vacantDays === null ? 'شاغرة' : 'شاغرة منذ ' + vacantDays + ' يوم';
    vacantDaysHtml = `<div style="display:flex;gap:8px;width:100%;align-items:center;">
      <div style="flex:1;background:${counterBg};border:1px solid ${counterColor}44;border-radius:10px;padding:10px 14px;text-align:center;display:flex;align-items:center;justify-content:center;gap:6px;">
        <span style="font-size:16px;">${counterIcon}</span>
        <span style="font-size:13px;font-weight:800;color:${counterColor};">${daysTxt}</span>
      </div>
      <button class="btn btn-history" onclick="openAptHistory(${apt.id})" style="white-space:nowrap;">السجل</button>
    </div>`;
  }

  const actions = !l
    ? `${vacantDaysHtml}`
    : `<button class="btn btn-renew" onclick="openRenewModal(${apt.id})">تجديد</button>
       <button class="btn btn-vacate" onclick="vacate(${apt.id})">إخلاء</button>
       <button class="btn btn-history" style="background:rgba(44,95,138,0.12);color:#7FB3D9;border-color:rgba(44,95,138,0.35)" onclick="openTransferModal(${apt.id})">🔄 نقل لشقة أخرى</button>`;
  const printBtn = l ? `<button class="btn btn-history" style="background:rgba(61,170,112,0.12);color:#7ECFA0;border-color:rgba(61,170,112,0.3)" onclick="printAndSendContract(${apt.id})">🖨 عقد</button>` : '';
  const editBtn  = l ? `<button class="btn btn-history" style="background:rgba(201,168,76,0.12);color:var(--gold2);border-color:rgba(201,168,76,0.35);" onclick="openEditModal(${apt.id})">✏️ تعديل</button>` : '';

  let meterHtml = '';
  let handoverHtml = '';
  if (l) {
    meterHtml = `<button class="btn btn-history" style="background:rgba(44,95,138,0.12);color:#7FB3D9;border-color:rgba(44,95,138,0.35)" onclick="openMeterModal(${apt.id})">⚡ قراءة العداد</button>`;
    handoverHtml = `<button class="btn btn-history" style="background:rgba(44,95,138,0.12);color:#7FB3D9;border-color:rgba(44,95,138,0.35)" onclick="sendHandoverCard(${apt.id})">📤 بطاقة التسليم</button>`;
  }

  let paymentHtml = '';
  if (l) {
    const now = new Date();
    const py = now.getFullYear(), pm = now.getMonth()+1;
    const isPaid = curIsPaid;
    const monthsAr = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
    paymentHtml = `<div class="payment-row ${isPaid?'paid':'unpaid'}" onclick="togglePayment(${apt.id},${py},${pm},${l.price},'${l.startDate}')">
      <span>${isPaid ? '✅ مسدد إيجار ' : '⏳ لم يُسدد إيجار '}${monthsAr[pm-1]}</span>
      <span class="payment-toggle">${isPaid ? 'إلغاء' : 'تأكيد السداد'}</span>
    </div>`;
  }

  return `<div class="apt-card ${status}${needsFollowup ? ' followup-alert' : ''}" data-apt-id="${apt.id}">
    <div class="top-bar"></div>
    <div class="apt-header">
      <span class="badge ${badgeMap[status]}">${labelMap[status]}</span>
      <div><div class="apt-number">شقة ${apt.number}</div><div class="apt-floor">${apt.floor}</div></div>
    </div>
    <div class="apt-type">${apt.type}</div>
    <div class="apt-price">${apt.price.toLocaleString()} ريال / شهر</div>
    ${tenantHtml}
    ${paymentHtml}
    ${!l ? `<div style="margin-top:8px;">${actions}</div>` : `
    <div class="apt-actions">
      ${actions}
      ${editBtn}
      ${meterHtml}
      ${handoverHtml}
      ${printBtn}
      <button class="btn btn-history" onclick="openAptHistory(${apt.id})">السجل</button>
    </div>`}
  </div>`;
}

function renderHistory() {
  // المستأجرون الحاليون
  const current = APARTMENTS.filter(a => leases[a.id]).map(a => ({
    ...leases[a.id], aptNumber: a.number, reason: 'نشط', endedAt: null, isActive: true
  }));
  // السجل السابق
  const past = APARTMENTS.flatMap(a =>
    (history[a.id]||[]).map(h => ({ ...h, aptNumber: a.number }))
  ).sort((a,b) => new Date(b.endedAt) - new Date(a.endedAt));

  const all = [...current, ...past];
  const tbody = document.getElementById("historyBody");
  const mobileEl = document.getElementById("historyMobileCards");
  if (!all.length) {
    tbody.innerHTML = `<tr><td colspan="10" class="empty">لا يوجد سجل بعد</td></tr>`;
    if (mobileEl) mobileEl.innerHTML = `<div class="empty">لا يوجد سجل بعد</div>`;
    return;
  }
  tbody.innerHTML = all.map((h,i) => `<tr>
    <td>شقة ${h.aptNumber}</td>
    <td><strong>${escHtml(h.tenantName)}</strong>${h.tenantRating==='bad' ? ' <span title="'+escHtml(h.ratingNote||'غير مقبول')+'" style="font-size:11px;background:rgba(224,82,82,0.15);color:#FF8A8A;padding:2px 6px;border-radius:4px;">⚠️ غير مقبول</span>' : ''}</td>
    <td>${escHtml(h.tenantPhone||"—")}</td>
    <td>${formatDate(h.startDate)}</td>
    <td>${formatDate(h.endDate)}</td>
    <td style="color:#E8A020;font-weight:700">${Number(h.price).toLocaleString()} ﷼</td>
    <td><span class="badge ${h.reason==="إخلاء"?"badge-red":(h.reason==="نشط"||h.reason==="نقل لشقة أخرى")?"badge-blue":"badge-green"}">${escHtml(h.reason)}</span></td>
    <td>${h.aptId ? `<button onclick="${h.isActive ? 'printContract('+h.aptId+')' : "printHistoryContract("+h.aptId+",'"+h.startDate+"')"}" style="padding:4px 10px;background:#2C5F8A;color:#fff;border:none;border-radius:6px;cursor:pointer;font-size:12px;font-family:inherit">🖨 عقد</button>${(!h.isActive && h.reason==='إخلاء') ? ` <button onclick="undoVacate(${h.aptId},'${h.startDate}')" style="padding:4px 10px;background:rgba(232,160,32,0.12);color:#E8C96A;border:1px solid rgba(232,160,32,0.35);border-radius:6px;cursor:pointer;font-size:12px;font-family:inherit">↩️ تراجع عن الإخلاء</button>` : ''}` : '—'}</td>
    <td>${!h.isActive ? `<button data-name="${escHtml(h.tenantName)}" data-phone="${escHtml(h.tenantPhone)}" onclick="sendSurvey(this.dataset.name,this.dataset.phone)" style="padding:4px 10px;background:rgba(61,170,112,0.12);color:#7ECFA0;border:1px solid rgba(61,170,112,0.3);border-radius:6px;cursor:pointer;font-size:12px;font-family:inherit">📋 إرسال استبيان</button>` : '—'}</td>
    <td>${isOwner() ? `<button onclick="deleteRecord(${h.aptId},${h.isActive?1:0},'${h.startDate}')" style="padding:4px 10px;background:rgba(224,82,82,0.12);color:#FF8A8A;border:1px solid rgba(224,82,82,0.3);border-radius:6px;cursor:pointer;font-size:12px;font-family:inherit">🗑 حذف</button>` : ''}</td>
  </tr>`).join("");

  // بطاقات الجوال
  if (mobileEl) {
    mobileEl.innerHTML = all.map(h => `
      <div class="hist-card">
        <div class="hist-card-name">شقة ${h.aptNumber} — ${escHtml(h.tenantName)}${h.tenantRating==='bad' ? ' ⚠️' : ''}</div>
        <div class="hist-card-row"><span>الجوال</span><span>${escHtml(h.tenantPhone||"—")}</span></div>
        <div class="hist-card-row"><span>من</span><span>${formatDate(h.startDate)}</span></div>
        <div class="hist-card-row"><span>حتى</span><span>${formatDate(h.endDate)}</span></div>
        <div class="hist-card-row"><span>الإيجار</span><span>${Number(h.price).toLocaleString()} ﷼</span></div>
        <div class="hist-card-row"><span>الحالة</span><span><span class="badge ${h.reason==="إخلاء"?"badge-red":(h.reason==="نشط"||h.reason==="نقل لشقة أخرى")?"badge-blue":"badge-green"}">${escHtml(h.reason)}</span></span></div>
        <div class="hist-card-actions">
          ${h.aptId ? `<button onclick="${h.isActive ? 'printContract('+h.aptId+')' : "printHistoryContract("+h.aptId+",'"+h.startDate+"')"}" style="padding:6px 12px;background:#2C5F8A;color:#fff;border:none;border-radius:6px;cursor:pointer;font-size:12px;font-family:inherit">🖨 عقد</button>` : ''}
          ${h.aptId ? `<button onclick="${h.isActive ? 'shareContractPdf('+h.aptId+')' : "shareHistoryContractPdf("+h.aptId+",'"+h.startDate+"')"}" style="padding:6px 12px;background:#25D366;color:#fff;border:none;border-radius:6px;cursor:pointer;font-size:12px;font-family:inherit">📤 واتساب</button>` : ''}
          ${!h.isActive ? `<button data-name="${escHtml(h.tenantName)}" data-phone="${escHtml(h.tenantPhone)}" onclick="sendSurvey(this.dataset.name,this.dataset.phone)" style="padding:6px 12px;background:rgba(61,170,112,0.12);color:#7ECFA0;border:1px solid rgba(61,170,112,0.3);border-radius:6px;cursor:pointer;font-size:12px;font-family:inherit">📋 استبيان</button>` : ''}
          ${isOwner() ? `<button onclick="deleteRecord(${h.aptId},${h.isActive?1:0},'${h.startDate}')" style="padding:6px 12px;background:rgba(224,82,82,0.12);color:#FF8A8A;border:1px solid rgba(224,82,82,0.3);border-radius:6px;cursor:pointer;font-size:12px;font-family:inherit">🗑 حذف</button>` : ''}
        </div>
      </div>`).join("");
  }
}

// ── حذف سجل ──
function deleteRecord(aptId, isActive, startDate) {
  if (!isOwner()) { alert('حذف السجلات متاح للمالك فقط. تواصل مع المالك إذا احتجت لحذف سجل.'); return; }
  var name = isActive
    ? (leases[aptId]?.tenantName || 'النزيل')
    : ((history[aptId]||[]).find(h => h.startDate === startDate)?.tenantName || 'النزيل');
  if (!confirm('هل تريد فعلاً حذف سجل النزيل "' + name + '" من شقة ' + aptId + '؟\nسيتم حذف سجل سداده أيضاً. لا يمكن التراجع عن هذا الإجراء.')) return;

  if (isActive) {
    var tenantName = leases[aptId]?.tenantName || '';
    var leaseStart = leases[aptId]?.startDate || '';
    delete leases[aptId];
    saveData();
    deleteFromSupabase('leases', 'apt_id', aptId);
    cleanupPaymentsForLease(aptId, leaseStart);
    logActivity('حذف نزيل حالي', 'شقة ' + aptId + ' — ' + tenantName);
  } else {
    // حذف من السجل التاريخي
    if (history[aptId]) {
      var removed = history[aptId].find(function(h) { return h.startDate === startDate; });
      history[aptId] = history[aptId].filter(function(h) {
        return h.startDate !== startDate;
      });
      saveData();
      if (removed) {
        var recId = removed.recordId || generateRecordId(aptId, removed.startDate, removed.endDate);
        deleteFromSupabase('history', 'record_id', recId);
        cleanupPaymentsForLease(aptId, removed.startDate);
        logActivity('حذف سجل تاريخي', 'شقة ' + aptId + ' — ' + (removed.tenantName||''));
      }
    } else {
      saveData();
    }
  }
  render();
  renderHistory();
  if (document.getElementById('tab-reports') && document.getElementById('tab-reports').style.display !== 'none') {
    renderReport();
    if (document.getElementById('customReportBlock') && document.getElementById('customReportBlock').style.display !== 'none') renderCustomReport();
  }
}

// ── حذف سجلات السداد المرتبطة بعقد محذوف (حتى لا يبقى "مسدد" يتيم بلا نزيل) ──
async function cleanupPaymentsForLease(aptId, leaseStart) {
  if (!leaseStart) return;
  var suffix = '_' + leaseStart;
  Object.keys(payments).forEach(function(k) {
    if (k.indexOf(aptId + '_') === 0 && k.slice(-suffix.length) === suffix) {
      delete payments[k];
    }
  });
  localStorage.setItem('kayan_payments', JSON.stringify(payments));
  try {
    await supaFetch('payments?apt_id=eq.' + aptId + '&lease_start=eq.' + encodeURIComponent(leaseStart), { method: 'DELETE' });
  } catch (e) {
    console.error('cleanup payments error:', e);
  }
}

// ══════════════════════════════════════════════════════════════
// ── أداة فحص وحذف سجلات السداد "اليتيمة" (بدون نزيل حالي أو تاريخي مطابق) ──
// ══════════════════════════════════════════════════════════════
function parsePaymentKey(key) {
  var parts = key.split('_');
  var aptId = parts[0], year = parts[1], month = parts[2];
  var leaseStart = parts.length > 3 ? parts.slice(3).join('_') : '';
  return { aptId: aptId, year: year, month: month, leaseStart: leaseStart };
}
function findOrphanPayments() {
  var orphans = [];
  Object.keys(payments).forEach(function(k) {
    var p = parsePaymentKey(k);
    var activeMatch = leases[p.aptId] && String(leases[p.aptId].startDate) === String(p.leaseStart);
    var historyMatch = (history[p.aptId] || []).some(function(h){ return String(h.startDate) === String(p.leaseStart); });
    // السجلات القديمة بدون leaseStart (توافق قديم) لا تُعتبر يتيمة تلقائياً إلا لو الشقة ما فيها نزيل حالي إطلاقاً ولا سجل تاريخي بنفس الشهر
    if (!p.leaseStart) {
      var anyMatch = (leases[p.aptId]) || (history[p.aptId]||[]).length>0;
      if (!anyMatch) orphans.push({ key: k, apt: p.aptId, year: p.year, month: p.month, amount: payments[k].amount, paid: payments[k].paid });
      return;
    }
    if (!activeMatch && !historyMatch) {
      orphans.push({ key: k, apt: p.aptId, year: p.year, month: p.month, amount: payments[k].amount, paid: payments[k].paid, leaseStart: p.leaseStart });
    }
  });
  return orphans;
}
function scanOrphanPayments() {
  var box = document.getElementById('orphanPaymentsBox');
  if (!box) return;
  var orphans = findOrphanPayments();
  if (orphans.length === 0) {
    box.style.display = 'block';
    box.innerHTML = '<div style="color:#7ECFA0;font-weight:700;">✅ ما فيه أي سجلات سداد يتيمة حالياً — كل شيء نظيف.</div>';
    return;
  }
  box.style.display = 'block';
  box.innerHTML = '<div style="font-weight:800;color:#E8C96A;margin-bottom:10px;">⚠️ وُجد ' + orphans.length + ' سجل سداد بدون نزيل حالي أو تاريخي مطابق (غالباً من تجربة/حذف سابق):</div>'
    + orphans.map(function(o) {
        return '<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid rgba(232,160,32,0.15);font-size:13px;">'
        + '<span style="color:#F0F4F8;">شقة ' + escHtml(o.apt) + ' — شهر ' + o.month + '/' + o.year + (o.leaseStart ? ' <span style="font-size:10px;color:#8FA3B1;">(عقد بدأ ' + escHtml(o.leaseStart) + ')</span>' : ' <span style="font-size:10px;color:#8FA3B1;">(سجل قديم)</span>') + ' — ' + Number(o.amount||0).toLocaleString() + ' ﷼ (' + (o.paid?'✅ مسدد':'⏳ غير مسدد') + ')</span>'
        + '<button data-key="' + escHtml(o.key) + '" onclick="deleteOrphanPaymentUI(this.dataset.key)" style="padding:4px 12px;border-radius:6px;border:1px solid rgba(224,82,82,0.4);background:rgba(224,82,82,0.12);color:#FF8A8A;cursor:pointer;font-size:12px;font-family:inherit;">🗑 حذف</button>'
        + '</div>';
      }).join('')
    + '<button onclick="deleteAllOrphanPayments()" style="margin-top:12px;padding:8px 16px;border-radius:8px;border:none;background:rgba(224,82,82,0.8);color:#fff;cursor:pointer;font-size:12px;font-weight:800;font-family:inherit;">🗑 حذف الكل دفعة واحدة</button>';
}
async function deleteOrphanPaymentUI(key) {
  if (!confirm('تأكيد حذف هذا السجل اليتيم نهائياً؟')) return;
  await deleteOrphanPaymentByKey(key);
  scanOrphanPayments();
  renderCustomReport();
}
async function deleteAllOrphanPayments() {
  var orphans = findOrphanPayments();
  if (!orphans.length) return;
  if (!confirm('تأكيد حذف كل السجلات اليتيمة (' + orphans.length + ' سجل) نهائياً؟')) return;
  for (var i = 0; i < orphans.length; i++) {
    await deleteOrphanPaymentByKey(orphans[i].key);
  }
  scanOrphanPayments();
  renderCustomReport();
}
async function deleteOrphanPaymentByKey(key) {
  var p = parsePaymentKey(key);
  delete payments[key];
  localStorage.setItem('kayan_payments', JSON.stringify(payments));
  try {
    var filter = 'apt_id=eq.' + p.aptId + '&year=eq.' + p.year + '&month=eq.' + p.month;
    filter += p.leaseStart ? ('&lease_start=eq.' + encodeURIComponent(p.leaseStart)) : ('&lease_start=eq.');
    await supaFetch('payments?' + filter, { method: 'DELETE' });
  } catch (e) {
    console.error('delete orphan payment error:', e);
  }
}

// ── البحث في السجل ──
function searchHistory() {
  var q = document.getElementById('searchInput').value.trim().toLowerCase();
  var clearBtn = document.getElementById('clearBtn');
  var countEl = document.getElementById('searchResultCount');
  clearBtn.style.display = q ? 'block' : 'none';

  var rows = document.querySelectorAll('#historyBody tr');
  var count = 0;
  rows.forEach(function(row) {
    var name  = (row.cells[1] ? row.cells[1].textContent : '').toLowerCase();
    var phone = (row.cells[2] ? row.cells[2].textContent : '').toLowerCase();
    var apt   = (row.cells[0] ? row.cells[0].textContent : '').toLowerCase();
    if (!q || name.includes(q) || phone.includes(q) || apt.includes(q)) {
      row.style.display = '';
      count++;
    } else {
      row.style.display = 'none';
    }
  });
  if (q) {
    countEl.textContent = 'نتائج البحث: ' + count + ' سجل';
  } else {
    countEl.textContent = '';
  }
}

function clearSearch() {
  document.getElementById('searchInput').value = '';
  document.getElementById('clearBtn').style.display = 'none';
  document.getElementById('searchResultCount').textContent = '';
  var rows = document.querySelectorAll('#historyBody tr');
  rows.forEach(function(row) { row.style.display = ''; });
}

// ── تبديل التاب ──
function switchTab(name) {
  if (name === 'reports' && !isOwner()) { showKayanError('التقارير المالية متاحة للمالك فقط'); return; }
  ["dashboard","history","prices","reports"].forEach(t => {
    document.getElementById("tab-"+t).style.display = t===name?"block":"none";
  });
  document.querySelectorAll(".tab").forEach((btn,i) => {
    btn.classList.toggle("active", ["dashboard","history","prices","reports"][i]===name);
  });
  if (name==="history") { renderHistory(); clearSearch(); }
  if (name==="prices")  { setTimeout(loadContractBaseInput, 50); setTimeout(loadUtilityPrices, 60); }
  if (name==="reports") { setTimeout(initReport, 50); }
}

// ── فلتر ──
function setFilter(f, btn) {
  currentFilter = f;
  document.querySelectorAll(".filter-btn").forEach(b => b.classList.remove("active"));
  btn.classList.add("active");
  renderGrid();
}

// ── المودال ──
function openModal(title, bodyHtml) {
  document.getElementById("modalTitle").textContent = title;
  document.getElementById("modalBody").innerHTML = bodyHtml;
  document.getElementById("modalOverlay").style.display = "flex";
}
function closeModal() {
  document.getElementById("modalOverlay").style.display = "none";
}

