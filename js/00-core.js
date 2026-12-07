// ── البيانات الثابتة ──
const APARTMENTS = [
  { id: 1, number: "1", type: "ثلاث غرف",                floor: "الأول",  price: 1200 },
  { id: 2, number: "2", type: "غرفتان - النوع الأول",    floor: "الأول",  price: 800  },
  { id: 3, number: "3", type: "غرفتان - النوع الثاني",   floor: "الثاني", price: 900  },
  { id: 4, number: "4", type: "ثلاث غرف",                floor: "الثاني", price: 1200 },
  { id: 5, number: "5", type: "ثلاث غرف",                floor: "الثالث", price: 1200 },
  { id: 6, number: "6", type: "ثلاث غرف",                floor: "الثالث", price: 1200 },
  { id: 7, number: "7", type: "ثلاث غرف + صالة كبيرة",  floor: "الرابع", price: 1500 },
];

// ── تحميل وحفظ البيانات ──
// ── Supabase REST API ──
const SUPA_URL = "https://omvjpnverhkwxirnpbqg.supabase.co";
const SUPA_KEY = "sb_publishable_tYF93w8YSZ7BdV9KYu4LvQ_2cg5j5uf"; // Publishable key

function getAccessToken() {
  return localStorage.getItem('kayan_access_token') || '';
}

// ── طابور الكتابة: لا يضيع تعديل إذا تعثر الاتصال ──
// كل كتابة تُسجَّل في الجهاز أولاً، ثم تُرسل بالترتيب، ولا تُحذف من الطابور إلا بعد نجاحها
const KAYAN_QUEUE_KEY = 'kayan_pending_writes';
var _kayanFlushing = null;
var _kayanWriteGen = 0;

function kayanQueue() {
  try { return JSON.parse(localStorage.getItem(KAYAN_QUEUE_KEY) || '[]'); } catch (e) { return []; }
}
function kayanSetQueue(q) { localStorage.setItem(KAYAN_QUEUE_KEY, JSON.stringify(q)); }

function supaFetch(path, options) {
  var method = (options && options.method) || 'GET';
  if (method === 'GET' || path.indexOf('activity_log') === 0) return supaRequest(path, options);
  var entry = { id: Date.now() + '_' + Math.random().toString(36).slice(2), path: path, options: options };
  var q = kayanQueue();
  // حفظ العقود والسجل يرسل الجدول كاملاً، فتكفي أحدث نسخة منه
  if (method === 'POST' && /^(leases|history)\?/.test(path)) q = q.filter(function(x) { return !(x.path === path && x.options.method === 'POST'); });
  q.push(entry);
  _kayanWriteGen++;
  try { kayanSetQueue(q); } catch (e) { return supaRequest(path, options); }
  return kayanFlush().then(function() { return []; }, function(err) {
    if (kayanQueue().some(function(x) { return x.id === entry.id; })) throw err;
    return [];
  });
}

function kayanFlush() {
  if (_kayanFlushing) return _kayanFlushing;
  if (!kayanQueue().length) { kayanShowPending(false); return Promise.resolve(); }
  _kayanFlushing = (async function() {
    var failed = false;
    try {
      var q;
      while ((q = kayanQueue()).length) {
        var e = q[0];
        await supaRequest(e.path, e.options);
        kayanSetQueue(kayanQueue().filter(function(x) { return x.id !== e.id; }));
      }
    } catch (err) { failed = true; throw err; }
    finally { _kayanFlushing = null; kayanShowPending(failed); }
  })();
  return _kayanFlushing;
}

