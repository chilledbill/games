import { $ } from "../ui/dom.js";
import { unlock } from "../audio/sound.js";
import { isShiftedPad, pressedButtons } from "./padLayout.js";
// Temporary: what each standard-mapping button does, for the on-screen readout.
const PAD_USES = {
  0: "Attack", 1: "Dash", 2: "Blast", 3: "Burst", 4: "Wave", 5: "Dash",
  6: "Chips", 7: "Use chip", 8: "Select", 9: "Start",
  12: "D-pad up", 13: "D-pad down", 14: "D-pad left", 15: "D-pad right",
};
// `ui.menu()` returns the container that currently owns the gamepad, if any.
export function createControls(press, start, playing, ui) {
  const stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 },
    keys = {},
    pad = { x: 0, y: 0, prev: [], rawPrev: [], repeatAt: {} };
  const R = 52;
  function homeStick() {
    const x =
        86 +
        (parseFloat(
          getComputedStyle(document.documentElement).getPropertyValue("--sl"),
        ) || 0),
      y = innerHeight - 110;
    for (const id of ["base", "knob"]) {
      $(id).style.left = x + "px";
      $(id).style.top = y + "px";
      $(id).style.opacity = 0.55;
    }
  }
  homeStick();
  addEventListener("resize", homeStick);
  const zone = $("stickZone");
  zone.addEventListener("pointerdown", (e) => {
    if (stick.id !== null) return;
    e.preventDefault();
    unlock();
    stick.id = e.pointerId;
    stick.ox = e.clientX;
    stick.oy = e.clientY;
    stick.x = stick.y = 0;
    try {
      zone.setPointerCapture(e.pointerId);
    } catch (err) {}
    for (const id of ["base", "knob"]) {
      $(id).style.left = e.clientX + "px";
      $(id).style.top = e.clientY + "px";
      $(id).style.opacity = 1;
    }
  });
  zone.addEventListener("pointermove", (e) => {
    if (e.pointerId !== stick.id) return;
    let dx = e.clientX - stick.ox,
      dy = e.clientY - stick.oy;
    const l = Math.hypot(dx, dy);
    if (l > R) {
      dx *= R / l;
      dy *= R / l;
    }
    stick.x = dx / R;
    stick.y = dy / R;
    $("knob").style.left = stick.ox + dx + "px";
    $("knob").style.top = stick.oy + dy + "px";
  });
  function endStick(e) {
    if (e && e.pointerId !== stick.id) return;
    stick.id = null;
    stick.x = stick.y = 0;
    homeStick();
  }
  zone.addEventListener("pointerup", endStick);
  zone.addEventListener("pointercancel", endStick);
  zone.addEventListener("lostpointercapture", endStick);

  let atkHeld = false,
    shotHeld = false,
    specialHeld = false;
  for (const [id, act] of [
    ["bAtk", "atk"],
    ["bShot", "shot"],
    ["bDash", "dash"],
    ["bBurst", "special"],
  ]) {
    const b = $(id);
    b.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      unlock();
      b.classList.add("down");
      try {
        b.setPointerCapture(e.pointerId);
      } catch (err) {}
      if (act === "atk") atkHeld = true;
      if (act === "shot") shotHeld = true;
      if (act === "special") specialHeld = true;
      press(act);
    });
    const up = () => {
      b.classList.remove("down");
      if (act === "atk") atkHeld = false;
      if (act === "shot") shotHeld = false;
      if (act === "special") specialHeld = false;
    };
    b.addEventListener("pointerup", up);
    b.addEventListener("pointercancel", () => {
      // A cancelled touch is not a release: do not throw.
      if (act === "special") ui.interrupted();
      up();
    });
    b.addEventListener("lostpointercapture", up);
  }
  addEventListener("contextmenu", (e) => {
    // Long-press must still offer Paste in the configuration box.
    if (!e.target.closest?.("textarea")) e.preventDefault();
  });
  addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    if (k === "escape") ui.toggle();
    if (k === "c" && !e.repeat && !e.target.closest?.("textarea")) ui.chips();
    // Text entry keeps every key; sliders and lists keep only the arrows.
    if (e.target.closest?.("textarea")) return;
    if (k.startsWith("arrow") && e.target.closest?.("input, select")) return;
    // Enter and Space activate a focused button rather than also dashing.
    if ((k === " " || k === "enter") && e.target.closest?.("button")) return;
    if (!e.repeat) {
      if (k === "j") press("atk");
      if (k === "i") press("shot");
      if (k === "k" || k === " ") press("dash");
      if (k === "l") press("special");
    }
    keys[k] = true;
  });
  addEventListener("keyup", (e) => {
    keys[e.key.toLowerCase()] = false;
  });
  addEventListener("blur", () => {
    ui.interrupted();
    for (const k in keys) keys[k] = false;
    atkHeld = shotHeld = specialHeld = false;
    endStick();
  });

  let readoutTimer = 0;
  function showButton(i, g) {
    const el = $("padReadout");
    // Name what the button does after any remap for this controller.
    const slot = isShiftedPad(g) ? ({ 2: -1, 3: 2, 4: 3 }[i] ?? i) : i;
    el.textContent = `Button ${i}: ${PAD_USES[slot] || "unused"} · mapping: ${g.mapping || "non-standard"} · ${g.id || "unnamed controller"}`;
    el.hidden = false;
    clearTimeout(readoutTimer);
    readoutTimer = setTimeout(() => (el.hidden = true), 6000);
  }

  function readPad() {
    pad.x = pad.y = 0;
    pad.atk = pad.shot = pad.chip = false;
    let list = [];
    try {
      list = navigator.getGamepads ? navigator.getGamepads() : [];
    } catch (e) {}
    const g = [...list].find(Boolean);
    if (!g) {
      // A controller dropping out mid-aim must not count as a release.
      if (pad.prev.length) ui.interrupted();
      pad.prev = [];
      pad.rawPrev = [];
      return;
    }
    document.body.classList.add("pad");
    const down = pressedButtons(g),
      b = (i) => !!down[i],
      edge = (i) => b(i) && !pad.prev[i];
    g.buttons.forEach((x, i) => {
      if (x.pressed && !pad.rawPrev[i]) showButton(i, g);
    });
    pad.rawPrev = g.buttons.map((x) => x.pressed);
    // D-pad presses repeat while held, for moving through long slider lists.
    const repeat = (i) => {
      const now = performance.now();
      if (edge(i)) pad.repeatAt[i] = now + 350;
      else if (b(i) && now >= pad.repeatAt[i]) pad.repeatAt[i] = now + 90;
      else return false;
      return true;
    };
    // Left trigger opens and closes the chip menu.
    if (edge(6)) ui.chips();
    // Left bumper summons a wave, with the lab panel open or closed.
    if (edge(4)) ui.wave();
    const menu = ui.menu();
    if (menu) {
      if (menu.id === "over") ui.ensure(menu);
      if (repeat(12)) ui.move(menu, -1);
      if (repeat(13)) ui.move(menu, 1);
      if (repeat(14)) ui.adjust(-1);
      if (repeat(15)) ui.adjust(1);
      if (edge(0)) ui.activate(menu);
      if (edge(1) || edge(8) || edge(9)) ui.back(edge(9));
    } else {
      if (Math.hypot(g.axes[0], g.axes[1]) > 0.18) {
        pad.x = g.axes[0];
        pad.y = g.axes[1];
      }
      if (edge(8)) ui.secondary();
      if (!playing()) {
        if (edge(0) || edge(9)) start();
      } else {
        if (edge(9)) ui.start();
        if (edge(0)) press("atk");
        if (edge(2)) press("shot");
        if (edge(1) || edge(5)) press("dash");
        if (edge(3)) press("burst");
        if (edge(7)) press("chip");
        pad.chip = b(7);
        pad.atk = b(0);
        pad.shot = b(2);
      }
    }
    pad.prev = down;
  }
  // screen-space stick -> world direction for the isometric camera
  function input() {
    let sx =
      stick.x +
      pad.x +
      (keys.d || keys.arrowright ? 1 : 0) -
      (keys.a || keys.arrowleft ? 1 : 0);
    let sy =
      stick.y +
      pad.y +
      (keys.s || keys.arrowdown ? 1 : 0) -
      (keys.w || keys.arrowup ? 1 : 0);
    const l = Math.hypot(sx, sy);
    if (l > 1) {
      sx /= l;
      sy /= l;
    }
    const len = Math.min(l, 1);
    if (len < 0.12) return { x: 0, z: 0, len: 0 };
    return { x: (sx + sy) * Math.SQRT1_2, z: (sy - sx) * Math.SQRT1_2, len };
  }

  return {
    poll: readPad,
    movement: input,
    attackHeld: () => atkHeld || pad.atk || keys.j,
    shotHeld: () => shotHeld || pad.shot || keys.i,
    chipHeld: () => specialHeld || pad.chip || keys.l,
  };
}
