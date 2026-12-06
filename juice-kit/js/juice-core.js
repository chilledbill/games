/* =====================================================================
   JUICE CORE  - timing effects only, no drawing
   ---------------------------------------------------------------------
   This file never touches a canvas, so a 3D game can reuse it as-is.
   It works out NUMBERS (how frozen is time, how far is the camera
   shaken, how squashed is a character) and tells "listeners" (the 2D
   drawing, the sound, the rumble) when something happened.

   The game only needs three calls:
     Juice.update(realDt)            once per frame, returns the game's dt
     Juice.attack(name, actor, dir)  once when an attack starts
     Juice.hit(name, info)           once when an attack connects
                                     (use 'kill' as the name for a final blow)

   Things the game reads back:
     Juice.camera        { x, y, zoom, angle }   add to your camera
     actor.juice         { scaleX, scaleY, offsetX, offsetY, flash, flashColor, invincible }
     Juice.isInvincible(actor)  true while a hurt actor can't be hit again
     Juice.tint          { color, alpha }  full-screen colour wash (red when hurt)
     Juice.takeMove(actor) -> { x, y }  push this frame (lunge / knockback)
   ===================================================================== */
// Juice.create() makes another independent copy (used by the compare view).
function createJuice() {
  var J = {
    enabled: true,          // the big on/off compare switch
    presets: null,
    camera: { x: 0, y: 0, zoom: 1, angle: 0 },
    hitStopLeft: 0,         // seconds of freeze remaining (debug can show it)
    timeScale: 1,           // current game speed (below 1 during slow-mo)
    listeners: []
  };

  var actors = [];          // everything that has juice state
  var scheduled = [];       // timed events (in game time, so they pause during hit stop)
  var trauma = 0;           // screen shake energy 0..1
  var kick = { x: 0, y: 0, vx: 0, vy: 0 };
  var zoomPunch = 0, zoomTime = 0, zoomLeft = 0;
  var shakeSeed = Math.random() * 1000;
  var slowLeft = 0, slowTime = 0, slowSpeed = 1;

  J.setPresets = function (p) { J.presets = p; };
  J.tint = { color: '#ff2a2a', alpha: 0, peak: 0, time: 1, left: 0 };
  J.isInvincible = function (a) { return !!(a.juice && a.juice.invincible > 0); };

  // Add a listener object with optional event(type, data) and update(gameDt, realDt).
  J.listen = function (l) { J.listeners.push(l); };

  function emit(type, data) {
    for (var i = 0; i < J.listeners.length; i++) {
      var l = J.listeners[i];
      if (l.event) l.event(type, data);
    }
  }

  // How strong an effect is right now: 0 when off, else its strength.
  J.amount = function (preset, effect) {
    if (!J.enabled || !preset) return 0;
    var e = preset[effect];
    if (!e) return 0;
    if (iso.count > 0) {
      // isolate mode: ONLY the ticked effects play (even if their switch is off)
      if (!iso.set[effect]) return 0;
    } else if (!e.on) return 0;
    return e.strength == null ? 1 : e.strength;
  };

  // ISOLATE: tick a few effects to judge them on their own, in every preset,
  // without touching their on/off switches. Never saved in exports.
  var iso = { set: {}, count: 0 };
  J.setIsolated = function (effect, on) {
    if (!!iso.set[effect] === !!on) return;
    if (on) { iso.set[effect] = true; iso.count++; } else { delete iso.set[effect]; iso.count--; }
  };
  J.isIsolated = function (effect) { return !!iso.set[effect]; };
  J.isolateCount = function () { return iso.count; };
  J.clearIsolate = function () { iso.set = {}; iso.count = 0; };

  J.preset = function (name) {
    var p = J.presets && J.presets[name];
    if (!p) throw new Error('Juice: unknown preset "' + name + '"');
    return p;
  };

  // Give any object juice state. Safe to call many times.
  J.actor = function (a) {
    if (!a.juice) {
      a.juice = {
        scaleX: 1, scaleY: 1, svx: 0, svy: 0, targetX: 1, targetY: 1,
        offsetX: 0, offsetY: 0, shakeLeft: 0, shakeAmount: 0,
        flash: 0, flashTime: 1, flashColor: '#ffffff', invincible: 0,
        pushX: 0, pushY: 0, moveX: 0, moveY: 0
      };
      actors.push(a);
    }
    return a.juice;
  };

  J.forget = function (a) {
    var i = actors.indexOf(a);
    if (i >= 0) actors.splice(i, 1);
  };

  // Push an actor so it travels `distance` pixels in total (decays smoothly).
  var PUSH_DECAY = 18; // higher = shorter, snappier push
  function push(a, dirX, dirY, distance) {
    var j = J.actor(a);
    var speed = distance * PUSH_DECAY;
    j.pushX += dirX * speed;
    j.pushY += dirY * speed;
  }

  // Read and clear how far the game should move this actor this frame.
  J.takeMove = function (a) {
    var j = J.actor(a);
    var m = { x: j.moveX, y: j.moveY };
    j.moveX = 0; j.moveY = 0;
    return m;
  };

  function popScale(j, amount) {
    // squash wide and short, then the spring bounces it back to normal
    amount = Math.min(amount, 0.85);   // never squash flat or inside out, even at high strength
    j.scaleX = 1 + amount;
    j.scaleY = 1 - amount;
    j.svx = 0; j.svy = 0;
  }

  // ---------------------------------------------------------------------
  // ATTACK: call once when an attack begins. Returns its timing so the
  // game knows when the hitbox is live.
  J.attack = function (name, actor, dirX, dirY) {
    var p = J.preset(name);
    var j = J.actor(actor);
    var t = p.timing;
    var info = { preset: name, actor: actor, dirX: dirX, dirY: dirY };

    // Wind-up: crouch (squash) and lean away from the swing.
    var ant = J.amount(p, 'anticipation');
    if (ant > 0) {
      var s = Math.min(0.85, p.anticipation.squash * ant);
      j.targetX = 1 + s; j.targetY = 1 - s;
      push(actor, -dirX, -dirY, p.anticipation.pullBack * ant);
    }
    emit('windup', info);

    // Swing happens when the wind-up is over.
    scheduled.push({ at: t.windup, fn: function () {
      j.targetX = 1; j.targetY = 1;
      if (ant > 0) { var s2 = Math.min(0.85, p.anticipation.squash * ant); j.scaleX = 1 - s2; j.scaleY = 1 + s2; }
      var lunge = J.amount(p, 'lunge');
      if (lunge > 0) push(actor, dirX, dirY, p.lunge.distance * lunge);
      emit('swing', info);
    }});

    return { windup: t.windup, active: t.active, recovery: t.recovery,
             total: t.windup + t.active + t.recovery };
  };

  // ---------------------------------------------------------------------
  // HIT: call once when an attack connects.
  // info: { attacker, victim, x, y, dirX, dirY, damage }
  // Returns the list of effect names that fired (for logs).
  J.hit = function (name, info) {
    var p = J.preset(name);
    var fired = [];
    var a;
    info.preset = name;
    if (!J.enabled) { emit('hit', info); return fired; }

    if ((a = J.amount(p, 'hitStop')) > 0) {
      J.hitStopLeft = Math.max(J.hitStopLeft, p.hitStop.time * a);
      fired.push('hitStop');
    }
    if ((a = J.amount(p, 'slowMo')) > 0) {
      // strength 1 = preset speed; lower strength = closer to normal speed
      slowSpeed = 1 - (1 - p.slowMo.speed) * Math.min(1, a);
      slowTime = slowLeft = p.slowMo.time * Math.max(1, a);
      fired.push('slowMo');
    }
    if ((a = J.amount(p, 'shake')) > 0) {
      trauma = Math.min(1, trauma + p.shake.amount * a);
      fired.push('shake');
    }
    if ((a = J.amount(p, 'kick')) > 0) {
      kick.x += info.dirX * p.kick.distance * a;
      kick.y += info.dirY * p.kick.distance * a;
      fired.push('kick');
    }
    if ((a = J.amount(p, 'zoom')) > 0) {
      zoomPunch = Math.max(zoomPunch, p.zoom.amount * a);
      zoomTime = zoomLeft = p.zoom.time;
      fired.push('zoom');
    }
    if (info.victim) {
      var v = J.actor(info.victim);
      if ((a = J.amount(p, 'flash')) > 0) {
        v.flash = v.flashTime = p.flash.time * a; v.flashColor = p.flash.color || '#ffffff';
        fired.push('flash');
      }
      if ((a = J.amount(p, 'knockback')) > 0) {
        push(info.victim, info.dirX, info.dirY, p.knockback.distance * a);
        fired.push('knockback');
      }
      if ((a = J.amount(p, 'victimShake')) > 0) {
        v.shakeAmount = p.victimShake.amount * a;
        v.shakeLeft = Math.max(J.hitStopLeft, 0.06);
        fired.push('victimShake');
      }
      if ((a = J.amount(p, 'squash')) > 0) {
        popScale(v, p.squash.amount * a);
        fired.push('squash');
      }
    }
    // Effects that only the listeners do (drawing, sound, rumble):
    if ((a = J.amount(p, 'vignette')) > 0) {
      J.tint.color = p.vignette.color || '#ff2a2a';
      J.tint.peak = Math.min(1, p.vignette.alpha * a);
      J.tint.time = J.tint.left = p.vignette.time;
      fired.push('vignette');
    }
    if (info.victim && (a = J.amount(p, 'invincible')) > 0) {
      J.actor(info.victim).invincible = p.invincible.time * a;
      fired.push('invincible');
    }
    ['burst', 'deathBurst', 'sparks', 'numbers', 'debris', 'floorMarks', 'sound', 'deathSound', 'hurtSound', 'rumble'].forEach(function (k) {
      if (J.amount(p, k) > 0) fired.push(k);
    });
    info.fired = fired;
    emit('hit', info);
    return fired;
  };

  // ---------------------------------------------------------------------
  // UPDATE: call once per frame with real elapsed seconds.
  // Returns the dt your game should use (0 while frozen).
  J.update = function (realDt) {
    var gameDt = realDt;
    if (J.hitStopLeft > 0) {
      J.hitStopLeft -= realDt;
      gameDt = 0;
      if (J.hitStopLeft < 0) { gameDt = -J.hitStopLeft; J.hitStopLeft = 0; }
    }
    // slow motion starts once the freeze is over, then eases back to full speed
    J.timeScale = 1;
    if (slowLeft > 0 && J.hitStopLeft <= 0) {
      var k = slowLeft / slowTime;               // 1 -> 0
      J.timeScale = 1 - (1 - slowSpeed) * Math.min(1, k * 1.6);
      slowLeft = Math.max(0, slowLeft - realDt);
      gameDt *= J.timeScale;
    }

    // timed events
    for (var i = scheduled.length - 1; i >= 0; i--) {
      scheduled[i].at -= gameDt;
      if (scheduled[i].at <= 1e-6) { var s = scheduled.splice(i, 1)[0]; s.fn(); }
    }

    // camera shake (real time, so it keeps shaking during a freeze)
    trauma = Math.max(0, trauma - realDt * 1.6);
    var sh = trauma * trauma; // squared feels more natural
    shakeSeed += realDt * 60;
    var c = J.camera;
    c.x = sh * 12 * noise(shakeSeed, 1);
    c.y = sh * 12 * noise(shakeSeed, 2);
    c.angle = sh * 0.035 * noise(shakeSeed, 3);

    // camera kick: a spring pulling back to the centre
    kick.vx += (-kick.x * 260 - kick.vx * 22) * realDt;
    kick.vy += (-kick.y * 260 - kick.vy * 22) * realDt;
    kick.x += kick.vx * realDt; kick.y += kick.vy * realDt;
    c.x += kick.x; c.y += kick.y;

    // zoom punch: jumps in, eases back out
    if (zoomLeft > 0) {
      zoomLeft = Math.max(0, zoomLeft - realDt);
      var k = zoomLeft / zoomTime;
      c.zoom = 1 + zoomPunch * k * k;
    } else { c.zoom = 1; zoomPunch = 0; }

    // per-actor state
    for (i = 0; i < actors.length; i++) {
      var j = actors[i].juice;
      // squash/stretch spring (game time: frozen poses during hit stop read well)
      if (gameDt > 0) {
        var dt = Math.min(gameDt, 1 / 30);
        j.svx += ((j.targetX - j.scaleX) * 500 - j.svx * 16) * dt;
        j.svy += ((j.targetY - j.scaleY) * 500 - j.svy * 16) * dt;
        j.scaleX += j.svx * dt; j.scaleY += j.svy * dt;
      }
      // push (lunge / knockback) in game time
      var decay = Math.exp(-PUSH_DECAY * gameDt);
      var travel = (1 - decay) / PUSH_DECAY;
      j.moveX += j.pushX * travel; j.moveY += j.pushY * travel;
      j.pushX *= decay; j.pushY *= decay;
      if (Math.abs(j.pushX) < 0.5) j.pushX = 0;
      if (Math.abs(j.pushY) < 0.5) j.pushY = 0;
      // flash and victim shake in real time; invincibility in game time
      j.flash = Math.max(0, j.flash - realDt);
      j.invincible = Math.max(0, j.invincible - gameDt);
      if (j.shakeLeft > 0) {
        j.shakeLeft -= realDt;
        var amt = j.shakeLeft > 0 ? j.shakeAmount : 0;
        j.offsetX = (Math.random() * 2 - 1) * amt;
        j.offsetY = (Math.random() * 2 - 1) * amt * 0.5;
      } else { j.offsetX = 0; j.offsetY = 0; }
    }

    // screen tint fades out in real time
    if (J.tint.left > 0) {
      J.tint.left = Math.max(0, J.tint.left - realDt);
      var tk = J.tint.left / J.tint.time;
      J.tint.alpha = J.tint.peak * tk * tk;
    } else J.tint.alpha = 0;

    for (i = 0; i < J.listeners.length; i++) {
      if (J.listeners[i].update) J.listeners[i].update(gameDt, realDt);
    }
    return gameDt;
  };

  // Clear everything (used by scene reset).
  J.reset = function () {
    scheduled.length = 0; trauma = 0; kick.x = kick.y = kick.vx = kick.vy = 0;
    zoomLeft = 0; J.hitStopLeft = 0; slowLeft = 0; J.timeScale = 1; J.tint.left = 0; J.tint.alpha = 0;
    J.camera.x = J.camera.y = J.camera.angle = 0; J.camera.zoom = 1;
    actors.forEach(function (a) { a.juice = null; });
    actors.length = 0;
    emit('reset', {});
  };

  // smooth random wobble in -1..1
  function noise(t, ch) {
    return Math.sin(t * 1.7 + ch * 13.1) * 0.5 + Math.sin(t * 2.9 + ch * 7.3) * 0.3 + Math.sin(t * 5.3 + ch * 3.7) * 0.2;
  }

  J.create = createJuice;
  return J;
}
var Juice = createJuice();