// تنبيه ثابت لا يختفي ما دام هناك تعديل لم يصل للسحابة
function kayanShowPending(show) {
  var bar = document.getElementById('kayanPendingBar');
  var count = kayanQueue().length;
  if (!count) { if (bar) bar.remove(); return; }
  if (!show && !bar) return;
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'kayanPendingBar';
    bar.style.cssText = 'position:fixed;bottom:0;left:0;right:0;background:#7A2E2E;color:#fff;padding:12px 16px;font-size:13px;font-weight:700;z-index:9999;display:flex;align-items:center;justify-content:center;gap:12px;flex-wrap:wrap;direction:rtl';
    document.body.appendChild(bar);
  }
  // تنبيه البيانات أولى من دعوة التثبيت
  var installBar = document.getElementById('install-banner');
  if (installBar) installBar.style.display = 'none';
  bar.innerHTML = '<span>⚠️ تعديلات لم تُرفع للسحابة (' + count + ') — محفوظة في هذا الجهاز فقط، لا تمسح بيانات المتصفح</span>'
    + '<button onclick="loadFromCloud()" style="background:#fff;color:#7A2E2E;border:none;border-radius:8px;padding:6px 14px;font-family:inherit;font-weight:800;cursor:pointer">إعادة المحاولة</button>';
}

window.addEventListener('online', function() { if (localStorage.getItem('kayan_access_token')) loadFromCloud(); });
// إغلاق الصفحة قبل انتهاء مهلة الحفظ: سجّل التعديل في الطابور فوراً
window.addEventListener('pagehide', function() {
  if (_kayanSaveTimer) { clearTimeout(_kayanSaveTimer); _kayanSaveTimer = null; _saveDataNow(); }
});

async function supaRequest(path, options) {
  var url = SUPA_URL + '/rest/v1/' + path;
  var token = getAccessToken();
  var headers = {
    'apikey': SUPA_KEY,
    'Authorization': 'Bearer ' + (token || SUPA_KEY),
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    'Prefer': options && options.prefer ? options.prefer : 'return=representation'
  };
  var res = await fetch(url, {
    method: options && options.method ? options.method : 'GET',
    mode: 'cors',
    headers: headers,
    body: options && options.body ? JSON.stringify(options.body) : undefined
  });
  // إذا انتهت صلاحية الجلسة، حاول التحديث مرة واحدة وأعد الطلب
  if (res.status === 401 && token) {
    var refreshed = await refreshAccessToken();
    if (refreshed) {
      headers['Authorization'] = 'Bearer ' + getAccessToken();
      res = await fetch(url, {
        method: options && options.method ? options.method : 'GET',
        mode: 'cors',
        headers: headers,
        body: options && options.body ? JSON.stringify(options.body) : undefined
      });
    } else {
      logout();
    }
  }
  if (!res.ok) {
    var err = await res.text();
    throw new Error('Supabase error ' + res.status + ': ' + err);
  }
  var text = await res.text();
  return text ? JSON.parse(text) : [];
}

function loadData() {
  try { return JSON.parse(localStorage.getItem("kayan_leases") || "{}"); } catch { return {}; }
}
function loadHistory() {
  try { return JSON.parse(localStorage.getItem("kayan_history") || "{}"); } catch { return {}; }
}
function loadPayments() {
  try { return JSON.parse(localStorage.getItem("kayan_payments") || "{}"); } catch { return {}; }
}

// ── نظام الدخول الحقيقي عبر Supabase Auth ──
async function refreshAccessToken() {
  var refresh = localStorage.getItem('kayan_refresh_token');
  if (!refresh) return false;
  try {
    var res = await fetch(SUPA_URL + '/auth/v1/token?grant_type=refresh_token', {
      method: 'POST',
      mode: 'cors',
      headers: { 'Content-Type': 'application/json', 'apikey': SUPA_KEY },
      body: JSON.stringify({ refresh_token: refresh })
    });
    var data = await res.json();
    if (res.ok && data.access_token) {
      localStorage.setItem('kayan_access_token', data.access_token);
      localStorage.setItem('kayan_refresh_token', data.refresh_token);
      kayanSyncBioSession();
      return true;
    }
  } catch (e) {
    console.error('refresh token error:', e); showKayanError('انتهت صلاحية الجلسة، يرجى تسجيل الدخول مرة أخرى');
  }
  return false;
}

