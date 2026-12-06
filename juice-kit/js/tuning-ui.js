/* =====================================================================
   TUNING PANEL  - on-screen switches and strength sliders
   ---------------------------------------------------------------------
   Changes the live presets in Juice.presets, so every slider move is
   felt on the very next hit. "Reset" puts back the numbers from
   js/presets.js (JUICE_DEFAULT_PRESETS).

   Strength: 0 = nothing, 1 = as designed, up to 5 on the slider
   (type any number up to 10 in the box). The slider is finer near 1:
   its left half covers 0 to 1, its right half 1 to 5.
   This file is only the panel. It doesn't need to be copied into a
   game unless you want the panel there too.
   ===================================================================== */
var TuningUI = (function () {
  var T = { open: false, preset: 'light', width: 320, onFire: null, view: 'tune' };  // onFire(name): set by the game

  // Plain-language names, grouped by the moment they happen in.
  var GROUPS = [
    { title: 'Wind-up', items: { anticipation: 'Anticipation squash' } },
    { title: 'Swing', items: { smear: 'Smear frame', slashArc: 'Slash arc', lunge: 'Lunge', whoosh: 'Whoosh sound' } },
    { title: 'Impact', items: { hitStop: 'Hit stop (freeze)', slowMo: 'Slow motion', flash: 'Hit flash', burst: 'Impact burst',
                                deathBurst: 'Death burst', shake: 'Screen shake', kick: 'Camera kick', zoom: 'Zoom punch',
                                sound: 'Hit sound', deathSound: 'Death sound', hurtSound: 'Hurt sound',
                                vignette: 'Red screen flash', rumble: 'Controller rumble' } },
    { title: 'Reaction', items: { knockback: 'Knockback', victimShake: 'Victim shake', squash: 'Squash and stretch',
                                  sparks: 'Sparks', numbers: 'Damage numbers', debris: 'Debris', floorMarks: 'Floor marks',
                                  invincible: 'Invincibility blink' } }
  ];

  var panel, body, tabs, toggleBtn, note, ioBtn;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function build() {
    toggleBtn = document.getElementById('btn-tune');
    panel = el('div', 'tune'); panel.id = 'tune';
    var head = el('div', 'tune-head');
    head.appendChild(el('div', 'tune-title', 'Tuning'));
    var close = el('button', 'tune-close', '×');
    close.setAttribute('aria-label', 'Close tuning');
    close.addEventListener('click', function () { T.setOpen(false); });
    head.appendChild(close);
    panel.appendChild(head);

    tabs = el('div', 'tune-tabs');
    Object.keys(Juice.presets).forEach(function (name) {
      var b = el('button', 'tune-tab', Juice.presets[name].label || name);
      b.dataset.preset = name;
      b.addEventListener('click', function () { T.preset = name; render(); });
      tabs.appendChild(b);
    });
    panel.appendChild(tabs);

    var fire = el('div', 'tune-fire');
    fire.appendChild(el('span', 'tune-fire-label', 'Fire:'));
    Object.keys(Juice.presets).forEach(function (name) {
      var b = el('button', 'tune-fire-btn' + (name === 'kill' ? ' kill' : name === 'hurt' ? ' hurt' : ''), Juice.presets[name].label || name);
      if (name === 'hurt') b.title = 'Hit the player';
      b.addEventListener('click', function () { if (T.onFire) T.onFire(name); this.blur(); });
      fire.appendChild(b);
    });
    panel.appendChild(fire);

    note = el('div', 'tune-note');
    panel.appendChild(note);
    body = el('div', 'tune-body');
    panel.appendChild(body);

    var foot = el('div', 'tune-foot');
    var r1 = el('button', '', 'Reset preset');
    r1.addEventListener('click', function () { resetPreset(T.preset); render(); });
    var r2 = el('button', '', 'Reset all');
    r2.addEventListener('click', function () {
      Object.keys(Juice.presets).forEach(resetPreset);
      render();
    });
    ioBtn = el('button', 'tune-io-btn', 'Export / Import');
    ioBtn.addEventListener('click', function () { T.view = T.view === 'io' ? 'tune' : 'io'; render(); });
    foot.appendChild(r1); foot.appendChild(r2); foot.appendChild(ioBtn);
    panel.appendChild(foot);

    document.body.appendChild(panel);
    toggleBtn.addEventListener('click', function () { T.setOpen(!T.open); this.blur(); });
    // keep keys typed in the panel from also driving the game
    panel.addEventListener('keydown', function (e) { e.stopPropagation(); });
    render();
  }

  function resetPreset(name) {
    var fresh = JSON.parse(JSON.stringify(JUICE_DEFAULT_PRESETS[name]));
    var live = Juice.presets[name];
    Object.keys(fresh).forEach(function (k) { live[k] = fresh[k]; });
  }

  function effectKeys(name) {
    var p = Juice.presets[name];
    return Object.keys(p).filter(function (k) { return p[k] && typeof p[k] === 'object' && 'on' in p[k]; });
  }

  // Slider position (0..1000) <-> strength. Left half = 0..1 in fine steps,
  // right half = 1..5 curving upward, so 1 to 2 still has plenty of room.
  var SLIDER_MAX = 5, MAX_TYPED = 10;
  function fromSlider(p) {
    var t = p / 1000, v;
    if (t <= 0.5) v = t * 2;
    else v = 1 + (SLIDER_MAX - 1) * Math.pow((t - 0.5) / 0.5, 1.6);
    return Math.round(v * 100) / 100;
  }
  function toSlider(v) {
    if (v <= 1) return Math.round(v * 500);
    var t = 0.5 + 0.5 * Math.pow(Math.min(1, (v - 1) / (SLIDER_MAX - 1)), 1 / 1.6);
    return Math.round(t * 1000);
  }

  function isChanged(name, key) {
    var d = JUICE_DEFAULT_PRESETS[name][key], l = Juice.presets[name][key];
    return d.on !== l.on || d.strength !== l.strength;
  }

  function render() {
    var p = Juice.presets[T.preset];
    Array.prototype.forEach.call(tabs.children, function (b) {
      b.classList.toggle('active', b.dataset.preset === T.preset);
    });
    body.innerHTML = '';
    ioBtn.classList.toggle('on', T.view === 'io');
    if (T.view === 'io') { renderIO(); return; }
    note.textContent = 'On: the switch. Iso: tick one or more to hear and see ONLY those, on every kind of hit. Strength: 1 = as designed, 0 = none, 5 = five times. Tap the number to type any value up to 10. Tap an effect\'s name to read what it does, or ';
    var gl = el('a', 'tune-guide-link', 'open the full guide');
    gl.href = 'guide.html'; gl.target = '_blank'; gl.rel = 'noopener';
    note.appendChild(gl); note.appendChild(document.createTextNode('.'));
    var isoN = Juice.isolateCount();
    if (isoN > 0) {
      var banner = el('div', 'tune-iso-banner');
      banner.appendChild(el('span', '', 'Isolating ' + isoN + ' effect' + (isoN > 1 ? 's' : '') + '. Everything else is muted on every hit.'));
      var clr = el('button', '', 'Clear');
      clr.addEventListener('click', function () { Juice.clearIsolate(); render(); });
      banner.appendChild(clr);
      body.appendChild(banner);
    }
    var hdr = el('div', 'tune-row tune-hdr');
    ['On', 'Effect', 'Strength', '', 'Iso'].forEach(function (t) { hdr.appendChild(el('span', '', t)); });
    body.appendChild(hdr);
    GROUPS.forEach(function (g) {
      var keys = Object.keys(g.items).filter(function (k) { return p[k]; });
      if (!keys.length) return;
      body.appendChild(el('div', 'tune-group', g.title));
      keys.forEach(function (k) { body.appendChild(row(T.preset, k, g.items[k])); });
    });
  }

  function row(name, key, label) {
    var fx = Juice.presets[name][key];
    var r = el('label', 'tune-row');
    var cb = el('input'); cb.type = 'checkbox'; cb.checked = fx.on;
    // the name links to its explanation in the guide (opens in a new tab so tuning isn't lost)
    var txt = el('a', 'tune-label', label);
    txt.href = 'guide.html#' + key; txt.target = '_blank'; txt.rel = 'noopener';
    txt.title = 'What does this do?';
    var sl = el('input'); sl.type = 'range'; sl.min = 0; sl.max = 1000; sl.step = 1; sl.value = toSlider(fx.strength);
    var val = el('input', 'tune-val'); val.type = 'number'; val.min = 0; val.max = MAX_TYPED; val.step = 0.05;
    val.inputMode = 'decimal'; val.value = fx.strength.toFixed(2);
    function mark() {
      var isoN = Juice.isolateCount();
      r.classList.toggle('off', isoN ? !Juice.isIsolated(key) : !fx.on);
      r.classList.toggle('isolated', Juice.isIsolated(key));
      r.classList.toggle('changed', isChanged(name, key));
    }
    cb.addEventListener('change', function () { fx.on = cb.checked; mark(); });
    sl.addEventListener('input', function () {
      fx.strength = fromSlider(parseFloat(sl.value));
      val.value = fx.strength.toFixed(2); mark();
    });
    val.addEventListener('change', function () {
      var v = parseFloat(val.value);
      if (isNaN(v)) v = fx.strength;
      fx.strength = Math.round(Math.max(0, Math.min(MAX_TYPED, v)) * 100) / 100;
      val.value = fx.strength.toFixed(2); sl.value = toSlider(fx.strength); mark();
    });
    val.addEventListener('focus', function () { val.select(); });
    var iso = el('input', 'tune-iso'); iso.type = 'checkbox';
    iso.title = 'Isolate: only ticked effects play';
    iso.checked = Juice.isIsolated(key);
    iso.addEventListener('click', function (e) { e.stopPropagation(); });
    iso.addEventListener('change', function () { Juice.setIsolated(key, iso.checked); render(); });
    var isoWrap = el('span', 'tune-iso-wrap'); isoWrap.appendChild(iso);
    isoWrap.addEventListener('click', function (e) { e.preventDefault(); if (e.target !== iso) iso.click(); });
    r.appendChild(cb); r.appendChild(txt); r.appendChild(sl); r.appendChild(val); r.appendChild(isoWrap);
    mark();
    return r;
  }

  // ---- Export / Import view ---------------------------------------------
  function renderIO() {
    var label = Juice.presets[T.preset].label || T.preset;
    note.textContent = 'Save your numbers so you can load them again later, or move them into a game.';
    var status = el('div', 'io-status');
    function say(msg, ok) { status.textContent = msg; status.className = 'io-status ' + (ok ? 'ok' : 'bad'); }
    function section(title, text) {
      body.appendChild(el('div', 'tune-group', title));
      if (text) body.appendChild(el('div', 'io-text', text));
    }
    function btn(text, fn) { var b = el('button', 'io-btn', text); b.addEventListener('click', fn); body.appendChild(b); return b; }

    section('Export', 'All presets (Light, Heavy, Kill) and the juice switch.');
    btn('Save settings file', function () {
      var ok = JuiceIO.download(JuiceIO.exportAll(), JuiceIO.fileName());
      say(ok ? 'Saved. Look in your Downloads folder.' : 'This page can\'t save files here. Use "Copy all settings" instead.', ok);
    });
    btn('Copy all settings', function () {
      JuiceIO.copy(JuiceIO.exportAll()).then(function (ok) {
        say(ok ? 'Copied. Paste it into a note or message to keep it.' : 'Couldn\'t copy. Select the text below and copy it by hand.', ok);
        if (!ok) box.value = JuiceIO.exportAll();
      });
    });
    btn('Copy ' + label + ' preset as code', function () {
      var code = JuiceIO.presetAsCode(T.preset);
      JuiceIO.copy(code).then(function (ok) {
        say(ok ? 'Copied the ' + label + ' preset as code. Paste it at the bottom of js/presets.js to make it the default.' :
                 'Couldn\'t copy. Select the text below and copy it by hand.', ok);
        if (!ok) box.value = code;
      });
    });

    section('Import', 'Loads a settings file or pasted settings. Replaces the current numbers.');
    var file = el('input'); file.type = 'file'; file.accept = '.json,application/json,text/plain'; file.style.display = 'none';
    file.addEventListener('change', function () {
      var f = file.files && file.files[0];
      if (!f) return;
      var rd = new FileReader();
      rd.onload = function () { var r = JuiceIO.importText(rd.result); say(r.message, r.ok); if (r.ok) T.refresh(); };
      rd.onerror = function () { say('Couldn\'t read that file.', false); };
      rd.readAsText(f);
      file.value = '';
    });
    body.appendChild(file);
    btn('Load settings file', function () { file.click(); });
    var box = el('textarea', 'io-box');
    box.placeholder = 'Or paste settings (or a preset copied as code) here';
    box.rows = 5;
    body.appendChild(box);
    btn('Import pasted text', function () { var r = JuiceIO.importText(box.value); say(r.message, r.ok); if (r.ok) T.refresh(); });
    body.appendChild(status);
  }

  // Redraw after something outside the panel changed the presets (import).
  T.refresh = function () { if (T.onImport) T.onImport(); };

  T.setOpen = function (open) {
    T.open = open;
    panel.classList.toggle('open', open);
    toggleBtn.classList.toggle('on', open);
    // on wide screens, make room for the panel instead of covering the game
    window.JUICE_RIGHT_INSET = open && window.innerWidth >= 760 ? T.width : 0;
    var inset = window.JUICE_RIGHT_INSET ? (T.width + 8) + 'px' : '';
    ['top', 'help', 'btn-light', 'btn-heavy'].forEach(function (id) {
      var e = document.getElementById(id);
      if (!e) return;
      if (id === 'top' || id === 'help') e.style.right = inset || '';
      else e.style.marginRight = inset ? T.width + 'px' : '';
    });
    window.dispatchEvent(new Event('resize'));
  };

  T.init = build;
  return T;
})();
