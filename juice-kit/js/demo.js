/* =====================================================================
   DEMO SCENE  - the test room: a player and a training dummy
   ---------------------------------------------------------------------
   This file is NOT part of the kit you copy into other games. It shows
   how a game talks to the kit:
     Juice.update(dt)                  once per frame
     Juice.attack('light', player...)  when an attack starts
     Juice.hit('light', {...})         when the attack connects
   ===================================================================== */
(function () {
  var VERSION = window.JUICE_KIT_VERSION;
  var ARENA = { w: 256, h: 144 };     // room size in world pixels
  var PLAYER_SPEED = 95;
  var HIT_REACH = 16, HIT_RADIUS = 15, DUMMY_RADIUS = 10;

  // Work on a copy so the defaults stay untouched.
  Juice.setPresets(JSON.parse(JSON.stringify(JUICE_DEFAULT_PRESETS)));
  Sprites.load(SPRITE_DATA);

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var W = 0, H = 0, dpr = 1, scale = 1;
  var paused = false;
  var player, dummy;

  function makeScene() {
    Juice.reset();
    player = { name: 'player', x: 92, y: 82, facing: 1, anim: 'idle', animT: 0, attack: null, queued: false };
    dummy = { name: 'dummy', x: 168, y: 80, homeX: 168, homeY: 80, anim: 'idle', animT: 0, hurtT: 0 };
    Juice.actor(player); Juice.actor(dummy);
  }
  makeScene();

  // ---------------------------------------------------------------------
  function resize() {
    dpr = window.devicePixelRatio || 1;
    W = canvas.width = Math.round(window.innerWidth * dpr);
    H = canvas.height = Math.round(window.innerHeight * dpr);
    canvas.style.width = window.innerWidth + 'px';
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

  function startAttack() {
    var d = aimDirection();
    var timing = Juice.attack('light', player, d.x, d.y);
    player.attack = { preset: 'light', t: 0, dirX: d.x, dirY: d.y, timing: timing, hit: [] };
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
        if (player.queued) { player.queued = false; startAttack(); }
      }
    }
    if (JuiceInput.pressed('light')) {
      if (!player.attack) startAttack(); else player.queued = true;
    }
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
    if (a.hit.indexOf(dummy) >= 0) return;
    var hx = player.x + a.dirX * HIT_REACH, hy = player.y - 10 + a.dirY * HIT_REACH;
    var dx = dummy.x - hx, dy = (dummy.y - 14) - hy;
    if (dx * dx + dy * dy > Math.pow(HIT_RADIUS + DUMMY_RADIUS, 2)) return;
    a.hit.push(dummy);
    var damage = 8 + Math.floor(Math.random() * 5);
    Juice.hit(a.preset, {
      attacker: player, victim: dummy, damage: damage,
      x: dummy.x - a.dirX * 6, y: dummy.y - 14 - a.dirY * 4,
      dirX: a.dirX, dirY: a.dirY
    });
    dummy.anim = 'hurt'; dummy.animT = 0;
  }

  function updateDummy(dt) {
    var m = Juice.takeMove(dummy);
    dummy.x += m.x; dummy.y += m.y;
    // slowly slide back to its spot
    var k = 1 - Math.exp(-2.5 * dt);
    dummy.x += (dummy.homeX - dummy.x) * k; dummy.y += (dummy.homeY - dummy.y) * k;
    clampToArena(dummy);
    dummy.animT += dt;
    if (dummy.anim === 'hurt' && dummy.animT > 0.28) { dummy.anim = 'idle'; dummy.animT = 0; }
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
    shadow(dummy.x, dummy.y, 7);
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
      if (!paused) {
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
  document.getElementById('btn-pause').addEventListener('click', function () { UI.setPaused(!paused); this.blur(); });
  document.getElementById('btn-juice').addEventListener('click', function () { JuiceAudio.unlock(); UI.setJuice(!Juice.enabled); this.blur(); });
  JuiceInput.bindButton(document.getElementById('btn-attack'), 'light');
  if ('ontouchstart' in window || navigator.maxTouchPoints > 0) document.body.classList.add('touch');

  // handy for testing from the browser console
  window.Demo = { worldToScreen: function (x, y) { var c = Juice.camera, s = scale * c.zoom; return { x: ((x - ARENA.w / 2 - c.x) * s + W / 2) / dpr, y: ((y - ARENA.h / 2 - c.y) * s + H / 2) / dpr }; },
    get player() { return player; }, get dummy() { return dummy; }, get paused() { return paused; }, UI: UI, reset: makeScene };

  requestAnimationFrame(frame);
})();
