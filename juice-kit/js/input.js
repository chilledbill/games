/* =====================================================================
   INPUT  - keyboard + mouse, controller, touch, all in one place
   ---------------------------------------------------------------------
   Call JuiceInput.update() once per frame, then read:
     moveX, moveY        -1..1
     aimX, aimY          direction to attack in (null = use facing)
     pressed('light'), pressed('heavy')   true on the frame the button went down
     pressed('pause'), pressed('juice')
   Controls:
     Keyboard: WASD / arrows move, J / Space / left click light attack,
               K / right click heavy attack,
               P / Esc pause, O juice on/off. Mouse aims.
     Controller: left stick moves, right stick aims, A or X light,
                 B or Y heavy,
                 Start pause, Back/Select juice on/off.
     Touch: drag on the left half to move, LIGHT and HEAVY buttons on the right.
   ===================================================================== */
var JuiceInput = (function () {
  var I = {
    moveX: 0, moveY: 0, aimX: null, aimY: null,
    lastDevice: 'keyboard', padIndex: 0,
    mouseX: 0, mouseY: 0, // screen pixels
    onFirstInput: null
  };
  var keys = {};
  var edges = {};      // action -> pressed this frame
  var queued = {};     // actions pressed since last update
  var padPrev = {};
  var touchStick = { id: null, ox: 0, oy: 0, x: 0, y: 0 };

  var KEYMAP = {
    KeyJ: 'light', Space: 'light', KeyK: 'heavy',
    KeyP: 'pause', Escape: 'pause',
    KeyO: 'juice'
  };

  function first() { if (I.onFirstInput) I.onFirstInput(); }
  // iPhones only allow sound to start on a finished tap, so try again then too.
  window.addEventListener('touchend', first);
  window.addEventListener('click', first);
  function fire(action) { queued[action] = true; }

  window.addEventListener('keydown', function (e) {
    first();
    I.lastDevice = 'keyboard';
    keys[e.code] = true;
    if (KEYMAP[e.code] && !e.repeat) { fire(KEYMAP[e.code]); e.preventDefault(); }
    if (e.code.indexOf('Arrow') === 0 || e.code === 'Space') e.preventDefault();
  });
  window.addEventListener('keyup', function (e) { keys[e.code] = false; });
  window.addEventListener('blur', function () { keys = {}; });

  I.bindCanvas = function (canvas) {
    canvas.addEventListener('mousemove', function (e) {
      I.mouseX = e.clientX; I.mouseY = e.clientY;
      if (I.lastDevice !== 'touch') I.lastDevice = 'mouse';
    });
    canvas.addEventListener('mousedown', function (e) {
      first();
      I.mouseX = e.clientX; I.mouseY = e.clientY;
      I.lastDevice = 'mouse';
      if (e.button === 0) fire('light');
      if (e.button === 2) fire('heavy');
    });
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    // touch: joystick on the left half
    canvas.addEventListener('touchstart', function (e) {
      first();
      I.lastDevice = 'touch';
      for (var i = 0; i < e.changedTouches.length; i++) {
        var t = e.changedTouches[i];
        if (t.clientX < window.innerWidth * 0.5 && touchStick.id === null) {
          touchStick.id = t.identifier;
          touchStick.ox = touchStick.x = t.clientX;
          touchStick.oy = touchStick.y = t.clientY;
        }
      }
      e.preventDefault();
    }, { passive: false });
    canvas.addEventListener('touchmove', function (e) {
      for (var i = 0; i < e.changedTouches.length; i++) {
        var t = e.changedTouches[i];
        if (t.identifier === touchStick.id) { touchStick.x = t.clientX; touchStick.y = t.clientY; }
      }
      e.preventDefault();
    }, { passive: false });
    function end(e) {
      for (var i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === touchStick.id) touchStick.id = null;
      }
    }
    canvas.addEventListener('touchend', end);
    canvas.addEventListener('touchcancel', end);
  };

  // On-screen buttons (touch) call this.
  I.bindButton = function (el, action) {
    function down(e) { first(); I.lastDevice = 'touch'; fire(action); e.preventDefault(); e.stopPropagation(); }
    el.addEventListener('touchstart', down, { passive: false });
    el.addEventListener('mousedown', function (e) { first(); fire(action); e.preventDefault(); });
  };

  I.touchStick = touchStick;

  function dead(v) { return Math.abs(v) < 0.2 ? 0 : v; }

  I.update = function () {
    edges = queued; queued = {};
    var mx = 0, my = 0;
    if (keys.KeyA || keys.ArrowLeft) mx -= 1;
    if (keys.KeyD || keys.ArrowRight) mx += 1;
    if (keys.KeyW || keys.ArrowUp) my -= 1;
    if (keys.KeyS || keys.ArrowDown) my += 1;
    I.aimX = I.aimY = null;

    // controller
    var pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (var p = 0; p < pads.length; p++) {
      var pad = pads[p];
      if (!pad) continue;
      var b = function (i) { return pad.buttons[i] && pad.buttons[i].pressed; };
      var lx = dead(pad.axes[0] || 0), ly = dead(pad.axes[1] || 0);
      var rx = dead(pad.axes[2] || 0), ry = dead(pad.axes[3] || 0);
      if (b(14)) lx = -1; if (b(15)) lx = 1; if (b(12)) ly = -1; if (b(13)) ly = 1;
      var active = lx || ly || rx || ry;
      var now = { light: b(0) || b(2), heavy: b(1) || b(3), pause: b(9), juice: b(8) };
      var prev = padPrev[p] || {};
      for (var k in now) {
        if (now[k] && !prev[k]) { edges[k] = true; active = true; first(); }
      }
      padPrev[p] = now;
      if (active) { I.lastDevice = 'gamepad'; I.padIndex = p; }
      if (I.lastDevice === 'gamepad' && I.padIndex === p) {
        mx += lx; my += ly;
        if (rx || ry) { I.aimX = rx; I.aimY = ry; }
      }
    }

    // touch stick
    if (touchStick.id !== null) {
      var dx = touchStick.x - touchStick.ox, dy = touchStick.y - touchStick.oy;
      var r = 40, len = Math.sqrt(dx * dx + dy * dy);
      if (len > 6) { mx += dx / Math.max(r, len); my += dy / Math.max(r, len); }
    }

    var l = Math.sqrt(mx * mx + my * my);
    if (l > 1) { mx /= l; my /= l; }
    I.moveX = mx; I.moveY = my;
  };

  I.pressed = function (action) { return !!edges[action]; };
  return I;
})();
