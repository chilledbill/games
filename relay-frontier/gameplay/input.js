// Controller-first input: Gamepad API (standard mapping) with keyboard as a
// fallback for desktop testing. There are no touch controls.
//
// poll() returns
//   move:    {x, y}  screen-relative, x right, y up, length ≤ 1
//   stick:   {x, y}  left stick only (for when the d-pad is driving a menu)
//   held:    Set of action names currently down
//   pressed: Set of action names that went down this frame
//   device:  'keyboard' | 'gamepad', style: 'xbox' | 'playstation' | 'keyboard'
//
// Actions: confirm (A / Space), back (B / Esc), chip1-4, prev, next, menu,
//          up/down/left/right (menu navigation), dev.

const PAD = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, SELECT: 8, START: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };

// Chip slots follow the face buttons plus RT (Transistor-like one button per
// function). Confirm (A) is jump or interact depending on context.
export const BINDINGS = {
  gamepad: {
    confirm: [PAD.A], back: [PAD.B], chip1: [PAD.X], chip2: [PAD.Y], chip3: [PAD.B], chip4: [PAD.RT],
    prev: [PAD.LB], next: [PAD.RB], menu: [PAD.START], dev: [PAD.SELECT],
    up: [PAD.UP], down: [PAD.DOWN], left: [PAD.LEFT], right: [PAD.RIGHT],
    dpadUp: [PAD.UP], dpadDown: [PAD.DOWN],
  },
  keyboard: {
    confirm: ['Space'], back: ['Escape', 'Backspace'], interact: ['KeyF'],
    chip1: ['KeyJ', 'Digit1'], chip2: ['KeyK', 'Digit2'], chip3: ['KeyL', 'Digit3'], chip4: ['KeyI', 'Digit4'],
    prev: ['KeyQ'], next: ['KeyE'], menu: ['Escape', 'KeyP'], dev: ['Backquote'],
    up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'], left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'],
  },
};

// Labels for HUD glyphs.
export const GLYPHS = {
  xbox: { confirm: 'A', back: 'B', chip1: 'X', chip2: 'Y', chip3: 'B', chip4: 'RT', prev: 'LB', next: 'RB', menu: '☰' },
  playstation: { confirm: '✕', back: '○', chip1: '□', chip2: '△', chip3: '○', chip4: 'R2', prev: 'L1', next: 'R1', menu: '☰' },
  keyboard: { confirm: 'Space', back: 'Esc', chip1: 'J', chip2: 'K', chip3: 'L', chip4: 'I', prev: 'Q', next: 'E', menu: 'Esc', interact: 'F' },
};

export function createInput() {
  const keys = new Set();
  let device = 'keyboard', style = 'keyboard', prevHeld = new Set(), override = null;
  const listeners = new Set();

  addEventListener('keydown', e => {
    if (e.repeat && keys.has(e.code)) return;
    keys.add(e.code);
    if (device !== 'keyboard') { device = 'keyboard'; style = 'keyboard'; listeners.forEach(f => f()); }
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  addEventListener('gamepadconnected', () => listeners.forEach(f => f()));
  addEventListener('gamepaddisconnected', () => listeners.forEach(f => f()));

  function activePad() {
    for (const p of navigator.getGamepads ? navigator.getGamepads() : []) if (p && p.connected) return p;
    return null;
  }
  const padStyle = id => /054c|playstation|dualsense|dualshock|wireless controller/i.test(id) ? 'playstation' : 'xbox';

  function poll() {
    if (override) return override;
    const held = new Set();
    let mx = 0, my = 0, stick = { x: 0, y: 0 };
    for (const [action, codes] of Object.entries(BINDINGS.keyboard)) if (codes.some(c => keys.has(c))) held.add(action);
    mx = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
    my = (held.has('up') ? 1 : 0) - (held.has('down') ? 1 : 0);
    if (mx && my) { mx *= Math.SQRT1_2; my *= Math.SQRT1_2; }

    const pad = activePad();
    if (pad) {
      const padHeld = new Set();
      for (const [action, buttons] of Object.entries(BINDINGS.gamepad))
        if (buttons.some(b => pad.buttons[b]?.pressed || pad.buttons[b]?.value > 0.5)) padHeld.add(action);
      let sx = pad.axes[0] || 0, sy = -(pad.axes[1] || 0);
      const len = Math.hypot(sx, sy), dead = 0.18;
      if (len < dead) { sx = 0; sy = 0; } else {
        const k = Math.min(1, (len - dead) / (1 - dead)) / len; sx *= k; sy *= k;
      }
      // Stick as menu directions too (edge-triggered below).
      if (sy > 0.6) padHeld.add('up'); if (sy < -0.6) padHeld.add('down');
      if (sx > 0.6) padHeld.add('right'); if (sx < -0.6) padHeld.add('left');
      let dx = (padHeld.has('right') ? 1 : 0) - (padHeld.has('left') ? 1 : 0);
      let dy = (padHeld.has('up') ? 1 : 0) - (padHeld.has('down') ? 1 : 0);
      if (sx || sy) { dx = sx; dy = sy; }
      if (padHeld.size || sx || sy) {
        if (device !== 'gamepad' || style !== padStyle(pad.id)) { device = 'gamepad'; style = padStyle(pad.id); listeners.forEach(f => f()); }
      }
      stick = { x: sx, y: sy };
      padHeld.forEach(a => held.add(a));
      if (dx || dy) { mx = dx; my = dy; }
    }
    const pressed = new Set([...held].filter(a => !prevHeld.has(a)));
    prevHeld = held;
    return { move: { x: mx, y: my }, stick, held, pressed, device, style };
  }

  return {
    poll,
    get device() { return device; },
    get style() { return style; },
    get padConnected() { return !!activePad(); },
    onDeviceChange(f) { listeners.add(f); },
    set override(v) { override = v; },
  };
}
