/**
 * Keyboard and touch input.
 *
 * This module only records what is held down and forwards button presses to
 * the actions the game gives it. It never touches game state, which keeps it
 * free of import cycles.
 */
import { unlockAudio } from './Audio.js';

export const input = {
  /** Held keys by `KeyboardEvent.code`. */
  keys: {},
  /** Virtual stick direction on touch screens: -1, 0 or 1 per axis. */
  pad: { x: 0, y: 0 },
  touchMode: false,
};

const STICK_RADIUS = 44;
const STICK_DEAD_ZONE = 0.35;

/** Movement direction from keys or the touch stick, each axis -1, 0 or 1. */
export function readMoveDirection() {
  const { keys, pad } = input;
  const right = keys.KeyD || keys.ArrowRight ? 1 : 0;
  const left = keys.KeyA || keys.ArrowLeft ? 1 : 0;
  const down = keys.KeyS || keys.ArrowDown ? 1 : 0;
  const up = keys.KeyW || keys.ArrowUp ? 1 : 0;
  return { x: right - left || pad.x, y: down - up || pad.y };
}

/**
 * Hook up keyboard, touch stick and touch buttons.
 * @param {{gust:Function, updraft:Function, pull:Function, dodge:Function,
 *          reset:Function, toggleHitZones:Function}} actions
 */
export function bindControls(actions) {
  const canvas = document.getElementById('c');
  const stick = document.getElementById('stick');
  const nub = document.getElementById('nub');
  let stickPointerId = null;

  function dropStick() {
    stickPointerId = null;
    input.pad.x = 0;
    input.pad.y = 0;
    nub.style.transform = '';
  }

  function enableTouchMode() {
    if (!input.touchMode) {
      input.touchMode = true;
      document.body.classList.add('touch');
    }
  }

  // ---- keyboard ----
  addEventListener('keydown', (event) => {
    const scrollKeys = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
    if (scrollKeys.includes(event.code)) {
      event.preventDefault();
    }
    unlockAudio();
    if (!event.repeat) {
      if (event.code === 'KeyJ' || event.code === 'Space') actions.gust();
      if (event.code === 'KeyK') actions.updraft();
      if (event.code === 'KeyL') actions.pull();
      if (['KeyI', 'ShiftLeft', 'ShiftRight'].includes(event.code)) actions.dodge();
      if (event.code === 'KeyR') actions.reset();
      if (event.code === 'KeyH') actions.toggleHitZones();
    }
    input.keys[event.code] = true;
  });
  addEventListener('keyup', (event) => {
    input.keys[event.code] = false;
  });
  addEventListener('blur', () => {
    dropStick();
    for (const code in input.keys) {
      input.keys[code] = false;
    }
  });
  canvas.addEventListener('click', () => {
    canvas.focus();
    unlockAudio();
  });

  // ---- touch ----
  if (matchMedia('(pointer: coarse)').matches) {
    enableTouchMode();
  }
  addEventListener(
    'touchstart',
    () => {
      enableTouchMode();
      unlockAudio();
    },
    { passive: true }
  );
  addEventListener('touchend', unlockAudio, { passive: true });
  addEventListener('contextmenu', (event) => {
    if (input.touchMode) event.preventDefault();
  });

  function moveStick(event) {
    const box = stick.getBoundingClientRect();
    let dx = event.clientX - box.left - box.width / 2;
    let dy = event.clientY - box.top - box.height / 2;
    const distance = Math.hypot(dx, dy);
    if (distance > STICK_RADIUS) {
      dx *= STICK_RADIUS / distance;
      dy *= STICK_RADIUS / distance;
    }
    nub.style.transform = `translate(${dx}px,${dy}px)`;
    // Eight directions with a small dead zone in the middle.
    input.pad.x = Math.abs(dx) > STICK_RADIUS * STICK_DEAD_ZONE ? Math.sign(dx) : 0;
    input.pad.y = Math.abs(dy) > STICK_RADIUS * STICK_DEAD_ZONE ? Math.sign(dy) : 0;
  }

  stick.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    stickPointerId = event.pointerId;
    stick.setPointerCapture(event.pointerId);
    moveStick(event);
  });
  stick.addEventListener('pointermove', (event) => {
    if (event.pointerId === stickPointerId) moveStick(event);
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    stick.addEventListener(name, (event) => {
      if (event.pointerId === stickPointerId) dropStick();
    });
  }

  const touchButtons = [
    ['bGust', actions.gust],
    ['bLift', actions.updraft],
    ['bPull', actions.pull],
    ['bDodge', actions.dodge],
    ['bReset', actions.reset],
  ];
  for (const [id, action] of touchButtons) {
    const button = document.getElementById(id);
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      unlockAudio();
      button.classList.add('on');
      action();
    });
    for (const name of ['pointerup', 'pointercancel', 'pointerleave']) {
      button.addEventListener(name, () => button.classList.remove('on'));
    }
  }
}