const OWNER_EMAIL = "kayan241461@gmail.com"; // بريد المالك — عدّله إن احتجت

async function doLogin() {
  var email = document.getElementById('loginUser').value.trim();
  var pass  = document.getElementById('loginPass').value.trim();
  var errEl = document.getElementById('loginError');
  errEl.textContent = '';
  if (!email || !pass) {
    errEl.textContent = 'يرجى إدخال البريد الإلكتروني وكلمة المرور';
    return;
  }
  try {
    var res = await fetch(SUPA_URL + '/auth/v1/token?grant_type=password', {
      method: 'POST',
      mode: 'cors',
      headers: { 'Content-Type': 'application/json', 'apikey': SUPA_KEY },
      body: JSON.stringify({ email: email, password: pass })
    });
    var data = await res.json();
    if (res.ok && data.access_token) {
      localStorage.setItem('kayan_access_token', data.access_token);
      localStorage.setItem('kayan_refresh_token', data.refresh_token);
      localStorage.setItem('kayan_user_email', email);
      document.getElementById('loginOverlay').style.display = 'none';
      render();
      setTimeout(loadFromCloud, 500);
      var actBtn = document.getElementById('activityLogBtn');
      if (actBtn) actBtn.style.display = isOwner() ? 'inline-block' : 'none';
      if (isOwner()) setTimeout(loadActivityBadge, 1500);
      // تحديث جلسة البصمة إن كانت مفعّلة لهذا الحساب
      kayanSyncBioSession();
      // عرض اقتراح البصمة إذا لم تكن مسجلة
      if (!kayanHasBio()) {
        setTimeout(async () => {
          const avail = await kayanBioAvailable();
          console.log('Bio available:', avail, 'Has bio:', kayanHasBio());
          if (!avail) { showKayanError('جهازك لا يدعم تسجيل الدخول بالبصمة'); return; }
          window._kayanBioEmail = email;
          const banner = document.createElement('div');
          banner.id = 'kayan-bio-banner';
          banner.style.cssText = 'position:fixed;bottom:20px;right:16px;left:16px;max-width:420px;margin:0 auto;background:linear-gradient(135deg,#0D2540,#1B3A5C);color:#F0F4F8;border:1px solid rgba(201,168,76,0.4);border-radius:16px;padding:16px 18px;box-shadow:0 8px 30px rgba(0,0,0,0.4);z-index:9998;display:flex;align-items:center;gap:12px;flex-wrap:wrap';
          banner.innerHTML = [
            '<span style="font-size:26px">👆</span>',
            '<div style="flex:1;min-width:150px">',
              '<div style="font-weight:800;font-size:14px;margin-bottom:3px;color:#E8C96A">فعّل الدخول بالبصمة</div>',
              '<div style="font-size:12px;opacity:0.8">ادخل المرة القادمة بلمسة واحدة</div>',
            '</div>',
            '<div style="display:flex;gap:8px">',
              '<button onclick="activateKayanBio()" style="background:linear-gradient(135deg,#C9A84C,#E8C96A);color:#0D1B2A;border:none;border-radius:8px;padding:8px 14px;font-family:inherit;font-size:13px;font-weight:800;cursor:pointer">تفعيل ✓</button>',
              '<button onclick="dismissKayanBio()" style="background:rgba(255,255,255,0.1);color:#F0F4F8;border:none;border-radius:8px;padding:8px 10px;font-family:inherit;font-size:12px;cursor:pointer">لاحقاً</button>',
            '</div>'
          ].join('');
          document.body.appendChild(banner);
        }, 1500);
      }
    } else {
      errEl.textContent = 'البريد الإلكتروني أو كلمة المرور غير صحيحة';
      document.getElementById('loginPass').value = '';
      document.getElementById('loginPass').focus();
    }
  } catch (e) {
    errEl.textContent = 'تعذر الاتصال بالخادم، تحقق من الإنترنت';
  }
}

