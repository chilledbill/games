/* =====================================================================
   SPRITES  - loading sheets and drawing one frame (2D drawing)
   ---------------------------------------------------------------------
   Sprites.load(SPRITE_DATA)                   start loading images
   Sprites.frame(def, animName, time, fitTo)   which frame to show
   Sprites.draw(ctx, def, anim, frame, x, y, opts)
     opts: { flip, scaleX, scaleY, flash (0..1), flashColor, alpha }
   Scale happens around the feet, so squash stays on the ground.
   ===================================================================== */
var Sprites = (function () {
  var S = {};
  var tint = document.createElement('canvas');
  var tctx = tint.getContext('2d');

  S.load = function (data) {
    Object.keys(data).forEach(function (k) {
      var def = data[k];
      def.img = new Image();
      def.img.onerror = function () {
        var msg = 'Could not load sprite image "' + def.image + '". Check the file name in js/sprite-data.js.';
        if (window.showError) window.showError(msg); else console.error(msg);
      };
      def.img.src = def.image;
    });
  };

  // Pick a frame. If fitTo (seconds) is given, the animation is stretched
  // to last exactly that long (used for wind-up and attack).
  S.frame = function (def, anim, time, fitTo) {
    var a = def.anims[anim];
    if (!a) throw new Error('Sprite has no animation "' + anim + '"');
    var f;
    if (fitTo) f = Math.floor((time / fitTo) * a.frames);
    else f = Math.floor(time * (a.fps || 10));
    if (a.loop) return ((f % a.frames) + a.frames) % a.frames;
    return Math.max(0, Math.min(a.frames - 1, f));
  };

  S.animDone = function (def, anim, time) {
    var a = def.anims[anim];
    return !a.loop && time >= a.frames / (a.fps || 10);
  };

  S.draw = function (ctx, def, anim, frame, x, y, o) {
    o = o || {};
    var img = def.img;
    if (!img || !img.complete || !img.naturalWidth) {
      ctx.fillStyle = '#f0f'; ctx.fillRect(x - 6, y - 16, 12, 16); // missing art marker
      return;
    }
    var a = def.anims[anim];
    var fw = def.frameW, fh = def.frameH;
    var sx = frame * fw, sy = a.row * fh;
    var src = img;
    if (o.flash > 0) {
      // make a solid-colour copy of the frame
      if (tint.width !== fw || tint.height !== fh) { tint.width = fw; tint.height = fh; }
      tctx.globalCompositeOperation = 'source-over';
      tctx.clearRect(0, 0, fw, fh);
      tctx.drawImage(img, sx, sy, fw, fh, 0, 0, fw, fh);
      tctx.globalCompositeOperation = 'source-atop';
      tctx.globalAlpha = Math.min(1, o.flash);
      tctx.fillStyle = o.flashColor || '#fff';
      tctx.fillRect(0, 0, fw, fh);
      tctx.globalAlpha = 1;
      src = tint; sx = 0; sy = 0;
    }
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale((o.flip ? -1 : 1) * (o.scaleX || 1), o.scaleY || 1);
    if (o.alpha != null) ctx.globalAlpha = o.alpha;
    ctx.drawImage(src, sx, sy, fw, fh, -def.originX, -def.originY, fw, fh);
    ctx.restore();
  };

  return S;
})();
