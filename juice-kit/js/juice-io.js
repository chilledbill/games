/* =====================================================================
   JUICE IO  - export and import settings (no UI here)
   ---------------------------------------------------------------------
   JuiceIO.exportAll()          -> text of a settings file (JSON)
   JuiceIO.presetAsCode(name)   -> one preset as code for presets.js
   JuiceIO.importText(text)     -> { ok, message }  loads either of the above
   JuiceIO.download(text, file) -> saves a file (returns false if blocked)
   JuiceIO.copy(text)           -> copies to the clipboard (Promise<bool>)

   Works from a double-clicked file, GitHub Pages and phones: nothing
   here needs a server.
   ===================================================================== */
var JuiceIO = (function () {
  var IO = {};
  var FORMAT = 'juice-kit-settings';

  IO.exportAll = function () {
    return JSON.stringify({
      format: FORMAT,
      version: window.JUICE_KIT_VERSION,
      exported: new Date().toString(),
      juiceOn: Juice.enabled,
      presets: Juice.presets
    }, null, 2);
  };

  // Paste the result at the bottom of js/presets.js (or into another game)
  // to make these numbers the new defaults.
  IO.presetAsCode = function (name) {
    return '// ' + (Juice.presets[name].label || name) + ' preset, exported from Juice Kit v' + window.JUICE_KIT_VERSION + '\n' +
      'JUICE_DEFAULT_PRESETS.' + name + ' = ' + JSON.stringify(Juice.presets[name], null, 2) + ';\n';
  };

  function applyPreset(name, data) {
    var live = Juice.presets[name];
    Object.keys(data).forEach(function (k) {
      var v = data[k];
      if (v && typeof v === 'object' && live[k] && typeof live[k] === 'object') {
        Object.keys(v).forEach(function (f) { live[k][f] = v[f]; });   // keep anything the file doesn't mention
      } else if (k === 'label' || typeof v !== 'object') {
        live[k] = v;
      } else {
        live[k] = JSON.parse(JSON.stringify(v));
      }
    });
  }

  IO.importText = function (text) {
    text = String(text || '').trim();
    if (!text) return { ok: false, message: 'Nothing to import: the text is empty.' };
    var data, single = null;
    var m = text.match(/JUICE_DEFAULT_PRESETS\.([A-Za-z0-9_]+)\s*=\s*/);
    try {
      if (m) {                                   // one preset copied as code
        single = m[1];
        var body = text.slice(text.indexOf('{', m.index), text.lastIndexOf('}') + 1);
        data = { presets: {} };
        data.presets[single] = JSON.parse(body);
      } else {
        data = JSON.parse(text);
      }
    } catch (e) {
      return { ok: false, message: 'That doesn\'t look like Juice Kit settings (' + e.message + ').' };
    }
    if (!data || typeof data.presets !== 'object') return { ok: false, message: 'No presets found in that file.' };
    var loaded = [], skipped = [];
    Object.keys(data.presets).forEach(function (name) {
      if (Juice.presets[name]) { applyPreset(name, data.presets[name]); loaded.push(Juice.presets[name].label || name); }
      else skipped.push(name);
    });
    if (typeof data.juiceOn === 'boolean') Juice.enabled = data.juiceOn;
    if (!loaded.length) return { ok: false, message: 'No matching presets found (' + skipped.join(', ') + ').' };
    var msg = 'Loaded: ' + loaded.join(', ') + '.';
    if (skipped.length) msg += ' Skipped unknown: ' + skipped.join(', ') + '.';
    return { ok: true, message: msg };
  };

  IO.download = function (text, filename) {
    try {
      var blob = new Blob([text], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      return true;
    } catch (e) { return false; }
  };

  IO.copy = function (text) {
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;left:-9999px;top:0';
      document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, text.length);
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      ta.remove();
      return ok;
    }
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return fallback(); });
    }
    return Promise.resolve(fallback());
  };

  IO.fileName = function () {
    var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; };
    return 'juice-kit-settings-' + d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + '.json';
  };

  return IO;
})();
