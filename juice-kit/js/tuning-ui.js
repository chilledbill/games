/* =====================================================================
   TUNING PANEL  - on-screen switches and strength sliders
   ---------------------------------------------------------------------
   Changes the live presets in Juice.presets, so every slider move is
   felt on the very next hit. "Reset" puts back the numbers from
   js/presets.js (JUICE_DEFAULT_PRESETS).

   Strength: 0 = nothing, 1 = as designed, 2 = double.
   This file is only the panel. It doesn't need to be copied into a
   game unless you want the panel there too.
   ===================================================================== */
var TuningUI = (function () {
  var T = { open: false, preset: 'light', width: 300, onFire: null };  // onFire(name): set by the game
  // Solo: hear/see ONE effect alone. Remembers the switches so un-solo puts them back.
  var solo = {};   // preset name -> { key, saved: { effect: on } }

  // Plain-language names, grouped by the moment they happen in.
  var GROUPS = [
    { title: 'Wind-up', items: { anticipation: 'Anticipation squash' } },
    { title: 'Swing', items: { smear: 'Smear frame', slashArc: 'Slash arc', lunge: 'Lunge', whoosh: 'Whoosh sound' } },
    { title: 'Impact', items: { hitStop: 'Hit stop (freeze)', slowMo: 'Slow motion', flash: 'White flash', burst: 'Impact burst',
                                deathBurst: 'Death burst', shake: 'Screen shake', kick: 'Camera kick', zoom: 'Zoom punch',
                                sound: 'Hit sound', deathSound: 'Death sound', rumble: 'Controller rumble' } },
    { title: 'Reaction', items: { knockback: 'Knockback', victimShake: 'Victim shake', squash: 'Squash and stretch',
                                  sparks: 'Sparks', numbers: 'Damage numbers', debris: 'Debris', floorMarks: 'Floor marks' } }
  ];

  var panel, body, tabs, toggleBtn;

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
    fire.appendChild(el('span', 'tune-fire-label', 'Fire on dummy:'));
    Object.keys(Juice.presets).forEach(function (name) {
      var b = el('button', 'tune-fire-btn' + (name === 'kill' ? ' kill' : ''), Juice.presets[name].label || name);
      b.addEventListener('click', function () { if (T.onFire) T.onFire(name); this.blur(); });
      fire.appendChild(b);
    });
    panel.appendChild(fire);

    panel.appendChild(el('div', 'tune-note', 'Drag a slider, then hit the dummy. 1 = as designed, 0 = none, 2 = double.'));
    body = el('div', 'tune-body');
    panel.appendChild(body);

    var foot = el('div', 'tune-foot');
    var r1 = el('button', '', 'Reset this preset');
    r1.addEventListener('click', function () { delete solo[T.preset]; resetPreset(T.preset); render(); });
    var r2 = el('button', '', 'Reset all');
    r2.addEventListener('click', function () { solo = {}; Object.keys(Juice.presets).forEach(resetPreset); render(); });
    foot.appendChild(r1); foot.appendChild(r2);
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

  function unsolo(name) {
    var s = solo[name];
    if (!s) return;
    Object.keys(s.saved).forEach(function (k) { Juice.presets[name][k].on = s.saved[k]; });
    delete solo[name];
  }

  T.toggleSolo = function (name, key) {
    var was = solo[name] && solo[name].key;
    unsolo(name);
    if (was === key) { render(); return; }
    var saved = {}, p = Juice.presets[name];
    effectKeys(name).forEach(function (k) { saved[k] = p[k].on; p[k].on = (k === key); });
    solo[name] = { key: key, saved: saved };
    render();
  };

  function isChanged(name, key) {
    var d = JUICE_DEFAULT_PRESETS[name][key], l = Juice.presets[name][key];
    var on = solo[name] ? solo[name].saved[key] : l.on;   // ignore solo's temporary switches
    return d.on !== on || d.strength !== l.strength;
  }

  function render() {
    var p = Juice.presets[T.preset];
    Array.prototype.forEach.call(tabs.children, function (b) {
      b.classList.toggle('active', b.dataset.preset === T.preset);
    });
    body.innerHTML = '';
    if (solo[T.preset]) {
      var banner = el('div', 'tune-solo-banner', 'Solo: only one effect is on. Tap S again to bring the others back.');
      body.appendChild(banner);
    }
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
    var txt = el('span', 'tune-label', label);
    var sl = el('input'); sl.type = 'range'; sl.min = 0; sl.max = 2; sl.step = 0.05; sl.value = fx.strength;
    var val = el('span', 'tune-val', fx.strength.toFixed(2));
    function mark() {
      r.classList.toggle('off', !fx.on);
      r.classList.toggle('changed', isChanged(name, key));
    }
    cb.addEventListener('change', function () {
      fx.on = cb.checked;
      if (solo[name]) { delete solo[name]; render(); return; }   // a manual switch ends solo, keeping what you set
      mark();
    });
    sl.addEventListener('input', function () {
      fx.strength = Math.round(parseFloat(sl.value) * 100) / 100;
      val.textContent = fx.strength.toFixed(2); mark();
    });
    // a tap on the label text should not toggle the switch by accident
    txt.addEventListener('click', function (e) { e.preventDefault(); });
    var so = el('button', 'tune-solo', 'S');
    so.title = 'Solo: turn every other effect off';
    if (solo[name] && solo[name].key === key) so.classList.add('on');
    so.addEventListener('click', function (e) { e.preventDefault(); T.toggleSolo(name, key); });
    r.appendChild(cb); r.appendChild(txt); r.appendChild(sl); r.appendChild(val); r.appendChild(so);
    mark();
    return r;
  }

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
