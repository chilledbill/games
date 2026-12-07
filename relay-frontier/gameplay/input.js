// Keyboard and touch input for walking around. Produces screen-relative
// movement (x right, y up, length ≤ 1) and a jump flag; the caller turns that
// into a world direction using the camera.
//
// Keyboard: WASD or arrow keys to move, Space to jump.
// Touch: drag anywhere on the left 60% of the canvas for a floating stick,
// and the on-screen Jump button.

export function createInput({ canvas, jumpButton, stickEl, enabled = () => true }) {
  const keys = new Set();
  const stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
  let touchJump = false;
  const RADIUS = 56; // px of drag for full speed

  const moveKeys = {
    KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'jump',
  };
  addEventListener('keydown', e => {
    if (!moveKeys[e.code] || e.target.tagName === 'INPUT' && e.code === 'Space') return;
    keys.add(moveKeys[e.code]);
    e.preventDefault();
  });
  addEventListener('keyup', e => { if (moveKeys[e.code]) keys.delete(moveKeys[e.code]); });
  addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' || stick.id !== null || !enabled()) return;
    const r = canvas.getBoundingClientRect();
    if (e.clientX - r.left > r.width * 0.6) return;
    Object.assign(stick, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 });
    stickEl.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
    stickEl.style.setProperty('--dx', '0px'); stickEl.style.setProperty('--dy', '0px');
    stickEl.hidden = false;
  });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerId !== stick.id) return;
    let dx = e.clientX - stick.ox, dy = e.clientY - stick.oy;
    const len = Math.hypot(dx, dy);
    if (len > RADIUS) { dx *= RADIUS / len; dy *= RADIUS / len; }
    stick.x = dx / RADIUS; stick.y = -dy / RADIUS;
    stickEl.style.setProperty('--dx', dx + 'px'); stickEl.style.setProperty('--dy', dy + 'px');
  });
  const release = e => {
    if (e.pointerId !== stick.id) return;
    Object.assign(stick, { id: null, x: 0, y: 0 });
    stickEl.hidden = true;
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  const press = on => e => { touchJump = on; e.preventDefault(); };
  jumpButton.addEventListener('pointerdown', press(true));
  jumpButton.addEventListener('pointerup', press(false));
  jumpButton.addEventListener('pointercancel', press(false));
  jumpButton.addEventListener('pointerleave', press(false));

  let override = null; // for automated tests: {x, y, jump}
  return {
    read() {
      if (override) return override;
      let x = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
      let y = (keys.has('up') ? 1 : 0) - (keys.has('down') ? 1 : 0);
      if (x && y) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
      if (stick.id !== null && Math.hypot(stick.x, stick.y) > 0.15) { x = stick.x; y = stick.y; }
      return { x, y, jump: keys.has('jump') || touchJump };
    },
    get usingStick() { return stick.id !== null; },
    set override(v) { override = v; },
  };
}