// ===== نظام البصمة لكيان =====
const KAYAN_BIO_KEY = 'kayan_biometric_cred';

async function kayanBioAvailable() {
  if (!window.PublicKeyCredential) return false;
  try { return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); }
  catch(e) { return false; }
}

function kayanHasBio() { return !!localStorage.getItem(KAYAN_BIO_KEY); }

// سجل البصمة لا يحفظ كلمة المرور إطلاقاً: فقط معرّف البصمة والبريد ورمز تجديد الجلسة
function kayanReadBio() {
  try { return JSON.parse(localStorage.getItem(KAYAN_BIO_KEY) || 'null'); } catch (e) { return null; }
}
function kayanSyncBioSession() {
  var bio = kayanReadBio();
  if (!bio) return;
  var hadPass = 'pass' in bio;
  delete bio.pass; // تنظيف كلمة المرور المحفوظة من النسخ السابقة
  var refresh = localStorage.getItem('kayan_refresh_token');
  var sameUser = bio.email === localStorage.getItem('kayan_user_email');
  if (refresh && sameUser) bio.refresh = refresh;
  else if (!hadPass && !sameUser) return;
  localStorage.setItem(KAYAN_BIO_KEY, JSON.stringify(bio));
}
kayanSyncBioSession();

async function checkKayanBioOnLoad() {
  if (!kayanHasBio()) return;
  if (!await kayanBioAvailable()) return;
  document.getElementById('kayan-bio-wrap').style.display = 'block';
}

async function registerKayanBiometric(email) {
  try {
    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);
    const userId = new TextEncoder().encode(email.substring(0, 16));
    const credential = await navigator.credentials.create({ publicKey: {
      challenge,
      rp: { name: 'كيان للشقق', id: location.hostname },
      user: { id: userId, name: email, displayName: 'مستخدم كيان' },
      pubKeyCredParams: [{ alg: -7, type: 'public-key' }, { alg: -257, type: 'public-key' }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' },
      timeout: 60000
    }});
    localStorage.setItem(KAYAN_BIO_KEY, JSON.stringify({
      credId: Array.from(new Uint8Array(credential.rawId)),
      email
    }));
    kayanSyncBioSession();
    return true;
  } catch(e) { return false; }
}

function toggleHeaderMenu() {
  var menu = document.getElementById('headerActionsMenu');
  if (menu) menu.classList.toggle('open');
}
document.addEventListener('click', function(e) {
  var menu = document.getElementById('headerActionsMenu');
  var btn = document.getElementById('menuToggleBtn');
  if (!menu || !menu.classList.contains('open')) return;
  if (menu.contains(e.target) || (btn && btn.contains(e.target))) return;
  menu.classList.remove('open');
});

function escHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function showKayanError(msg) {
  var existing = document.getElementById('kayan-err-banner');
  if (existing) existing.remove();
  var banner = document.createElement('div');
  banner.id = 'kayan-err-banner';
  banner.style.cssText = 'position:fixed;top:70px;right:16px;left:16px;max-width:460px;margin:0 auto;background:rgba(224,82,82,0.12);border:1.5px solid #E05252;color:#FF8A8A;border-radius:12px;padding:12px 16px;font-size:13px;z-index:9997;display:flex;align-items:center;justify-content:space-between;gap:10px;font-family:inherit';
  banner.innerHTML = '<span>⚠️ ' + msg + '</span><button onclick="document.getElementById(\'kayan-err-banner\')?.remove()" style="background:none;border:none;cursor:pointer;font-size:16px;color:#FF8A8A">✕</button>';
  document.body.appendChild(banner);
  setTimeout(function(){ banner.remove(); }, 6000);
}

function dismissKayanBio() {
  document.getElementById('kayan-bio-banner')?.remove();
}

