/* =====================================================================
   ERRORS ON SCREEN  - load this first
   Any error shows as a red box on the page so you can screenshot it.
   ===================================================================== */
(function () {
  var box = null;
  function show(msg) {
    if (!box) {
      box = document.createElement('div');
      box.id = 'error-box';
      box.style.cssText = 'position:fixed;left:8px;right:8px;bottom:8px;z-index:9999;max-height:40vh;overflow:auto;' +
        'background:#3a0d12;color:#ffd6d6;border:2px solid #ff5566;border-radius:8px;padding:8px 10px;' +
        'font:12px/1.4 monospace;white-space:pre-wrap;';
      var title = document.createElement('div');
      title.style.cssText = 'font-weight:bold;color:#fff;margin-bottom:4px';
      title.textContent = 'Something went wrong (screenshot this):';
      box.appendChild(title);
      (document.body || document.documentElement).appendChild(box);
    }
    var line = document.createElement('div');
    var ver = window.JUICE_KIT_VERSION ? ' [v' + window.JUICE_KIT_VERSION + ']' : '';
    line.textContent = new Date().toLocaleTimeString() + ver + '  ' + msg;
    box.appendChild(line);
  }
  window.addEventListener('error', function (e) {
    var where = e.filename ? ' (' + e.filename.split('/').pop() + ':' + e.lineno + ')' : '';
    show((e.message || 'Error') + where);
  });
  window.addEventListener('unhandledrejection', function (e) {
    show('Promise error: ' + (e.reason && e.reason.message || e.reason));
  });
  window.showError = show;
})();
