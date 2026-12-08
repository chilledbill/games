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
let hiss = null; // one second of white noise, made once
export function noise(duration, vol, cutoff, type = "lowpass") {
  if (!ac || muted) return;
  if (!hiss) {
    hiss = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const data = hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const t = ac.currentTime,
    source = ac.createBufferSource(),
    filter = ac.createBiquadFilter(),
    g = ac.createGain();
  source.buffer = hiss;
  filter.type = type;
  filter.frequency.setValueAtTime(cutoff, t);
  filter.frequency.exponentialRampToValueAtTime(cutoff * 0.35, t + duration);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + duration);
  source.connect(filter);
  filter.connect(g);
  g.connect(ac.destination);
  source.start(t);
  source.stop(t + duration);
}
$("mute").onclick = () => {
  muted = !muted;
  $("mute").textContent = muted ? "Sound off" : "Sound on";
};
