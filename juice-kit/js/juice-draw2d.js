/* =====================================================================
   JUICE DRAW 2D  - the visual side of the juice, for a 2D canvas
   ---------------------------------------------------------------------
   Listens to Juice events and draws: slash arcs, impact bursts,
   sparks and damage numbers. Also helps apply the camera and the
   per-actor squash/flash when drawing sprites.

   Juice2D.applyCamera(ctx, cx, cy, scale, screenW, screenH)
   Juice2D.spriteOptions(actor)   -> options for Sprites.draw
   Juice2D.draw(ctx)              draw effects in world space
   A 3D game would replace this file and keep juice-core.js.
   ===================================================================== */
var Juice2D = (function () {
  var D = {};
  var fx = [];   // live effects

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
      flash: j.flash > 0 ? 1 : 0, flashColor: j.flashColor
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
        if ((a = Juice.amount(p, 'numbers')) > 0 && d.damage != null) {
          add({ kind: 'number', x: d.x + (Math.random() * 6 - 3), y: d.y - 16, text: String(d.damage),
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
        if (e.age >= e.life) fx.splice(i, 1);
      }
    }
  });

  D.draw = function (ctx) {
    for (var i = 0; i < fx.length; i++) {
      var e = fx[i], k = e.age / e.life;
      if (e.kind === 'arc') drawArc(ctx, e, k);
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
    ctx.fillStyle = k < 0.08 ? '#ffffff' : '#ffe066';
    ctx.fillText(e.text, 0, 0);
    ctx.restore();
  }

  D.count = function () { return fx.length; };
  return D;
})();
