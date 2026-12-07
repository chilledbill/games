import { $ } from "../ui/dom.js";
let ac = null,
  muted = false;
export function unlock() {
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state !== "running") ac.resume();
  } catch (e) {}
}
export function beep(f, duration, type = "square", vol = 0.05, slide = 0.5) {
  if (!ac || muted) return;
  const t = ac.currentTime,
    o = ac.createOscillator(),
    g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(
    Math.max(30, f * slide),
    t + duration,
  );
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + duration);
  o.connect(g);
  g.connect(ac.destination);
  o.start(t);
  o.stop(t + duration);
}
$("mute").onclick = () => {
  muted = !muted;
  $("mute").textContent = muted ? "Sound off" : "Sound on";
};
