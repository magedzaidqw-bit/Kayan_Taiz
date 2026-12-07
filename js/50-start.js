// ── بدء التشغيل ──
(async function init() {
  var ok = await checkAuth();
  render();
  // تحقق من البصمة المحفوظة
  setTimeout(checkKayanBioOnLoad, 300);
  if (ok) {
    setTimeout(loadFromCloud, 1500);
    var actBtn = document.getElementById('activityLogBtn');
    if (actBtn) actBtn.style.display = isOwner() ? 'inline-block' : 'none';
    if (isOwner()) setTimeout(loadActivityBadge, 2000);
    setTimeout(showExpiryReminderPopup, 1200);
  }
  setTimeout(checkBackupReminder, 4000);
})();
window.addEventListener('focus', function() {
  if (localStorage.getItem('kayan_access_token')) {
    setTimeout(loadFromCloud, 500);
  }
});
