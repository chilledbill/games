import { $ } from "../ui/dom.js";
import { unlock } from "../audio/sound.js";
export function createControls(press, start, playing) {
  const stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 },
    keys = {},
    pad = { x: 0, y: 0, prev: [] };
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

  let atkHeld = false;
  for (const [id, act] of [
    ["bAtk", "atk"],
    ["bDash", "dash"],
    ["bBurst", "burst"],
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
      press(act);
    });
    const up = () => {
      b.classList.remove("down");
      if (act === "atk") atkHeld = false;
    };
    b.addEventListener("pointerup", up);
    b.addEventListener("pointercancel", up);
    b.addEventListener("lostpointercapture", up);
  }
  addEventListener("contextmenu", (e) => e.preventDefault());
  addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    if (!e.repeat) {
      if (k === "j") press("atk");
      if (k === "k" || k === " ") press("dash");
      if (k === "l") press("burst");
    }
    keys[k] = true;
  });
  addEventListener("keyup", (e) => {
    keys[e.key.toLowerCase()] = false;
  });
  addEventListener("blur", () => {
    for (const k in keys) keys[k] = false;
    atkHeld = false;
    endStick();
  });

  function readPad() {
    pad.x = pad.y = 0;
    pad.atk = false;
    let list = [];
    try {
      list = navigator.getGamepads ? navigator.getGamepads() : [];
    } catch (e) {}
    const g = [...list].find(Boolean);
    if (!g) {
      pad.prev = [];
      return;
    }
    if (Math.hypot(g.axes[0], g.axes[1]) > 0.18) {
      pad.x = g.axes[0];
      pad.y = g.axes[1];
    }
    const b = (i) => !!(g.buttons[i] && g.buttons[i].pressed),
      edge = (i) => b(i) && !pad.prev[i];
    if (!playing()) {
      if (edge(0) || edge(9)) start();
    } else {
      if (edge(0) || edge(2)) press("atk");
      if (edge(1) || edge(5)) press("dash");
      if (edge(3) || edge(7)) press("burst");
    }
    pad.atk = b(0) || b(2);
    pad.prev = g.buttons.map((x) => x.pressed);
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
  };
}
