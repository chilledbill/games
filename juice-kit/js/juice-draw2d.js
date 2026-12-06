/* =====================================================================
   JUICE DRAW 2D  - the visual side of the juice, for a 2D canvas
   ---------------------------------------------------------------------
   Listens to Juice events and draws: slash arcs, impact bursts,
   sparks, damage numbers, death bursts, debris and floor marks. Also helps apply the camera and the
   per-actor squash/flash when drawing sprites.

   Juice2D.applyCamera(ctx, cx, cy, scale, screenW, screenH)
   Juice2D.spriteOptions(actor)   -> options for Sprites.draw
   Juice2D.drawUnder(ctx)         floor marks + settled debris (before sprites)
   Juice2D.draw(ctx)              effects on top of sprites
   Juice2D.drawTop(ctx)           damage numbers (last)
   For debris colours, pass info.debrisColors: ['#hex', ...] to Juice.hit.
   A 3D game would replace this file and keep juice-core.js.
   ===================================================================== */
// Juice2D.create(otherJuice) makes a drawer for another Juice copy (compare view).
function createJuice2D(Juice) {
  var D = {};
  var fx = [];   // live effects
  var MAX_MARKS = 40, MAX_DEBRIS = 160;
  var DEFAULT_DEBRIS = ['#d6aa68', '#a07440', '#ecce78', '#784e2e'];

  D.applyCamera = function (ctx, cx, cy, scale, w, h) {
    var c = Juice.camera;
    ctx.translate(w / 2, h / 2);
    ctx.rotate(c.angle);
    ctx.scale(scale * c.zoom, scale * c.zoom);
    ctx.translate(-(cx + c.x), -(cy + c.y));
  };

  D.spriteOptions = function (actor) {
    var j = Juice.actor(actor);
    return {
      scaleX: j.scaleX, scaleY: j.scaleY,
      offsetX: j.offsetX, offsetY: j.offsetY,
      flash: j.flash > 0 ? 1 : 0, flashColor: j.flashColor,
      // blink while invincible (on 4 frames, off 4 frames at 60fps)
      alpha: j.invincible > 0 && Math.floor(j.invincible * 15) % 2 === 0 ? 0.25 : 1
    };
  };

  function add(e) { e.age = 0; fx.push(e); }

  Juice.listen({
    event: function (type, d) {
      if (type === 'reset') { fx.length = 0; return; }
      var p = Juice.presets[d.preset], a;
      if (!p) return;
      var ang = Math.atan2(d.dirY, d.dirX);

      if (type === 'swing' && (a = Juice.amount(p, 'slashArc')) > 0) {
        var s = p.slashArc;
        add({ kind: 'arc', follow: d.actor, angle: ang, radius: s.radius * (0.6 + 0.4 * a),
              thick: s.thickness * a, arc: s.arc * Math.PI / 180, life: s.life, real: true, side: 1 });
      }
      if (type === 'hit') {
        if ((a = Juice.amount(p, 'burst')) > 0) {
          add({ kind: 'burst', x: d.x, y: d.y, size: p.burst.size * a, life: p.burst.life, angle: ang, real: true });
        }
        if ((a = Juice.amount(p, 'sparks')) > 0) {
          var sp = p.sparks, n = Math.round(sp.count * a);
          for (var i = 0; i < n; i++) {
            var spread = (Math.random() * 2 - 1) * sp.spread * Math.PI / 180;
            var v = sp.speed * (0.45 + Math.random() * 0.75) * Math.sqrt(a);
            var cx = Math.cos(ang + spread), cy = Math.sin(ang + spread), start = 3 + Math.random() * 5;
            // start a few pixels out so the sparks already show during the freeze
            add({ kind: 'spark', x: d.x + cx * start, y: d.y + cy * start, vx: cx * v, vy: cy * v,
                  life: sp.life * (0.6 + Math.random() * 0.6), len: 5 + Math.random() * 6 });
          }
        }
        if ((a = Juice.amount(p, 'deathBurst')) > 0) {
          var vx = d.victim ? d.victim.x : d.x, vy = d.victim ? d.victim.y - 10 : d.y;
          add({ kind: 'deathBurst', x: vx, y: vy, size: p.deathBurst.size * a, life: p.deathBurst.life, angle: ang, real: true,
                rays: 10, seed: Math.random() * 6 });
        }
        if ((a = Juice.amount(p, 'floorMarks')) > 0) {
          var fx0 = d.victim ? d.victim.x : d.x, fy0 = d.victim ? d.victim.y : d.y + 14;
          var dots = [];
          for (var di = 0; di < 7; di++) {
            var r = Math.random() * p.floorMarks.size * a, aa = ang + (Math.random() - 0.5) * 1.6;
            dots.push([Math.cos(aa) * r, Math.sin(aa) * r * 0.5, 1 + Math.random() * 2]);
          }
          add({ kind: 'mark', x: fx0, y: fy0, size: p.floorMarks.size * a, life: p.floorMarks.life, angle: ang, dots: dots, real: true });
          trim('mark', MAX_MARKS);
        }
        if ((a = Juice.amount(p, 'debris')) > 0) {
          var db = p.debris, cols = d.debrisColors || DEFAULT_DEBRIS, count = Math.round(db.count * a);
          var ox = d.victim ? d.victim.x : d.x, oy = d.victim ? d.victim.y : d.y + 14;
          for (var k2 = 0; k2 < count; k2++) {
            var da = ang + (Math.random() * 2 - 1) * 1.4;
            var dv = db.speed * (0.3 + Math.random() * 0.9) * Math.sqrt(a);
            add({ kind: 'debris', x: ox, y: oy, z: 8 + Math.random() * 10, vx: Math.cos(da) * dv, vy: Math.sin(da) * dv * 0.6,
                  vz: 60 + Math.random() * 110, spin: (Math.random() * 2 - 1) * 20, rot: Math.random() * 6,
                  w: 2 + Math.floor(Math.random() * 3), h: 2 + Math.floor(Math.random() * 2),
                  color: cols[k2 % cols.length], life: db.life * (0.8 + Math.random() * 0.4) });
          }
          trim('debris', MAX_DEBRIS);
        }
        if ((a = Juice.amount(p, 'numbers')) > 0 && d.damage != null) {
          add({ kind: 'number', x: d.x + (Math.random() * 6 - 3), y: d.y - 16, text: String(d.damage), color: p.numbers.color,
                life: p.numbers.life, rise: p.numbers.rise * a, scale: 0.8 + 0.4 * a, vx: d.dirX * 20 });
        }
      }
    },
    update: function (gameDt, realDt) {
      for (var i = fx.length - 1; i >= 0; i--) {
        var e = fx[i];
        var dt = e.real ? realDt : gameDt;
        e.age += dt;
        if (e.kind === 'spark') {
          var drag = Math.exp(-7 * dt);
          e.vx *= drag; e.vy *= drag;
          e.x += e.vx * dt; e.y += e.vy * dt;
        }
        if (e.kind === 'number') e.x += e.vx * dt;
        if (e.kind === 'debris' && (e.z > 0 || e.vz > 0)) {
          e.vz -= 520 * dt; e.z += e.vz * dt;
          e.x += e.vx * dt; e.y += e.vy * dt; e.rot += e.spin * dt;
          if (e.z <= 0) {                       // bounce, losing energy
            e.z = 0;
            if (e.vz < -40) { e.vz *= -0.35; e.vx *= 0.5; e.vy *= 0.5; e.spin *= 0.5; }
            else { e.vz = 0; e.vx = 0; e.vy = 0; e.spin = 0; }
          }
        }
        if (e.age >= e.life) fx.splice(i, 1);
      }
    }
  });

  function trim(kind, max) {
    var n = 0;
    for (var i = fx.length - 1; i >= 0; i--) {
      if (fx[i].kind === kind && ++n > max) fx.splice(i, 1);
    }
  }

  function grounded(e) { return e.kind === 'debris' && e.z <= 0 && e.vz === 0; }

  D.drawUnder = function (ctx) {
    for (var i = 0; i < fx.length; i++) {
      var e = fx[i], k = e.age / e.life;
      if (e.kind === 'mark') drawMark(ctx, e, k);
    }
    for (i = 0; i < fx.length; i++) {
      if (grounded(fx[i])) drawDebris(ctx, fx[i], fx[i].age / fx[i].life);
    }
  };

  D.draw = function (ctx) {
    for (var i = 0; i < fx.length; i++) {
      var e = fx[i], k = e.age / e.life;
      if (e.kind === 'debris' && !grounded(e)) drawDebris(ctx, e, k);
      else if (e.kind === 'deathBurst') drawDeathBurst(ctx, e, k);
      else if (e.kind === 'arc') drawArc(ctx, e, k);
      else if (e.kind === 'burst') drawBurst(ctx, e, k);
      else if (e.kind === 'spark') drawSpark(ctx, e, k);
    }
  };

  // Numbers are drawn last so they sit on top of everything.
  D.drawTop = function (ctx) {
    for (var i = 0; i < fx.length; i++) {
      var e = fx[i];
      if (e.kind === 'number') drawNumber(ctx, e, e.age / e.life);
    }
  };

  function drawArc(ctx, e, k) {
    var x = e.follow.x, y = e.follow.y - 12;
    var sweep = Math.min(1, k * 4);          // blade sweeps quickly, then trail fades
    var fade = 1 - Math.max(0, (k - 0.25) / 0.75);
    var half = e.arc / 2;
    var start = e.angle - half * e.side, end = start + e.arc * sweep * e.side;
    var tail = start + (end - start) * Math.min(1, k * 1.6);
    var steps = 14;
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.beginPath();
    var i, t, r;
    for (i = 0; i <= steps; i++) {              // outer edge
      t = tail + (end - tail) * i / steps;
      ctx.lineTo(x + Math.cos(t) * e.radius, y + Math.sin(t) * e.radius * 0.8);
    }
    for (i = steps; i >= 0; i--) {              // inner edge, thick at the leading tip
      t = tail + (end - tail) * i / steps;
      r = e.radius - e.thick * (i / steps);
      ctx.lineTo(x + Math.cos(t) * r, y + Math.sin(t) * r * 0.8);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(150,240,255,0.55)';
    ctx.fill();
    ctx.beginPath();
    for (i = 0; i <= steps; i++) {
      t = tail + (end - tail) * i / steps;
      ctx.lineTo(x + Math.cos(t) * e.radius, y + Math.sin(t) * e.radius * 0.8);
    }
    ctx.lineWidth = 1.6; ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.restore();
  }

  function drawBurst(ctx, e, k) {
    ctx.save();
    ctx.translate(e.x, e.y);
    // first two frames: solid white disc, then a ring + spikes that expand and thin
    if (k < 0.2) {
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(0, 0, e.size * 0.32, 0, Math.PI * 2); ctx.fill();
    }
    var r = e.size * (0.4 + 0.8 * k);
    ctx.globalAlpha = 1 - k;
    ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(0.5, 3 * (1 - k));
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    ctx.rotate(e.angle);
    ctx.fillStyle = '#fff';
    var spikes = 6;
    for (var i = 0; i < spikes; i++) {
      var a = (i / spikes) * Math.PI * 2 + (i % 2) * 0.2;
      var len = (i === 0 ? 1.6 : (i % 2 ? 0.8 : 1.15)) * e.size * (0.6 + 0.7 * k);
      var w = 2.2 * (1 - k);
      ctx.save(); ctx.rotate(a);
      ctx.beginPath(); ctx.moveTo(0, -w); ctx.lineTo(len, 0); ctx.lineTo(0, w); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawSpark(ctx, e, k) {
    var sp = Math.sqrt(e.vx * e.vx + e.vy * e.vy) || 1;
    var len = e.len + sp * 0.02;
    ctx.save();
    ctx.globalAlpha = 1 - k * k;
    ctx.strokeStyle = k < 0.3 ? '#ffffff' : '#ffd36b';
    ctx.lineWidth = 1.8 * (1 - k * 0.5);
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.lineTo(e.x - e.vx / sp * len, e.y - e.vy / sp * len);
    ctx.stroke();
    ctx.restore();
  }

  function drawNumber(ctx, e, k) {
    // pops big, settles, floats up, fades
    var pop = k < 0.12 ? 1 + 0.5 * (1 - k / 0.12) : 1;
    var y = e.y - e.rise * (1 - Math.pow(1 - k, 3));
    ctx.save();
    ctx.translate(e.x, y);
    ctx.scale(pop * e.scale, pop * e.scale);
    ctx.globalAlpha = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#1a1020';
    ctx.strokeText(e.text, 0, 0);
    ctx.fillStyle = k < 0.08 ? '#ffffff' : (e.color || '#ffe066');
    ctx.fillText(e.text, 0, 0);
    ctx.restore();
  }

  function fadeOut(k) { return k > 0.8 ? 1 - (k - 0.8) / 0.2 : 1; }

  function drawMark(ctx, e, k) {
    ctx.save();
    ctx.globalAlpha = fadeOut(k) * 0.55;
    ctx.translate(e.x, e.y);
    ctx.fillStyle = '#0c0b14';
    ctx.beginPath(); ctx.ellipse(0, 0, e.size * 0.55, e.size * 0.22, 0, 0, Math.PI * 2); ctx.fill();
    for (var i = 0; i < e.dots.length; i++) {
      var d = e.dots[i];
      ctx.fillRect(Math.round(d[0]), Math.round(d[1]), d[2], d[2]);
    }
    // gouge: a long thin cut in the direction of the blow
    ctx.rotate(Math.atan2(Math.sin(e.angle) * 0.5, Math.cos(e.angle)));
    ctx.globalAlpha = fadeOut(k) * 0.8;
    ctx.beginPath(); ctx.moveTo(-e.size * 0.9, 0); ctx.lineTo(0, -1.3); ctx.lineTo(e.size * 0.9, 0); ctx.lineTo(0, 1.3); ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawDebris(ctx, e, k) {
    ctx.save();
    ctx.globalAlpha = fadeOut(k);
    if (e.z > 0) {                                        // shadow while in the air
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(Math.round(e.x - e.w / 2), Math.round(e.y), e.w, 1);
    }
    ctx.translate(Math.round(e.x), Math.round(e.y - e.z));
    ctx.rotate(Math.round(e.rot / (Math.PI / 4)) * (Math.PI / 4)); // chunky 45 degree steps read as pixel art
    ctx.fillStyle = e.color;
    ctx.fillRect(-e.w / 2, -e.h / 2, e.w, e.h);
    ctx.restore();
  }

  function drawDeathBurst(ctx, e, k) {
    ctx.save();
    ctx.translate(e.x, e.y);
    var ease = 1 - Math.pow(1 - k, 3);
    // thick ring that races outward and thins
    ctx.globalAlpha = 1 - k;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(0.5, 7 * (1 - k));
    ctx.beginPath(); ctx.ellipse(0, 0, e.size * ease, e.size * ease * 0.75, 0, 0, Math.PI * 2); ctx.stroke();
    // long thin rays
    ctx.fillStyle = '#ffffff';
    for (var i = 0; i < e.rays; i++) {
      var a = e.seed + i * (Math.PI * 2 / e.rays) + (i % 2) * 0.15;
      var inner = e.size * (0.2 + 0.7 * ease), outer = inner + e.size * (i % 2 ? 0.35 : 0.6) * (1 - k);
      var w = 2.5 * (1 - k);
      ctx.save(); ctx.rotate(a);
      ctx.beginPath(); ctx.moveTo(inner, -w); ctx.lineTo(outer, 0); ctx.lineTo(inner, w); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    // bright core for the first moment
    if (k < 0.15) {
      ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.arc(0, 0, e.size * 0.35 * (1 - k / 0.15 * 0.5), 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // Full-screen colour wash (red edges when the player is hurt). Call in
  // SCREEN space after the world is drawn: D.drawScreen(ctx, x, y, w, h).
  D.drawScreen = function (ctx, x, y, w, h) {
    var t = Juice.tint;
    if (!t || t.alpha <= 0.001) return;
    ctx.save();
    var g = ctx.createRadialGradient(x + w / 2, y + h / 2, Math.min(w, h) * 0.25, x + w / 2, y + h / 2, Math.max(w, h) * 0.75);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, t.color);
    ctx.globalAlpha = t.alpha;
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    ctx.globalAlpha = t.alpha * 0.25;            // plus a light wash over everything
    ctx.fillStyle = t.color;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
  };

  D.count = function () { return fx.length; };
  D.create = createJuice2D;
  return D;
}
var Juice2D = createJuice2D(Juice);
