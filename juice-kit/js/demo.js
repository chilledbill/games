/* =====================================================================
   DEMO SCENE  - the test room: a player, a training dummy and a weak enemy
   ---------------------------------------------------------------------
   This file is NOT part of the kit you copy into other games. It shows
   how a game talks to the kit:
     Juice.update(dt)                  once per frame
     Juice.attack('light', player...)  when an attack starts
     Juice.hit('light', {...})         when the attack connects
     Juice.hit('kill', {...})          instead, when that hit is the final blow
     Juice.hit('hurt', {...})          when the enemy hits the player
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
  // the weak enemy (game rules, not juice)
  var ENEMY = { hp: 30, radius: 9, speed: 34, aggro: 64, reach: 14, biteRadius: 11, range: 24,
                damage: [4, 7], cooldown: 1.1, respawn: 3, homeX: 214, homeY: 122 };
  var ENEMY_DEBRIS = ['#9654be', '#68368c', '#c48ce2', '#f0dcb4'];
  var PLAYER_RADIUS = 7;

  // Work on a copy so the defaults stay untouched.
  Juice.setPresets(JSON.parse(JSON.stringify(JUICE_DEFAULT_PRESETS)));
  Sprites.load(SPRITE_DATA);

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var W = 0, H = 0, dpr = 1;
  var paused = false;
  // Debug slow motion: slows EVERYTHING (game, juice, shake) so you can study a hit.
  var SPEEDS = [1, 0.5, 0.25, 0.1], speedIndex = 0, stepFrames = 0;

  // =====================================================================
  // A WORLD is one copy of the test room with its own Juice. Normally there
  // is one. The compare view adds a second that gets the exact same moves
  // and hits, but uses different juice (the defaults, or none at all).
  // =====================================================================
  function makeWorld(juice, fx2d, label) {
    var w = { juice: juice, fx: fx2d, label: label, view: { x: 0, y: 0, w: 1, h: 1, scale: 1 } };
    var player, dummy, seed;

    // same seed in both worlds -> same damage numbers in the same order
    function rand() { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }

    w.reset = function () {
      juice.reset();
      seed = 12345;
      w.player = player = { name: 'player', x: 92, y: 82, facing: 1, anim: 'idle', animT: 0, attack: null, queued: null, hurtT: 0 };
      w.dummy = dummy = { name: 'dummy', x: 168, y: 80, homeX: 168, homeY: 80, anim: 'idle', animT: 0, hp: DUMMY_HP, dead: false, deadT: 0 };
      w.enemy = enemy = newEnemy();
      juice.actor(player); juice.actor(dummy); juice.actor(enemy);
    };
    var enemy;
    function newEnemy() {
      return { name: 'enemy', x: ENEMY.homeX, y: ENEMY.homeY, facing: -1, hp: ENEMY.hp, state: 'idle', t: 0,
               anim: 'idle', animT: 0, attack: null, cooldown: 0.6, dead: false, deadT: 0 };
    }
    w.reset();

    function startAttack(preset, d) {
      var timing = juice.attack(preset, player, d.x, d.y);
      player.attack = { preset: preset, t: 0, dirX: d.x, dirY: d.y, timing: timing, hit: [] };
      if (Math.abs(d.x) > 0.15) player.facing = d.x > 0 ? 1 : -1;
    }

    // input: { moveX, moveY, pressed: { light, heavy }, aim: {x,y} }
    w.update = function (realDt, input) {
      var dt = juice.update(realDt);    // the ONE juice update per frame
      if (player.hurtT > 0) {                                   // staggered: no moving or attacking
        player.hurtT -= dt;
        var hm = juice.takeMove(player);
        player.x += hm.x; player.y += hm.y; clampToArena(player);
        player.animT += dt;
        updateDummy(dt); updateEnemy(dt);
        return;
      }
      var a = player.attack;
      if (a) {
        a.t += dt;
        if (attackPhase(a) === 'active') checkHit(a);
        var cancelAt = a.timing.windup + a.timing.active + a.timing.recovery * 0.5;
        if (a.t >= a.timing.total || (player.queued && a.t >= cancelAt)) {
          player.attack = null;   // a queued attack may cancel the second half of recovery (combo)
          if (player.queued) { var q = player.queued; player.queued = null; startAttack(q, input.aim); }
        }
      }
      ['light', 'heavy'].forEach(function (name) {
        if (input.pressed[name]) {
          if (!player.attack) startAttack(name, input.aim); else player.queued = name;
        }
      });
      var speed = PLAYER_SPEED;
      a = player.attack;
      if (a) {
        var ph = attackPhase(a);
        speed *= ph === 'windup' ? 0.2 : ph === 'active' ? 0 : 0.35;
      }
      player.x += input.moveX * speed * dt;
      player.y += input.moveY * speed * dt;
      var m = juice.takeMove(player);
      player.x += m.x; player.y += m.y;
      clampToArena(player);
      if (!player.attack && Math.abs(input.moveX) > 0.1) player.facing = input.moveX > 0 ? 1 : -1;
      var anim = player.attack ? 'attack' : (input.moveX || input.moveY) ? 'run' : 'idle';
      if (anim !== player.anim) { player.anim = anim; player.animT = 0; }
      player.animT += dt;
      updateDummy(dt);
      updateEnemy(dt);
    };

    function roll(mv) { return mv.damage[0] + Math.floor(rand() * (mv.damage[1] - mv.damage[0] + 1)); }

    // what the player's sword can hit: { obj, radius, height, colors }
    function targets() {
      return [{ o: dummy, r: DUMMY_RADIUS, h: 14, colors: DUMMY_DEBRIS }, { o: enemy, r: ENEMY.radius, h: 8, colors: ENEMY_DEBRIS }];
    }

    function checkHit(a) {
      var mv = MOVES[a.preset];
      var hx = player.x + a.dirX * mv.reach, hy = player.y - 10 + a.dirY * mv.reach;
      targets().forEach(function (tg) {
        var o = tg.o;
        if (o.dead || a.hit.indexOf(o) >= 0) return;
        var dx = o.x - hx, dy = (o.y - tg.h) - hy;
        if (dx * dx + dy * dy > Math.pow(mv.radius + tg.r, 2)) return;
        a.hit.push(o);
        var damage = roll(mv);
        o.hp -= damage;
        var lethal = o.hp <= 0;
        // ONE juice call per hit: the kill preset replaces light/heavy on the final blow
        juice.hit(lethal ? 'kill' : a.preset, {
          attacker: player, victim: o, damage: damage,
          x: o.x - a.dirX * 6, y: o.y - tg.h - a.dirY * 4,
          dirX: a.dirX, dirY: a.dirY, debrisColors: tg.colors
        });
        if (o === dummy) {
          if (lethal) { dummy.dead = true; dummy.deadT = 0; dummy.anim = 'death'; dummy.animT = 0; }
          else { dummy.anim = 'hurt'; dummy.animT = 0; dummy.hurtFor = a.preset === 'heavy' ? 0.4 : 0.28; }
        } else enemyHit(lethal, a.preset);
      });
    }

    // ---- the weak enemy --------------------------------------------------
    function enemyHit(lethal, preset) {
      enemy.attack = null;                                   // a hit interrupts its bite
      if (lethal) { enemy.dead = true; enemy.deadT = 0; enemy.state = 'dead'; enemy.anim = 'death'; enemy.animT = 0; }
      else { enemy.state = 'hurt'; enemy.t = preset === 'heavy' ? 0.55 : 0.35; enemy.anim = 'hurt'; enemy.animT = 0; enemy.cooldown = Math.max(enemy.cooldown, 0.4); }
    }

    function updateEnemy(dt) {
      var e = enemy, m = juice.takeMove(e);
      e.x += m.x; e.y += m.y;
      e.animT += dt;
      var dx = player.x - e.x, dy = player.y - e.y, dist = Math.sqrt(dx * dx + dy * dy) || 1;
      if (e.state === 'dead') {
        e.deadT += dt;
        if (e.deadT >= ENEMY.respawn) {                       // a fresh one pops in at its home
          var n = newEnemy(); for (var k in n) e[k] = n[k];
          var j = juice.actor(e); j.scaleX = 0.4; j.scaleY = 1.6;
        }
        clampToArena(e); return;
      }
      e.cooldown = Math.max(0, e.cooldown - dt);
      if (e.state === 'hurt') {
        e.t -= dt;
        if (e.t <= 0) { e.state = 'idle'; e.anim = 'idle'; e.animT = 0; }
      } else if (e.state === 'attack') {
        var at = e.attack; at.t += dt;
        var ph = attackPhase(at);
        e.anim = ph === 'windup' ? 'windup' : ph === 'active' ? 'attack' : 'idle';
        if (ph === 'active' && !at.done) enemyBite(at);
        if (at.t >= at.timing.total) { e.attack = null; e.state = 'idle'; e.cooldown = ENEMY.cooldown; e.anim = 'idle'; }
      } else {
        // idle or chase
        if (dist < ENEMY.range && e.cooldown <= 0 && player.hurtT <= 0) {
          var d = { x: dx / dist, y: dy / dist };
          var timing = juice.attack('hurt', e, d.x, d.y);        // the enemy's swing uses the Hurt preset's wind-up juice
          e.attack = { t: 0, dirX: d.x, dirY: d.y, timing: timing, done: false };
          e.state = 'attack'; e.animT = 0;
          if (Math.abs(d.x) > 0.1) e.facing = d.x > 0 ? 1 : -1;
        } else if (dist < ENEMY.aggro || e.state === 'chase' && dist < ENEMY.aggro * 1.6) {
          e.state = 'chase';
          if (dist > ENEMY.range * 0.7) { e.x += dx / dist * ENEMY.speed * dt; e.y += dy / dist * ENEMY.speed * dt; }
          if (Math.abs(dx) > 2) e.facing = dx > 0 ? 1 : -1;
          setEnemyAnim(dist > ENEMY.range * 0.7 ? 'run' : 'idle');
        } else {
          e.state = 'idle';                                   // wander home
          var hx = ENEMY.homeX - e.x, hy = ENEMY.homeY - e.y, hd = Math.sqrt(hx * hx + hy * hy);
          if (hd > 2) { e.x += hx / hd * ENEMY.speed * 0.6 * dt; e.y += hy / hd * ENEMY.speed * 0.6 * dt; e.facing = hx > 0 ? 1 : -1; setEnemyAnim('run'); }
          else setEnemyAnim('idle');
        }
      }
      clampToArena(e);
    }
    function setEnemyAnim(a) { if (enemy.anim !== a) { enemy.anim = a; enemy.animT = 0; } }

    function enemyBite(at) {
      var bx = enemy.x + at.dirX * ENEMY.reach, by = enemy.y - 6 + at.dirY * ENEMY.reach;
      var dx = player.x - bx, dy = (player.y - 10) - by;
      if (dx * dx + dy * dy > Math.pow(ENEMY.biteRadius + PLAYER_RADIUS, 2)) return;
      at.done = true;
      if (juice.isInvincible(player)) return;                 // still blinking from the last hit
      hurtPlayer(at.dirX, at.dirY, ENEMY.damage[0] + Math.floor(rand() * (ENEMY.damage[1] - ENEMY.damage[0] + 1)));
    }

    function hurtPlayer(dirX, dirY, damage) {
      player.attack = null; player.queued = null;              // getting hit cancels your swing
      player.hurtT = 0.28; player.anim = 'hurt'; player.animT = 0;
      juice.hit('hurt', {
        attacker: enemy, victim: player, damage: damage,
        x: player.x - dirX * 4, y: player.y - 12 - dirY * 4, dirX: dirX, dirY: dirY
      });
    }

    // Debug: fire any preset straight onto the dummy, no swing needed.
    // Light and heavy test hits don't use up its health; Kill always kills it.
    w.fire = function (preset) {
      if (preset === 'hurt') {                                  // Hurt hits YOU, from the enemy's side
        var ex = player.x - enemy.x, ey = player.y - enemy.y, el = Math.sqrt(ex * ex + ey * ey) || 1;
        hurtPlayer(ex / el, ey / el, ENEMY.damage[0] + Math.floor(rand() * (ENEMY.damage[1] - ENEMY.damage[0] + 1)));
        return;
      }
      if (dummy.dead) respawnDummy();
      var dx = dummy.x - player.x, dy = dummy.y - player.y, l = Math.sqrt(dx * dx + dy * dy) || 1;
      dx /= l; dy /= l;
      var mv = MOVES[preset] || MOVES.heavy;
      var damage = preset === 'kill' ? Math.max(1, dummy.hp) : roll(mv);
      juice.hit(preset, {
        attacker: player, victim: dummy, damage: damage,
        x: dummy.x - dx * 6, y: dummy.y - 14 - dy * 4, dirX: dx, dirY: dy, debrisColors: DUMMY_DEBRIS
      });
      if (preset === 'kill') { dummy.hp = 0; dummy.dead = true; dummy.deadT = 0; dummy.anim = 'death'; dummy.animT = 0; }
      else { dummy.anim = 'hurt'; dummy.animT = 0; dummy.hurtFor = preset === 'heavy' ? 0.4 : 0.28; }
    };

    function respawnDummy() {
      dummy.dead = false; dummy.hp = DUMMY_HP;
      dummy.x = dummy.homeX; dummy.y = dummy.homeY;
      dummy.anim = 'idle'; dummy.animT = 0;
      var j = juice.actor(dummy); j.scaleX = 0.5; j.scaleY = 1.5;
    }

    function updateDummy(dt) {
      var m = juice.takeMove(dummy);
      dummy.x += m.x; dummy.y += m.y;
      dummy.animT += dt;
      if (dummy.dead) {
        dummy.deadT += dt;
        if (dummy.deadT >= RESPAWN_TIME) respawnDummy();   // a new dummy pops up on its spot
      } else {
        var k = 1 - Math.exp(-2.5 * dt);                    // slowly slide back to its spot
        dummy.x += (dummy.homeX - dummy.x) * k; dummy.y += (dummy.homeY - dummy.y) * k;
        if (dummy.anim === 'hurt' && dummy.animT > dummy.hurtFor) { dummy.anim = 'idle'; dummy.animT = 0; }
      }
      clampToArena(dummy);
    }

    // Is this world between actions? (used to keep the two worlds lined up)
    w.calm = function () {
      return !player.attack && !(player.hurtT > 0) && juice.hitStopLeft <= 0 && juice.timeScale === 1 && !dummy.dead && dummy.anim === 'idle' &&
        (enemy.state === 'idle' || enemy.state === 'chase');
    };

    function playerFrame() {
      var def = SPRITE_DATA.player, a = player.attack;
      if (player.hurtT > 0) return { anim: 'hurt', frame: Sprites.frame(def, 'hurt', player.animT) };
      if (!a) return { anim: player.anim, frame: Sprites.frame(def, player.anim, player.animT) };
      var t = a.timing, ph = attackPhase(a);
      if (ph === 'windup') return { anim: 'windup', frame: Sprites.frame(def, 'windup', a.t, t.windup) };
      var smearOn = juice.amount(juice.presets[a.preset], 'smear') > 0;
      if (ph === 'active') return { anim: 'attack', frame: smearOn ? def.anims.attack.smearFrame : 1 };
      var r = (a.t - t.windup - t.active) / t.recovery;
      return { anim: 'attack', frame: r < 0.5 ? 1 : 2 };
    }

    function drawActor(o, def, anim, frame, flip) {
      var opt = fx2d.spriteOptions(o);
      opt.flip = flip;
      Sprites.draw(ctx, def, anim, frame, o.x + opt.offsetX, o.y + opt.offsetY, opt);
    }

    w.draw = function () {
      var v = w.view;
      ctx.save();
      ctx.beginPath(); ctx.rect(v.x, v.y, v.w, v.h); ctx.clip();
      ctx.translate(v.x, v.y);
      fx2d.applyCamera(ctx, ARENA.w / 2, ARENA.h / 2, v.scale, v.w, v.h);
      drawFloor();
      fx2d.drawUnder(ctx);
      if (!dummy.dead) shadow(dummy.x, dummy.y, 7);
      if (!enemy.dead) shadow(enemy.x, enemy.y, 7);
      shadow(player.x, player.y, 8);
      var list = [
        { y: dummy.y, f: function () { drawActor(dummy, SPRITE_DATA.dummy, dummy.anim, Sprites.frame(SPRITE_DATA.dummy, dummy.anim, dummy.animT), false); } },
        { y: player.y, f: function () { var pf = playerFrame(); drawActor(player, SPRITE_DATA.player, pf.anim, pf.frame, player.facing < 0); } },
        { y: enemy.y, f: function () { var ef = enemyFrame(); drawActor(enemy, SPRITE_DATA.enemy, ef.anim, ef.frame, enemy.facing < 0); } }
      ];
      list.sort(function (a, b) { return a.y - b.y; }).forEach(function (d) { d.f(); });
      fx2d.draw(ctx);
      fx2d.drawTop(ctx);
      ctx.restore();
      fx2d.drawScreen(ctx, v.x, v.y, v.w, v.h);            // red wash when you get hit
    };

    function enemyFrame() {
      var def = SPRITE_DATA.enemy, at = enemy.attack;
      if (at && enemy.state === 'attack') {
        var ph = attackPhase(at), t = at.timing;
        if (ph === 'windup') return { anim: 'windup', frame: Sprites.frame(def, 'windup', at.t, t.windup) };
        if (ph === 'active') return { anim: 'attack', frame: Sprites.frame(def, 'attack', at.t - t.windup, t.active) };
      }
      return { anim: enemy.anim, frame: Sprites.frame(def, enemy.anim, enemy.animT) };
    }

    // screen (CSS pixels) -> this world's room
    w.screenToWorld = function (sx, sy) {
      var c = juice.camera, v = w.view, s = v.scale * c.zoom;
      return { x: (sx * dpr - v.x - v.w / 2) / s + ARENA.w / 2 + c.x, y: (sy * dpr - v.y - v.h / 2) / s + ARENA.h / 2 + c.y };
    };
    w.worldToScreen = function (x, y) {
      var c = juice.camera, v = w.view, s = v.scale * c.zoom;
      return { x: ((x - ARENA.w / 2 - c.x) * s + v.x + v.w / 2) / dpr, y: ((y - ARENA.h / 2 - c.y) * s + v.y + v.h / 2) / dpr };
    };
    return w;
  }

  function attackPhase(a) {
    var t = a.timing;
    if (a.t < t.windup) return 'windup';
    if (a.t < t.windup + t.active) return 'active';
    return 'recovery';
  }

  function clampToArena(o) {
    o.x = Math.max(10, Math.min(ARENA.w - 10, o.x));
    o.y = Math.max(22, Math.min(ARENA.h - 4, o.y));
  }

  // ---------------------------------------------------------------------
  // The main world uses the real Juice (the one the Tune panel edits).
  var main = makeWorld(Juice, Juice2D, 'YOUR TUNING');

  // COMPARE: 'off', 'defaults' (the original presets.js numbers) or 'none' (no juice)
  var COMPARE_MODES = ['off', 'defaults', 'none'];
  var COMPARE_LABELS = { off: 'Compare: off', defaults: 'Compare: defaults', none: 'Compare: no juice' };
  var compareMode = 'off', other = null;

  function setCompare(mode) {
    compareMode = mode;
    if (mode === 'off') { other = null; }
    else {
      var j2 = Juice.create();
      j2.setPresets(JSON.parse(JSON.stringify(JUICE_DEFAULT_PRESETS)));
      j2.enabled = mode !== 'none';
      other = makeWorld(j2, Juice2D.create(j2), mode === 'none' ? 'NO JUICE' : 'DEFAULTS');
      main.reset();   // start both rooms from the same spot
    }
    var b = document.getElementById('btn-compare');
    b.textContent = COMPARE_LABELS[mode];
    b.classList.toggle('on', mode !== 'off');
    layout();
  }

  // Keep the copy lined up: whenever both rooms are between actions,
  // snap the copy's player and dummy health to match yours.
  function syncWorlds() {
    if (!other || !main.calm() || !other.calm()) return;
    other.player.x = main.player.x; other.player.y = main.player.y; other.player.facing = main.player.facing;
    other.dummy.hp = main.dummy.hp;
    other.enemy.x = main.enemy.x; other.enemy.y = main.enemy.y; other.enemy.hp = main.enemy.hp;
    other.enemy.cooldown = main.enemy.cooldown; other.enemy.facing = main.enemy.facing;
  }

  // ---------------------------------------------------------------------
  // Screen layout. One room fills the screen. With compare on, the two
  // rooms are stacked (phone held upright) or side by side, whichever
  // makes them bigger.
  function layout() {
    var top = document.getElementById('top').getBoundingClientRect().bottom + 6;
    var bottom = document.body.classList.contains('touch') && window.innerHeight > window.innerWidth ? 150 : 26;  // keep phone buttons off the lower room
    var x0 = 0, y0 = Math.round(top * dpr), aw = W, ah = H - y0 - Math.round(bottom * dpr);
    function fit(w, h) { return Math.min(w / (ARENA.w + 16), h / (ARENA.h + 30)); }
    if (!other) {
      // single view: centre the room on the whole screen like before
      main.view = { x: 0, y: 0, w: W, h: H, scale: Math.min(W / (ARENA.w + 24), H / (ARENA.h + 56)) };
      return;
    }
    var stacked = fit(aw, ah / 2), side = fit(aw / 2, ah);
    if (stacked >= side) {
      main.view = { x: x0, y: y0, w: aw, h: Math.floor(ah / 2), scale: stacked };
      other.view = { x: x0, y: y0 + Math.floor(ah / 2), w: aw, h: ah - Math.floor(ah / 2), scale: stacked };
    } else {
      main.view = { x: x0, y: y0, w: Math.floor(aw / 2), h: ah, scale: side };
      other.view = { x: x0 + Math.floor(aw / 2), y: y0, w: aw - Math.floor(aw / 2), h: ah, scale: side };
    }
  }

  function resize() {
    dpr = window.devicePixelRatio || 1;
    var cssW = window.innerWidth - (window.JUICE_RIGHT_INSET || 0);   // room for the tuning panel
    W = canvas.width = Math.round(cssW * dpr);
    H = canvas.height = Math.round(window.innerHeight * dpr);
    canvas.style.width = cssW + 'px';
    canvas.style.height = window.innerHeight + 'px';
    layout();
  }
  window.addEventListener('resize', resize);
  resize();

  JuiceInput.bindCanvas(canvas);
  JuiceInput.onFirstInput = function () { JuiceAudio.unlock(); };

  function aimDirection() {
    var player = main.player, dx, dy;
    if (JuiceInput.lastDevice === 'mouse' || JuiceInput.lastDevice === 'keyboard' && JuiceInput.mouseX) {
      var m = main.screenToWorld(JuiceInput.mouseX, JuiceInput.mouseY);
      dx = m.x - player.x; dy = m.y - (player.y - 12);
    } else if (JuiceInput.aimX !== null) {
      dx = JuiceInput.aimX; dy = JuiceInput.aimY;
    } else if (JuiceInput.moveX || JuiceInput.moveY) {
      dx = JuiceInput.moveX; dy = JuiceInput.moveY;
    } else { dx = player.facing; dy = 0; }
    var l = Math.sqrt(dx * dx + dy * dy) || 1;
    return { x: dx / l, y: dy / l };
  }

  function fireOnDummy(preset) { main.fire(preset); if (other) other.fire(preset); }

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

  function drawLabel(w, color) {
    var v = w.view, fs = Math.round(12 * dpr);
    ctx.save();
    ctx.font = 'bold ' + fs + 'px system-ui, sans-serif';
    var tw = ctx.measureText(w.label).width;
    var x = v.x + 8 * dpr, y = v.y + 6 * dpr;
    ctx.fillStyle = 'rgba(10,10,18,0.75)';
    ctx.fillRect(x, y, tw + 14 * dpr, fs + 10 * dpr);
    ctx.fillStyle = color;
    ctx.textBaseline = 'top';
    ctx.fillText(w.label, x + 7 * dpr, y + 5 * dpr);
    ctx.restore();
  }

  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#0f0f18';
    ctx.fillRect(0, 0, W, H);
    main.draw();
    if (other) {
      other.draw();
      drawLabel(main, '#6ee7b7');
      drawLabel(other, '#ffd36b');
      var v = other.view;                               // divider line
      ctx.fillStyle = '#3a4060';
      if (v.x > main.view.x) ctx.fillRect(v.x - dpr, v.y, 2 * dpr, v.h);
      else ctx.fillRect(v.x, v.y - dpr, v.w, 2 * dpr);
    }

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
        var input = { moveX: JuiceInput.moveX, moveY: JuiceInput.moveY, aim: aimDirection(),
                      pressed: { light: JuiceInput.pressed('light'), heavy: JuiceInput.pressed('heavy') } };
        main.update(realDt, input);
        if (other) { other.update(realDt, input); syncWorlds(); }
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
  document.getElementById('btn-compare').addEventListener('click', function () {
    setCompare(COMPARE_MODES[(COMPARE_MODES.indexOf(compareMode) + 1) % COMPARE_MODES.length]);
    this.blur();
  });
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
  layout();
  if ('ontouchstart' in window || navigator.maxTouchPoints > 0) document.body.classList.add('touch');

  // handy for testing from the browser console
  window.Demo = { worldToScreen: function (x, y) { return main.worldToScreen(x, y); },
    setCompare: setCompare, get other() { return other; }, get main() { return main; },
    fire: function (p) { fireOnDummy(p); },
    get speed() { return SPEEDS[speedIndex]; },
    step: function () { stepFrames++; },
    get player() { return main.player; }, get dummy() { return main.dummy; }, get paused() { return paused; }, UI: UI,
    reset: function () { main.reset(); if (other) other.reset(); } };

  requestAnimationFrame(frame);
})();