async function activateKayanBio() {
  document.getElementById('kayan-bio-banner')?.remove();
  const email = window._kayanBioEmail;
  if (!email) return;
  const ok = await registerKayanBiometric(email);
  const errEl = document.getElementById('loginError');
  if (ok && errEl) {
    errEl.style.color = '#3DAA70';
    errEl.textContent = '✅ تم تفعيل البصمة — ستظهر عند الدخول القادم';
  }
}

async function doKayanBiometricLogin() {
  const saved = kayanReadBio();
  if (!saved) return;
  const btn = document.querySelector('#kayan-bio-wrap button');
  if (btn) { btn.disabled = true; btn.innerHTML = '<span>⏳</span> جارٍ التحقق...'; }
  try {
    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);
    await navigator.credentials.get({ publicKey: {
      challenge,
      rpId: location.hostname,
      allowCredentials: [{ id: new Uint8Array(saved.credId), type: 'public-key' }],
      userVerification: 'required',
      timeout: 60000
    }});
    // البصمة صحيحة — ندخل تلقائياً
    if (!saved.refresh) {
      document.getElementById('loginError').textContent = 'ادخل بكلمة المرور مرة واحدة لتجديد البصمة';
      if (btn) { btn.disabled = false; btn.innerHTML = '<span style="font-size:20px">👆</span> دخول بالبصمة'; }
      return;
    }
    var res = await fetch(SUPA_URL + '/auth/v1/token?grant_type=refresh_token', {
      method: 'POST', mode: 'cors',
      headers: { 'Content-Type': 'application/json', 'apikey': SUPA_KEY },
      body: JSON.stringify({ refresh_token: saved.refresh })
    });
    var data = await res.json();
    if (res.ok && data.access_token) {
      localStorage.setItem('kayan_access_token', data.access_token);
      localStorage.setItem('kayan_refresh_token', data.refresh_token);
      localStorage.setItem('kayan_user_email', saved.email);
      kayanSyncBioSession();
      document.getElementById('loginOverlay').style.display = 'none';
      render();
      setTimeout(loadFromCloud, 500);
      var actBtn = document.getElementById('activityLogBtn');
      if (actBtn) actBtn.style.display = isOwner() ? 'inline-block' : 'none';
      if (isOwner()) setTimeout(loadActivityBadge, 1500);
    } else {
      if (res.status === 400 || res.status === 401) {
        // انتهت الجلسة المحفوظة — تبقى البصمة مسجلة وتتجدد بعد الدخول اليدوي
        delete saved.refresh;
        localStorage.setItem(KAYAN_BIO_KEY, JSON.stringify(saved));
        document.getElementById('loginError').textContent = 'انتهت الجلسة — ادخل بكلمة المرور مرة واحدة لتجديد البصمة';
      } else {
        document.getElementById('loginError').textContent = 'تعذر الدخول (مشكلة اتصال) — حاول مجدداً';
      }
      if (btn) { btn.disabled = false; btn.innerHTML = '<span style="font-size:20px">👆</span> دخول بالبصمة'; }
    }
  } catch(e) {
    if (btn) { btn.disabled = false; btn.innerHTML = '<span style="font-size:20px">👆</span> دخول بالبصمة'; }
  }
}

function logout() {
  localStorage.removeItem('kayan_access_token');
  localStorage.removeItem('kayan_refresh_token');
  localStorage.removeItem('kayan_user_email');
  var overlay = document.getElementById('loginOverlay');
  if (overlay) overlay.style.display = 'flex';
  var err = document.getElementById('loginError');
  if (err) err.textContent = '';
  var pass = document.getElementById('loginPass');
  if (pass) pass.value = '';
  // إعادة زر البصمة لحالته بعد دخول سابق بها
  var bioBtn = document.querySelector('#kayan-bio-wrap button');
  if (bioBtn) { bioBtn.disabled = false; bioBtn.innerHTML = '<span style="font-size:20px">👆</span> دخول بالبصمة'; }
}

