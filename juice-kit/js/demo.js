/* =====================================================================
   DEMO SCENE  - the test room: a player and a training dummy
   ---------------------------------------------------------------------
   This file is NOT part of the kit you copy into other games. It shows
   how a game talks to the kit:
     Juice.update(dt)                  once per frame
     Juice.attack('light', player...)  when an attack starts
     Juice.hit('light', {...})         when the attack connects
     Juice.hit('kill', {...})          instead, when that hit is the final blow
   ===================================================================== */
(function () {
  var VERSION = window.JUICE_KIT_VERSION;
  var ARENA = { w: 256, h: 144 };     // room size in world pixels
  var PLAYER_SPEED = 95;
  var DUMMY_RADIUS = 10, DUMMY_HP = 60, RESPAWN_TIME = 2.5;
  // per attack: hit area and damage (game rules, not juice)
  var MOVES = {
    light: { reach: 16, radius: 15, damage: [8, 12] },
    heavy: { reach: 18, radius: 18, damage: [20, 26] }
  };
  var DUMMY_DEBRIS = ['#d6aa68', '#a07440', '#ecce78', '#784e2e', '#96503c'];

  // Work on a copy so the defaults stay untouched.
  Juice.setPresets(JSON.parse(JSON.stringify(JUICE_DEFAULT_PRESETS)));
  Sprites.load(SPRITE_DATA);

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var W = 0, H = 0, dpr = 1, scale = 1;
  var paused = false;
  // Debug slow motion: slows EVERYTHING (game, juice, shake) so you can study a hit.
  var SPEEDS = [1, 0.5, 0.25, 0.1], speedIndex = 0, stepFrames = 0;
  var player, dummy;

  function makeScene() {
    Juice.reset();
    player = { name: 'player', x: 92, y: 82, facing: 1, anim: 'idle', animT: 0, attack: null, queued: null };
    dummy = { name: 'dummy', x: 168, y: 80, homeX: 168, homeY: 80, anim: 'idle', animT: 0, hp: DUMMY_HP, dead: false, deadT: 0 };
    Juice.actor(player); Juice.actor(dummy);
  }
  makeScene();

  // ---------------------------------------------------------------------
  function resize() {
    dpr = window.devicePixelRatio || 1;
    var cssW = window.innerWidth - (window.JUICE_RIGHT_INSET || 0);   // room for the tuning panel
    W = canvas.width = Math.round(cssW * dpr);
    H = canvas.height = Math.round(window.innerHeight * dpr);
    canvas.style.width = cssW + 'px';
    canvas.style.height = window.innerHeight + 'px';
    scale = Math.min(W / (ARENA.w + 24), H / (ARENA.h + 56));
  }
  window.addEventListener('resize', resize);
  resize();

  JuiceInput.bindCanvas(canvas);
  JuiceInput.onFirstInput = function () { JuiceAudio.unlock(); };

  // screen (CSS pixels) -> world
  function screenToWorld(sx, sy) {
    var c = Juice.camera, s = scale * c.zoom;
    return { x: (sx * dpr - W / 2) / s + ARENA.w / 2 + c.x, y: (sy * dpr - H / 2) / s + ARENA.h / 2 + c.y };
  }

  // ---------------------------------------------------------------------
  function aimDirection() {
    var dx, dy;
    if (JuiceInput.lastDevice === 'mouse' || JuiceInput.lastDevice === 'keyboard' && JuiceInput.mouseX) {
      var m = screenToWorld(JuiceInput.mouseX, JuiceInput.mouseY);
      dx = m.x - player.x; dy = m.y - (player.y - 12);
    } else if (JuiceInput.aimX !== null) {
      dx = JuiceInput.aimX; dy = JuiceInput.aimY;
    } else if (JuiceInput.moveX || JuiceInput.moveY) {
      dx = JuiceInput.moveX; dy = JuiceInput.moveY;
    } else { dx = player.facing; dy = 0; }
    var l = Math.sqrt(dx * dx + dy * dy) || 1;
    return { x: dx / l, y: dy / l };
  }

  function startAttack(preset) {
    var d = aimDirection();
    var timing = Juice.attack(preset, player, d.x, d.y);
    player.attack = { preset: preset, t: 0, dirX: d.x, dirY: d.y, timing: timing, hit: [] };
    if (Math.abs(d.x) > 0.15) player.facing = d.x > 0 ? 1 : -1;
  }

  function attackPhase(a) {
    var t = a.timing;
    if (a.t < t.windup) return 'windup';
    if (a.t < t.windup + t.active) return 'active';
    return 'recovery';
  }

  function updatePlayer(dt) {
    var a = player.attack;
    if (a) {
      a.t += dt;
      if (attackPhase(a) === 'active') checkHit(a);
      var cancelAt = a.timing.windup + a.timing.active + a.timing.recovery * 0.5;
      if (a.t >= a.timing.total || (player.queued && a.t >= cancelAt)) {
        player.attack = null;   // a queued attack may cancel the second half of recovery (combo)
        if (player.queued) { var q = player.queued; player.queued = null; startAttack(q); }
      }
    }
    ['light', 'heavy'].forEach(function (name) {
      if (JuiceInput.pressed(name)) {
        if (!player.attack) startAttack(name); else player.queued = name;
      }
    });
    var speed = PLAYER_SPEED;
    a = player.attack;
    if (a) {
      var ph = attackPhase(a);
      speed *= ph === 'windup' ? 0.2 : ph === 'active' ? 0 : 0.35;
    }
    player.x += JuiceInput.moveX * speed * dt;
    player.y += JuiceInput.moveY * speed * dt;
    var m = Juice.takeMove(player);
    player.x += m.x; player.y += m.y;
    clampToArena(player);

    if (!player.attack && Math.abs(JuiceInput.moveX) > 0.1) player.facing = JuiceInput.moveX > 0 ? 1 : -1;

    var anim = player.attack ? 'attack' : (JuiceInput.moveX || JuiceInput.moveY) ? 'run' : 'idle';
    if (anim !== player.anim) { player.anim = anim; player.animT = 0; }
    player.animT += dt;
  }

  function playerFrame() {
    var def = SPRITE_DATA.player, a = player.attack;
    if (!a) return { anim: player.anim, frame: Sprites.frame(def, player.anim, player.animT) };
    var t = a.timing, ph = attackPhase(a);
    if (ph === 'windup') return { anim: 'windup', frame: Sprites.frame(def, 'windup', a.t, t.windup) };
    var smearOn = Juice.amount(Juice.presets[a.preset], 'smear') > 0;
    if (ph === 'active') return { anim: 'attack', frame: smearOn ? def.anims.attack.smearFrame : 1 };
    var r = (a.t - t.windup - t.active) / t.recovery;
    return { anim: 'attack', frame: r < 0.5 ? 1 : 2 };
  }

  function checkHit(a) {
    if (dummy.dead || a.hit.indexOf(dummy) >= 0) return;
    var mv = MOVES[a.preset];
    var hx = player.x + a.dirX * mv.reach, hy = player.y - 10 + a.dirY * mv.reach;
    var dx = dummy.x - hx, dy = (dummy.y - 14) - hy;
    if (dx * dx + dy * dy > Math.pow(mv.radius + DUMMY_RADIUS, 2)) return;
    a.hit.push(dummy);
    var damage = mv.damage[0] + Math.floor(Math.random() * (mv.damage[1] - mv.damage[0] + 1));
    dummy.hp -= damage;
    var lethal = dummy.hp <= 0;
    // ONE juice call per hit: the kill preset replaces light/heavy on the final blow
    Juice.hit(lethal ? 'kill' : a.preset, {
      attacker: player, victim: dummy, damage: damage,
      x: dummy.x - a.dirX * 6, y: dummy.y - 14 - a.dirY * 4,
      dirX: a.dirX, dirY: a.dirY, debrisColors: DUMMY_DEBRIS
    });
    if (lethal) { dummy.dead = true; dummy.deadT = 0; dummy.anim = 'death'; dummy.animT = 0; }
    else { dummy.anim = 'hurt'; dummy.animT = 0; dummy.hurtFor = a.preset === 'heavy' ? 0.4 : 0.28; }
  }

  // Debug: fire any preset straight onto the dummy, no swing needed.
  // Light and heavy test hits don't use up its health; Kill always kills it.
  function fireOnDummy(preset) {
    if (dummy.dead) respawnDummy();
    var dx = dummy.x - player.x, dy = dummy.y - player.y, l = Math.sqrt(dx * dx + dy * dy) || 1;
    dx /= l; dy /= l;
    var mv = MOVES[preset] || MOVES.heavy;
    var damage = preset === 'kill' ? Math.max(1, dummy.hp) : mv.damage[0] + Math.floor(Math.random() * (mv.damage[1] - mv.damage[0] + 1));
    Juice.hit(preset, {
      attacker: player, victim: dummy, damage: damage,
      x: dummy.x - dx * 6, y: dummy.y - 14 - dy * 4, dirX: dx, dirY: dy, debrisColors: DUMMY_DEBRIS
    });
    if (preset === 'kill') { dummy.hp = 0; dummy.dead = true; dummy.deadT = 0; dummy.anim = 'death'; dummy.animT = 0; }
    else { dummy.anim = 'hurt'; dummy.animT = 0; dummy.hurtFor = preset === 'heavy' ? 0.4 : 0.28; }
  }

  function respawnDummy() {
    dummy.dead = false; dummy.hp = DUMMY_HP;
    dummy.x = dummy.homeX; dummy.y = dummy.homeY;
    dummy.anim = 'idle'; dummy.animT = 0;
    var j = Juice.actor(dummy); j.scaleX = 0.5; j.scaleY = 1.5;
  }

  function updateDummy(dt) {
    var m = Juice.takeMove(dummy);
    dummy.x += m.x; dummy.y += m.y;
    dummy.animT += dt;
    if (dummy.dead) {
      dummy.deadT += dt;
      if (dummy.deadT >= RESPAWN_TIME) {        // a new dummy pops up on its spot
        respawnDummy();
      }
    } else {
      // slowly slide back to its spot
      var k = 1 - Math.exp(-2.5 * dt);
      dummy.x += (dummy.homeX - dummy.x) * k; dummy.y += (dummy.homeY - dummy.y) * k;
      if (dummy.anim === 'hurt' && dummy.animT > dummy.hurtFor) { dummy.anim = 'idle'; dummy.animT = 0; }
    }
    clampToArena(dummy);
  }

  function clampToArena(o) {
    o.x = Math.max(10, Math.min(ARENA.w - 10, o.x));
    o.y = Math.max(22, Math.min(ARENA.h - 4, o.y));
  }

  // ---------------------------------------------------------------------
  function drawFloor() {
    ctx.fillStyle = '#0f0f18';
    ctx.fillRect(-400, -400, ARENA.w + 800, ARENA.h + 800);
    var T = 16;
    for (var y = 0; y < ARENA.h; y += T) {
      for (var x = 0; x < ARENA.w; x += T) {
        ctx.fillStyle = ((x / T + y / T) % 2) ? '#272b3f' : '#2a2e43';
        ctx.fillRect(x, y, Math.min(T, ARENA.w - x), Math.min(T, ARENA.h - y));
      }
    }
    ctx.fillStyle = '#1b1d2b';
    ctx.fillRect(-8, -14, ARENA.w + 16, 14);           // back wall
    ctx.fillStyle = '#353a55';
    ctx.fillRect(-8, -2, ARENA.w + 16, 2);
    ctx.strokeStyle = '#141522'; ctx.lineWidth = 2;
    ctx.strokeRect(-1, -1, ARENA.w + 2, ARENA.h + 2);
  }

  function shadow(x, y, w) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(x, y, w, w * 0.35, 0, 0, Math.PI * 2); ctx.fill();
  }

  function drawActor(o, def, anim, frame, flip) {
    var opt = Juice2D.spriteOptions(o);
    opt.flip = flip;
    Sprites.draw(ctx, def, anim, frame, o.x + opt.offsetX, o.y + opt.offsetY, opt);
  }

  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#0f0f18';
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    Juice2D.applyCamera(ctx, ARENA.w / 2, ARENA.h / 2, scale, W, H);
    drawFloor();
    Juice2D.drawUnder(ctx);
    if (!dummy.dead) shadow(dummy.x, dummy.y, 7);
    shadow(player.x, player.y, 8);
    var list = [
      { y: dummy.y, f: function () { drawActor(dummy, SPRITE_DATA.dummy, dummy.anim, Sprites.frame(SPRITE_DATA.dummy, dummy.anim, dummy.animT), false); } },
      { y: player.y, f: function () { var pf = playerFrame(); drawActor(player, SPRITE_DATA.player, pf.anim, pf.frame, player.facing < 0); } }
    ];
    list.sort(function (a, b) { return a.y - b.y; }).forEach(function (d) { d.f(); });
    Juice2D.draw(ctx);
    Juice2D.drawTop(ctx);
    ctx.restore();

    // touch joystick
    var ts = JuiceInput.touchStick;
    if (ts.id !== null) {
      ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 3 * dpr;
      ctx.beginPath(); ctx.arc(ts.ox * dpr, ts.oy * dpr, 40 * dpr, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      var dx = ts.x - ts.ox, dy = ts.y - ts.oy, l = Math.sqrt(dx * dx + dy * dy), k = l > 40 ? 40 / l : 1;
      ctx.beginPath(); ctx.arc((ts.ox + dx * k) * dpr, (ts.oy + dy * k) * dpr, 18 * dpr, 0, Math.PI * 2); ctx.fill();
    }
  }

  // ---------------------------------------------------------------------
  var last = performance.now();
  function frame(now) {
    var realDt = Math.max(0, Math.min(0.05, (now - last) / 1000));
    last = now;
    try {
      JuiceInput.update();
      if (JuiceInput.pressed('pause')) UI.setPaused(!paused);
      if (JuiceInput.pressed('juice')) UI.setJuice(!Juice.enabled);
      if (paused && stepFrames > 0) { stepFrames--; realDt = 1 / 60; }   // frame step: one 60th of a second
      else if (paused) realDt = 0;
      else realDt *= SPEEDS[speedIndex];
      if (realDt > 0) {
        var dt = Juice.update(realDt);    // the ONE juice update per frame
        updatePlayer(dt);
        updateDummy(dt);
      }
      draw();
    } catch (e) {
      if (window.showError) window.showError(e.message + '\n' + (e.stack || ''));
      throw e;
    }
    requestAnimationFrame(frame);
  }

  // ---------------------------------------------------------------------
  var UI = {
    setPaused: function (p) {
      paused = p;
      document.getElementById('btn-pause').textContent = p ? 'Resume' : 'Pause';
      document.getElementById('btn-step').style.display = p ? '' : 'none';
      document.getElementById('paused').style.display = p ? 'flex' : 'none';
    },
    setJuice: function (on) {
      Juice.enabled = on;
      var b = document.getElementById('btn-juice');
      b.textContent = 'Juice: ' + (on ? 'ON' : 'OFF');
      b.className = on ? 'on' : 'off';
    }
  };
  document.getElementById('version').textContent = 'v' + VERSION;
  document.getElementById('btn-speed').addEventListener('click', function () {
    speedIndex = (speedIndex + 1) % SPEEDS.length;
    var sp = SPEEDS[speedIndex];
    this.textContent = 'Speed ' + (sp === 1 ? '1x' : sp === 0.5 ? '½x' : sp === 0.25 ? '¼x' : '1/10x');
    this.classList.toggle('on', sp !== 1);
    this.blur();
  });
  document.getElementById('btn-step').addEventListener('click', function () { if (paused) stepFrames++; this.blur(); });
  document.getElementById('btn-pause').addEventListener('click', function () { UI.setPaused(!paused); this.blur(); });
  document.getElementById('btn-juice').addEventListener('click', function () { JuiceAudio.unlock(); UI.setJuice(!Juice.enabled); this.blur(); });
  JuiceInput.bindButton(document.getElementById('btn-light'), 'light');
  JuiceInput.bindButton(document.getElementById('btn-heavy'), 'heavy');
  TuningUI.onFire = function (preset) { JuiceAudio.unlock(); fireOnDummy(preset); };
  TuningUI.onImport = function () { UI.setJuice(Juice.enabled); };
  TuningUI.init();
  if ('ontouchstart' in window || navigator.maxTouchPoints > 0) document.body.classList.add('touch');

  // handy for testing from the browser console
  window.Demo = { worldToScreen: function (x, y) { var c = Juice.camera, s = scale * c.zoom; return { x: ((x - ARENA.w / 2 - c.x) * s + W / 2) / dpr, y: ((y - ARENA.h / 2 - c.y) * s + H / 2) / dpr }; },
    fire: function (p) { fireOnDummy(p); },
    get speed() { return SPEEDS[speedIndex]; },
    step: function () { stepFrames++; },
    get player() { return player; }, get dummy() { return dummy; }, get paused() { return paused; }, UI: UI, reset: makeScene };

  requestAnimationFrame(frame);
})();
